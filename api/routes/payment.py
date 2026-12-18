"""Demo Payment Gateway & Receipt Generator.   /api/payment

No real money moves: the mock gateway approves or declines based on these test details:
    card: paid on Stripe's test checkout page (needs STRIPE_SECRET_KEY=sk_test_... in .env)
    mfs:  bKash / Nagad / Rocket / Upay; OTP 123456 approves, anything else is declined
    bank: any account; an account ending in 0000 has insufficient balance
Souvenirs in the guest's bag can be added to the bill when they pay.
"""
import html
import re
import secrets
from datetime import datetime

from bson import ObjectId
from flask import Blueprint, Response, g, jsonify
from pymongo.errors import DuplicateKeyError

import config
from database import BOOKINGS, CARTS, DHAKA, HOTELS, PAYMENTS, SOUVENIRS, UNSET, USERS, db, dhaka_date, now, populate
from errors import ApiError
from helpers import body, find_own_booking, reply
from mailer import send_mail
from models.booking import nights as nights_of
from models.review import round_half_up
from services.otp import issue_otp

bp = Blueprint("payment", __name__)

METHODS = ["card", "mfs", "bank"]
MFS_OPERATORS = ["bkash", "nagad", "rocket", "upay"]


def text(value):
    return "" if value is None else str(value).strip()


def validate_details(method, data):
    """The first problem with the payment details, or None."""
    if method == "card":
        number = re.sub(r"[\s-]", "", text(data.get("cardNumber")))
        expiry = re.fullmatch(r"(0[1-9]|1[0-2])/(\d{2})", text(data.get("expiry")))
        if not text(data.get("cardholderName")):
            return "Cardholder name is required"
        if not re.fullmatch(r"\d{13,19}", number):
            return "Card number must be 13 to 19 digits"
        if not expiry:
            return "Expiry must be in MM/YY format"
        today = datetime.now()
        month, year = int(expiry.group(1)), 2000 + int(expiry.group(2))
        if year < today.year or (year == today.year and month < today.month):
            return "Card has expired"
        if not re.fullmatch(r"\d{3,4}", text(data.get("cvv"))):
            return "CVV must be 3 or 4 digits"
    elif method == "mfs":
        if text(data.get("operator")).lower() not in MFS_OPERATORS:
            return "Operator must be one of: bKash, Nagad, Rocket, Upay"
        if not re.fullmatch(r"01[3-9]\d{8}", text(data.get("number"))):
            return "Enter a valid 11-digit Bangladeshi mobile number"
        if not re.fullmatch(r"\d{6}", text(data.get("otp"))):
            return "OTP must be 6 digits"
    elif method == "bank":
        if not text(data.get("bankName")):
            return "Bank name is required"
        if not re.fullmatch(r"\d{8,20}", text(data.get("accountNumber"))):
            return "Account number must be 8 to 20 digits"
        if not text(data.get("branch")):
            return "Branch is required"
    return None


def stripe_ready():
    """True when a Stripe sandbox key is set in api/.env. Without one, payments use the built-in test gateway below."""
    import os
    return os.getenv("STRIPE_SECRET_KEY", "").startswith("sk_test_")


def mock_gateway(method, data):
    """(approved, reason, masked reference) from the pretend bank."""
    if method == "card":
        number = re.sub(r"[\s-]", "", text(data.get("cardNumber")))
        reference = f"Card ending {number[-4:]}"
        if number.endswith("0002"):
            return False, "Card declined by issuer (insufficient funds)", reference
        return True, None, reference
    if method == "mfs":
        number = text(data.get("number"))
        reference = f"{text(data.get('operator')).lower()} {number[:3]}******{number[-2:]}"
        return (True, None, reference) if text(data.get("otp")) == "123456" else (False, "Invalid OTP", reference)
    account = text(data.get("accountNumber"))
    reference = f"{text(data.get('bankName'))} A/C ending {account[-4:]}"
    if account.endswith("0000"):
        return False, "Bank account has insufficient balance", reference
    return True, None, reference


def seasonal_bill_lines(booking):
    """Use the original booking snapshot, never current seasonal rules."""
    from decimal import Decimal, InvalidOperation

    pricing = booking.get("pricing") or {}

    if not pricing.get("seasonalApplied"):
        return None

    nightly = pricing.get("nightlyRates") or []

    if len(nightly) != nights_of(booking):
        return None

    try:
        amounts = [Decimal(str(n["rate"])) for n in nightly]

        if any(not a.is_finite() or a <= 0 for a in amounts):
            return None

        expected = Decimal(str(booking["totalAmount"]))

        if sum(amounts) != expected:
            return None

    except (KeyError, TypeError, ValueError, InvalidOperation):
        return None

    hotel = (booking.get("hotel") or {}).get("name", "")
    lines = []

    for n in nightly:
        adjustment = n.get("adjustmentPercent", 0)
        season = n.get("seasonName")

        label = (
            f"{season} ({adjustment:+g}%)"
            if season else "Normal rate"
        )

        lines.append({
            "description": (
                f"{booking['roomType']} - {hotel} "
                f"({n['date']}, {label})"
            ),
            "qty": 1,
            "rate": n["rate"],
            "amount": n["rate"]
        })

    return lines


def bill_lines(booking, bag=()):
    """Room charges and any legacy souvenir charges."""
    n = nights_of(booking)
    total = booking.get("totalAmount") or 0

    lines = seasonal_bill_lines(booking)

    if lines is None:
        lines = [{
            "description": f"{booking['roomType']} – {booking['hotel']['name']} ({dhaka_date(booking['checkInDate'])} to {dhaka_date(booking['checkOutDate'])})",
            "qty": n,
            "rate": round_half_up(total / n),
            "amount": total,
        }]

    for s in [*booking.get("souvenirs", []), *bag]:
        lines.append({
            "description": f"Souvenir: {s['name']}",
            "qty": s["quantity"],
            "rate": s["price"],
            "amount": s["price"] * s["quantity"]
        })

    return lines


def email_billing_details(items):
    rows = "".join(
        f"<tr>"
        f"<td>{html.escape(str(i['description']))}</td>"
        f"<td>{i['qty']}</td>"
        f"<td>BDT {bdt(i['rate'])}</td>"
        f"<td>BDT {bdt(i['amount'])}</td>"
        f"</tr>"
        for i in items
    )

    return (
        "<h3>Payment breakdown</h3>"
        "<table border='1' cellpadding='8' cellspacing='0'>"
        "<tr><th>Description</th><th>Qty</th>"
        "<th>Rate</th><th>Amount</th></tr>"
        + rows +
        "</table>"
    )


def receipt_items(payment, booking):
    """Improve historical receipt presentation without changing records."""
    from decimal import Decimal

    original = payment.get("items", [])
    seasonal = seasonal_bill_lines(booking)

    if not seasonal or not original:
        return original

    first = original[0]

    # Replace only the original combined room-charge line.
    if first.get("qty") != nights_of(booking):
        return original

    if Decimal(str(first.get("amount", 0))) != Decimal(str(booking["totalAmount"])):
        return original

    if not first.get("description", "").startswith(booking["roomType"]):
        return original

    candidate = seasonal + original[1:]

    def amount_of(items):
        return sum(
            (Decimal(str(i["amount"])) for i in items),
            Decimal("0")
        )

    paid = Decimal(str(payment["amount"]))

    if amount_of(original) != paid or amount_of(candidate) != paid:
        return original

    return candidate


def bag_for(user):
    """The guest's shopping bag as bill lines."""
    cart = db[CARTS].find_one({"user": user["_id"]})
    items = (cart or {}).get("items", [])
    populate(items, "product", SOUVENIRS)
    return [{"product": i["product"]["_id"], "name": i["product"]["name"], "quantity": i["quantity"], "price": i["product"]["price"],
             "stock": i["product"].get("stock", 0)} for i in items if i.get("product")]


def total(lines):
    return sum(line["amount"] for line in lines)


def receipt_for(payment):
    booking = db[BOOKINGS].find_one({"_id": payment["booking"]}) or {}
    populate(booking, "hotel", HOTELS, ["name", "slug", "district"])
    user = db[USERS].find_one({"_id": payment["user"]}, {"name": 1, "email": 1}) or {}
    return {
        "invoiceNo": payment.get("invoiceNo", UNSET),
        "date": payment.get("createdAt"),
        "transactionId": payment["transactionId"],
        "bookingId": booking.get("_id"),
        "bookingRef": booking.get("bookingRef"),
        "hotel": (booking.get("hotel") or {}).get("name"),
        "guestName": user.get("name"),
        "guestEmail": user.get("email"),
        "method": payment["method"],
        "provider": payment.get("provider"),
        "demo": payment.get("demo", payment.get("provider") == "stripe"),
        "stripePaymentIntent": payment.get(
            "stripePaymentIntent",
            payment.get("paymentReference")
            if payment.get("provider") == "stripe"
            else None
        ),
        "paymentReference": payment.get("paymentReference"),
        "items": receipt_items(payment, booking),
        "total": payment["amount"],
        "currency": "BDT",
        "status": "PAID" if payment["status"] == "success" else "DECLINED",
        "bookingStatus": booking.get("status"),
        "cancellationPending": booking.get("cancellationPending", False),
        "cancellation": booking.get("cancellation"),
        "confirmationCode": (
            booking.get("confirmationCode")
            if booking.get("status") == "confirmed"
            and not booking.get("cancellationPending")
            else None
        ),
        "checkInDate": booking.get("checkInDate"),
        "checkOutDate": booking.get("checkOutDate"),
    }


def find_own_payment(txn_id, user):
    payment = db[PAYMENTS].find_one({"transactionId": text(txn_id).upper()})
    if not payment:
        raise ApiError(404, "Receipt not found")
    if payment["user"] != user["_id"]:
        raise ApiError(403, "This receipt belongs to another user")
    return payment


def next_invoice_no():
    # invoice numbers have a fixed width, so text order is number order
    last = db[PAYMENTS].find_one({"invoiceNo": {"$regex": r"^INV-\d+$"}}, {"invoiceNo": 1}, sort=[("invoiceNo", -1)])
    return f"INV-{int(last['invoiceNo'][4:]) + 1 if last else 100001}"


@bp.get("/summary/<booking_id>")
def summary(booking_id):
    """GET /api/payment/summary/:bookingId   What the guest is about to pay."""
    booking = find_own_booking(booking_id, g.user)
    items = bill_lines(booking)
    bag = [] if booking.get("paymentStatus") == "paid" else bag_for(g.user)
    bag_items = [{"productId": b["product"], "name": b["name"], "quantity": b["quantity"], "price": b["price"], "amount": b["price"] * b["quantity"]} for b in bag]
    last_paid = db[PAYMENTS].find_one({"booking": booking["_id"], "status": "success"}, {"transactionId": 1})
    hotel = booking["hotel"]
    return reply(
        bookingId=booking["_id"], bookingRef=booking["bookingRef"],
        hotel={"name": hotel["name"], "slug": hotel["slug"], "district": hotel["district"]},
        roomType=booking["roomType"], checkInDate=booking["checkInDate"], checkOutDate=booking["checkOutDate"],
        nights=nights_of(booking), guests=booking.get("guests", 1), items=items, total=total(items),
        bag={"items": bag_items, "total": total(bag_items)}, currency="BDT",
        bookingStatus=booking["status"], paymentStatus=booking.get("paymentStatus", "unpaid"),
        transactionId=last_paid["transactionId"] if last_paid else UNSET,
    )


@bp.post("/checkout")
def checkout():
    """Stripe-backed MFS and bank sandbox payments."""

    from services.stripe_demo import create_demo_payment

    data = body()
    user = g.user
    method = text(data.get("method")).lower()

    if method not in ("mfs", "bank"):
        raise ApiError(400, "Use Stripe Checkout for card payments")

    booking = find_own_booking(
        data.get("bookingId"), user
    )

    if (
        booking["status"] != "confirmed"
        or booking.get("paymentStatus") != "unpaid"
    ):
        raise ApiError(409, "Booking is not payable")

    problem = validate_details(method, data)

    if problem:
        raise ApiError(400, problem)

    approved, reason, reference = mock_gateway(method, data)

    items = bill_lines(booking)
    amount = total(items)

    lock = secrets.token_hex(16)

    claimed = db[BOOKINGS].find_one_and_update(
        {
            "_id": booking["_id"],
            "status": "confirmed",
            "paymentStatus": "unpaid",
            "cancellationPending": {"$ne": True}, "stripeLock": {"$exists": False}
        },
        {
            "$set": {
                "stripeLock": lock,
                "stripeDemoMethod": method,
                "stripeDemoApproved": approved,
                "stripeDemoAmount": amount
            }
        }
    )

    if not claimed:
        raise ApiError(409, "Another payment is already in progress")

    builtin = not stripe_ready()  # no Stripe key: the built-in test gateway decides
    transaction_id = ("DEMO-" if builtin else "STRIPE-") + lock.upper()

    base = {
        "transactionId": transaction_id,
        "booking": booking["_id"],
        "user": user["_id"],
        "method": method,
        "provider": "builtin" if builtin else "stripe",
        "demo": True,
        "paymentReference": reference,
        "amount": amount,
        "currency": "BDT",
        "items": items
    }

    try:
        if builtin:
            if not approved:
                raise ApiError(402, reason or "Payment declined")
            result = {"stripePaymentIntent": None}
        else:
            result = create_demo_payment(
                amount=amount,
                method=method,
                reference=booking["_id"],
                user_id=user["_id"],
                attempt_id=lock,
                approved=approved
            )

    except ApiError as err:
        if err.status != 402:
            raise

        db[PAYMENTS].insert_one({
            "_id": ObjectId(),
            **base,
            "status": "failed",
            "failureReason": reason or "Stripe sandbox payment declined",
            "createdAt": now(),
            "updatedAt": now()
        })

        db[BOOKINGS].update_one(
            {
                "_id": booking["_id"],
                "stripeLock": lock
            },
            {
                "$unset": {
                    "stripeLock": 1,
                    "stripeDemoMethod": 1,
                    "stripeDemoApproved": 1,
                    "stripeDemoAmount": 1
                }
            }
        )

        response = jsonify({
            "success": False,
            "status": "DECLINED",
            "title": "Payment Declined",
            "reason": reason or "Stripe declined the payment",
            "transactionId": transaction_id
        })

        response.status_code = 402
        return response

    except Exception:
        __import__("traceback").print_exc()
        raise ApiError(
            502,
            "Stripe payment requires verification. Contact support."
        )

    intent_id = result["stripePaymentIntent"]

    db[BOOKINGS].update_one(
        {
            "_id": booking["_id"],
            "stripeLock": lock
        },
        {
            "$set": {
                "stripePaymentIntent": intent_id
            }
        }
    )

    payment = None

    for attempt in range(5):
        candidate = {
            "_id": ObjectId(),
            **base,
            "stripePaymentIntent": intent_id,
            "status": "success",
            "invoiceNo": next_invoice_no(),
            "createdAt": now(),
            "updatedAt": now()
        }

        try:
            db[PAYMENTS].insert_one(candidate)
            payment = candidate
            break

        except DuplicateKeyError:
            payment = db[PAYMENTS].find_one({
                "transactionId": transaction_id
            })

            if payment:
                break

            if attempt == 4:
                raise

    paid_update = db[BOOKINGS].update_one(
        {
            "_id": booking["_id"],
            "stripeLock": lock,
            "status": "confirmed",
            "paymentStatus": "unpaid"
        },
        {
            "$set": {
                "paymentStatus": "paid",
                "paidAt": now(),
                "updatedAt": now(),
                "paymentProvider": base["provider"],
                "paymentMethod": method
            }
        }
    )

    if not paid_update.modified_count:
        raise ApiError(409, "Payment requires reconciliation")

    receipt = receipt_for(payment)

    try:
        send_mail(
            user.get("email"),
            f"GhurboDesh - Payment Successful: {booking['bookingRef']}",
            f"<h2>Demo Payment Successful</h2>"
            f"<p>Method: {method.upper()}</p>"
            f"<p>Amount: BDT {bdt(amount)}</p>"
            + email_billing_details(receipt["items"])
            + (f"<p>Stripe reference: {intent_id}</p>" if intent_id else f"<p>Reference: {html.escape(reference or '')}</p>")
            + "<p>Your check-in OTP will arrive separately.</p>"
            "<p>No real money was charged.</p>",
            kind="receipt",
            booking=booking["_id"],
            wait=True
        )
    except Exception:
        __import__("traceback").print_exc()

    try:
        issue_otp(booking, user.get("email"))
    except Exception:
        __import__("traceback").print_exc()

    return reply(
        status="PAID",
        title="Demo Payment Successful",
        message="Your Stripe sandbox payment has been verified" if not builtin else "Your test payment was approved",
        receipt=receipt
    )



def stripe_client():
    import os
    import stripe
    key = os.getenv("STRIPE_SECRET_KEY", "")
    if not key.startswith("sk_test_"):
        raise ApiError(503, "Configure a Stripe sandbox secret key in api/.env")
    return stripe.StripeClient(key)


@bp.get("/options")
def options():
    """GET /api/payment/options   Which payment methods work here (card needs a Stripe sandbox key)."""
    return reply(stripe=stripe_ready(), methods=["card", "mfs", "bank"] if stripe_ready() else ["mfs", "bank"])


@bp.post("/stripe/start")
def stripe_start():
    booking = find_own_booking(body().get("bookingId"), g.user)
    if booking["status"] != "confirmed" or booking.get("paymentStatus") != "unpaid":
        raise ApiError(409, "Booking is not payable")
    client = stripe_client()
    previous = booking.get("stripeSession")
    if previous:
        session = client.v1.checkout.sessions.retrieve(previous)
        if session.status == "open":
            return reply(url=session.url)
        if session.payment_status == "paid":
            return reply(verify=True)
        if session.status != "expired":
            raise ApiError(409, "Previous checkout is still processing")
        db[BOOKINGS].update_one({"_id": booking["_id"], "stripeSession": previous}, {"$unset": {"stripeSession": 1, "stripeLock": 1}})
    lock = secrets.token_hex(16)
    claimed = db[BOOKINGS].find_one_and_update({"_id": booking["_id"], "status": "confirmed", "paymentStatus": "unpaid", "cancellationPending": {"$ne": True}, "stripeLock": {"$exists": False}}, {"$set": {"stripeLock": lock}})
    if not claimed:
        raise ApiError(409, "Checkout already in progress")
    from decimal import Decimal, ROUND_HALF_UP
    amount = int((Decimal(str(total(bill_lines(booking)))) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    origin = f"http://localhost:{config.PORT}"
    path = f"/trips/{booking['_id']}/pay"
    try:
        session = client.v1.checkout.sessions.create({"mode": "payment", "allowed_payment_method_types": ["card"], "line_items": [{"price_data": {"currency": "bdt", "unit_amount": amount, "product_data": {"name": f"GhurboDesh booking {booking['bookingRef']}"}}, "quantity": 1}], "success_url": origin + path + "?stripe=success", "cancel_url": origin + path + "?stripe=cancel", "metadata": {"booking": str(booking["_id"]), "user": str(g.user["_id"]) }}, options={"idempotency_key": lock})
    except Exception:
        import traceback
        traceback.print_exc()
        # Preserve uncertain payment attempt.
        pass
        raise ApiError(502, "Stripe could not create checkout. Check sandbox configuration and try again.")
    db[BOOKINGS].update_one({"_id": booking["_id"], "stripeLock": lock}, {"$set": {"stripeSession": session.id, "stripeAmount": amount}})
    return reply(url=session.url)


@bp.post("/stripe/verify")
def stripe_verify():
    booking = find_own_booking(body().get("bookingId"), g.user)
    sid = booking.get("stripeSession")
    if not sid:
        raise ApiError(404, "No Stripe checkout found")
    session = stripe_client().v1.checkout.sessions.retrieve(sid)
    if session.payment_status != "paid" or session.status != "complete" or session.livemode or session.currency != "bdt" or session.amount_total != booking.get("stripeAmount") or session.metadata.to_dict().get("booking") != str(booking["_id"]) or session.metadata.to_dict().get("user") != str(g.user["_id"]):
        raise ApiError(409, "Stripe has not verified this payment")
    txn = "STRIPE-" + booking["stripeLock"].upper()
    existing = db[PAYMENTS].find_one({"transactionId": txn})
    if not existing:
        items = bill_lines(booking)
        from decimal import Decimal
        if Decimal(str(total(items))) * 100 != session.amount_total:
            raise ApiError(409, "Booking amount changed; contact support")
        for attempt in range(5):
            candidate = {"_id": ObjectId(), "transactionId": txn, "booking": booking["_id"], "user": g.user["_id"], "method": "card", "paymentReference": session.payment_intent, "provider": "stripe", "demo": True, "currency": "BDT", "stripePaymentIntent": session.payment_intent, "stripeSession": sid, "amount": total(items), "items": items, "status": "success", "invoiceNo": next_invoice_no(), "createdAt": now(), "updatedAt": now()}
            try:
                db[PAYMENTS].insert_one(candidate)
                existing = candidate
                break
            except DuplicateKeyError:
                existing = db[PAYMENTS].find_one({"transactionId": txn})
                if existing:
                    break
                if attempt == 4:
                    raise
    paid_update = db[BOOKINGS].update_one({"_id": booking["_id"], "stripeSession": sid, "status": "confirmed", "paymentStatus": "unpaid"}, {"$set": {"paymentStatus": "paid", "paidAt": now(), "updatedAt": now()}})

    if paid_update.modified_count:
        try:
            delivery = send_mail(
                g.user.get("email"),
                f"GhurboDesh - Payment Successful: {booking['bookingRef']}",
                f"<h2>Payment Successful</h2>"
                f"<p>Your Stripe payment has been verified.</p>"
                f"<p>Booking: {booking['bookingRef']}</p>"
                f"<p>Amount: BDT {bdt(existing['amount'])}</p>"
                + email_billing_details(receipt_items(existing, booking))
                + "<p>Your check-in OTP will arrive separately.</p>"
                "<p>Thank you for choosing GhurboDesh.</p>",
                kind="receipt",
                booking=booking["_id"],
                wait=True
            )
            if delivery and delivery.get("status") == "sent":
                print("[SUCCESS] Payment confirmation email delivered", flush=True)
            else:
                print("[ERROR] Payment confirmation email failed", flush=True)
        except Exception:
            __import__("traceback").print_exc()

        try:
            issue_otp(booking, g.user.get("email"))
            print("[SUCCESS] Check-in OTP email delivered", flush=True)
        except Exception:
            __import__("traceback").print_exc()

    return reply(receipt=receipt_for(existing))


@bp.get("/receipt/<txn_id>")
def receipt(txn_id):
    """GET /api/payment/receipt/:txnId"""
    payment = find_own_payment(txn_id, g.user)
    if payment["status"] != "success":
        raise ApiError(404, "Receipt not found")
    return reply(receipt=receipt_for(payment))


@bp.get("/history")
def history():
    """GET /api/payment/history   The user's payment attempts, newest first."""
    payments = list(db[PAYMENTS].find({"user": g.user["_id"]}, {"items": 0, "user": 0}).sort("createdAt", -1))
    populate(payments, "booking", BOOKINGS, ["bookingRef", "hotel"])
    bookings = [p["booking"] for p in payments if p.get("booking")]
    populate(bookings, "hotel", HOTELS, ["name"])
    return reply(payments=payments)


def bdt(n):
    """1234567 -> "12,34,567" (Indian digit grouping, as on Bangladeshi bills)."""
    value = round(float(n), 3)
    whole, _, fraction = f"{abs(value):.3f}".partition(".")
    fraction = fraction.rstrip("0")
    head, tail = whole[:-3], whole[-3:]
    groups = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    grouped = ",".join(groups + [tail]) if groups else tail
    return ("-" if value < 0 else "") + grouped + (f".{fraction}" if fraction else "")


@bp.get("/invoice/<txn_id>")
def invoice(txn_id):
    """GET /api/payment/invoice/:txnId   Printable HTML invoice (opened in a new tab with ?token=)."""
    payment = find_own_payment(txn_id, g.user)
    if payment["status"] != "success":
        raise ApiError(404, "Invoice not found")
    r = receipt_for(payment)
    esc = lambda s: html.escape("" if s is None else str(s), quote=True).replace("&#x27;", "&#39;")
    rows = "".join(f"<tr><td>{esc(i['description'])}</td><td>{_num(i['qty'])}</td><td>{bdt(i['rate'])}</td><td class=\"num\">{bdt(i['amount'])}</td></tr>" for i in r["items"])
    date = r["date"].astimezone(DHAKA).strftime("%d/%m/%Y, %H:%M:%S")
    sandbox_notice = ""
    if r.get("demo"):
        sandbox_notice = (
            '<div class="code">'
            '<strong>DEMO PAYMENT - STRIPE SANDBOX</strong><br>'

            'Stripe PaymentIntent: '
            + esc(r.get("stripePaymentIntent")) +
            '</div>'
        )

    payment_label = "PAID"
    booking_notice = (
        '<div class="code">'
        'Request a valid check-in OTP from My trips when you arrive.'
        '</div>'
    )

    if r.get("bookingStatus") == "cancelled":
        payment_label = "ORIGINALLY PAID"
        c = r.get("cancellation") or {}

        booking_notice = (
            '<div class="code">'
            '<strong>BOOKING CANCELLED</strong><br>'
        )

        if c.get("state") == "completed":
            booking_notice += (
                'Refund amount: BDT ' +
                bdt(c.get("refundAmount", 0)) + '<br>'
                'Cancellation charge: BDT ' +
                bdt(c.get("cancellationCharge", 0)) + '<br>'
                'Refund status: ' +
                esc(c.get("refundStatus")) + '<br>'
            )

            if c.get("stripeRefundId"):
                booking_notice += (
                    'Stripe refund: ' +
                    esc(c["stripeRefundId"]) + '<br>'
                )

        booking_notice += (
            'Check-in OTP is no longer valid.</div>'
        )

    elif r.get("cancellationPending"):
        booking_notice = (
            '<div class="code">'
            'Cancellation under review. Check-in disabled.'
            '</div>'
        )

    page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Invoice {esc(r['invoiceNo'])}</title>
<style>
 body{{font-family:Inter,Arial,sans-serif;background:#f7f8f7;color:#1f2925;margin:0;padding:32px}}
 .card{{max-width:680px;margin:auto;background:#fff;border:1px solid #e6eae7;border-radius:8px;padding:32px}}
 h1{{color:#176b50;margin:0;font-size:22px}} .muted{{color:#68736d;font-size:13px}}
 .top{{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px}}
 table{{width:100%;border-collapse:collapse;margin:16px 0;font-size:14px}}
 th{{color:#68736d;font-weight:600;font-size:12px;text-transform:uppercase;text-align:left}}
 th,td{{padding:10px 8px;border-bottom:1px solid #eef0ee}} .num{{text-align:right}}
 .paid{{background:#eaf3ee;color:#176b50;padding:3px 10px;border-radius:5px;font-size:12px;font-weight:600}}
 .total{{display:flex;justify-content:flex-end;gap:16px;align-items:center;font-size:20px;font-weight:600}}
 .code{{margin-top:24px;padding:12px 16px;background:#f7f8f7;border-radius:6px;font-size:14px}}
 button{{margin-top:24px;padding:10px 20px;background:#176b50;color:#fff;border:0;border-radius:6px;font-weight:600;cursor:pointer}}
 @media print{{button{{display:none}}body{{background:#fff;padding:0}}.card{{border:0}}}}
</style></head><body><div class="card">
 <div class="top"><div><h1>GhurboDesh</h1><div class="muted">National Tourism Platform, Bangladesh</div></div>
 <div style="text-align:right"><div style="font-weight:600">INVOICE</div><div class="muted">No: {esc(r['invoiceNo'])}<br>Date: {esc(date)}</div></div></div>
 <div class="muted">Billed to</div><div style="font-weight:600">{esc(r['guestName'])}</div><div class="muted">{esc(r['guestEmail'])}</div>
 <table><tr><th>Description</th><th>Qty</th><th>Rate</th><th class="num">Amount</th></tr>{rows}</table>
 <div class="total"><span class="paid">{esc(payment_label)}</span><span>BDT {bdt(r['total'])}</span></div>
 <div class="muted" style="margin-top:16px">Transaction ID: {esc(r['transactionId'])}<br>Method: {esc(r['method'].upper())} ({esc(r['paymentReference'])})<br>Booking: {esc(r['bookingRef'])} · {esc(r['hotel'])}</div>
 {sandbox_notice}
 {booking_notice}
 <button onclick="window.print()">Print / Save as PDF</button>
</div></body></html>"""
    return Response(page, mimetype="text/html")


def _num(n):
    return int(n) if isinstance(n, float) and n.is_integer() else n

