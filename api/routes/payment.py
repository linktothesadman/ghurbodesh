from services.otp import issue_otp
"""Demo Payment Gateway & Receipt Generator.   /api/payment

No real money moves: the mock gateway approves or declines based on these test details:
    card: any valid card; a number ending in 0002 is declined
    mfs:  bKash / Nagad / Rocket / Upay; OTP 123456 approves, anything else is declined
    bank: any account; an account ending in 0000 has insufficient balance
Souvenirs in the guest's bag can be added to the bill when they pay.
"""
import html
import re
import secrets
import time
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


def bill_lines(booking, bag=()):
    """Bill lines for a booking: the room, souvenirs already on it, and (optionally) the guest's bag."""
    n = nights_of(booking)
    total = booking.get("totalAmount") or 0
    lines = [{
        "description": f"{booking['roomType']} – {booking['hotel']['name']} ({dhaka_date(booking['checkInDate'])} to {dhaka_date(booking['checkOutDate'])})",
        "qty": n,
        "rate": round_half_up(total / n),
        "amount": total,
    }]
    for s in [*booking.get("souvenirs", []), *bag]:
        lines.append({"description": f"Souvenir: {s['name']}", "qty": s["quantity"], "rate": s["price"], "amount": s["price"] * s["quantity"]})
    return lines


def bag_for(user):
    """The guest's souvenir bag as bill lines."""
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
        "paymentReference": payment.get("paymentReference"),
        "items": payment.get("items", []),
        "total": payment["amount"],
        "currency": "BDT",
        "status": "PAID" if payment["status"] == "success" else "DECLINED",
        "confirmationCode": booking.get("confirmationCode"),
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
    """POST /api/payment/checkout
    body: { bookingId, method: card|mfs|bank, includeSouvenirs?: boolean, ...details for the method }"""
    data = body()
    user = g.user
    method = text(data.get("method")).lower()
    if method not in METHODS:
        raise ApiError(400, "method must be one of: card, mfs, bank")

    booking = find_own_booking(data.get("bookingId") if data.get("bookingId") is not None else data.get("booking_id"), user)
    if booking["status"] == "cancelled":
        raise ApiError(409, "A cancelled booking cannot be paid")
    if booking.get("paymentStatus") == "paid":
        raise ApiError(409, "This booking is already paid")
    problem = validate_details(method, data)
    if problem:
        raise ApiError(400, problem)

    bag = []
    short = next((i for i in bag if i["quantity"] > i["stock"]), None)
    if short:
        raise ApiError(409, f"Only {short['stock']} left of {short['name']}. Update your bag and try again.")
    items = bill_lines(booking, bag)
    amount = total(items)

    time.sleep(config.PAYMENT_DELAY_MS / 1000)  # talking to the "gateway"
    approved, reason, reference = mock_gateway(method, data)
    transaction_id = "TXN" + secrets.token_hex(6).upper()
    base = {"transactionId": transaction_id, "booking": booking["_id"], "user": user["_id"], "method": method,
            "paymentReference": reference, "amount": amount, "items": items}

    if not approved:
        t = now()
        db[PAYMENTS].insert_one({"_id": ObjectId(), **base, "status": "failed", "failureReason": reason, "createdAt": t, "updatedAt": t})
        response = jsonify({"success": False, "status": "DECLINED", "title": "Payment Declined",
                            "message": f"Payment declined: {reason}. Your booking is not paid yet.", "reason": reason, "transactionId": transaction_id})
        response.status_code = 402
        return response

    # Claim the booking first so two payments can't both go through
    claimed = db[BOOKINGS].find_one_and_update({"_id": booking["_id"], "paymentStatus": "unpaid", "stripeLock": {"$exists": False}},
                                               {"$set": {"paymentStatus": "paid", "paidAt": now(), "updatedAt": now()}})
    if not claimed:
        raise ApiError(409, "This booking is already paid")

    # Take souvenirs out of stock; undo everything if one has sold out in the meantime
    taken = []

    def undo():
        for t in taken:
            db[SOUVENIRS].update_one({"_id": t["product"]}, {"$inc": {"stock": t["quantity"]}})
        db[BOOKINGS].update_one({"_id": booking["_id"]}, {"$set": {"paymentStatus": "unpaid"}, "$unset": {"paidAt": 1}})

    for item in bag:
        ok = db[SOUVENIRS].update_one({"_id": item["product"], "stock": {"$gte": item["quantity"]}}, {"$inc": {"stock": -item["quantity"]}})
        if not ok.modified_count:
            undo()
            raise ApiError(409, f"{item['name']} just sold out. Update your bag and try again.")
        taken.append(item)

    payment = None
    try:
        for attempt in range(5):
            t = now()
            candidate = {"_id": ObjectId(), **base, "status": "success", "invoiceNo": next_invoice_no(), "createdAt": t, "updatedAt": t}
            try:
                db[PAYMENTS].insert_one(candidate)
                payment = candidate
                break
            except DuplicateKeyError as err:  # retry only if another payment took the invoice number
                if "invoiceNo" not in str(err) or attempt == 4:
                    raise
    except Exception:
        undo()
        raise

    # Paid: move the bag onto the booking's bill
    if bag:
        db[BOOKINGS].update_one({"_id": booking["_id"]}, {
            "$push": {"souvenirs": {"$each": [{"product": b["product"], "name": b["name"], "quantity": b["quantity"], "price": b["price"]} for b in bag]}},
            "$inc": {"souvenirTotal": sum(b["price"] * b["quantity"] for b in bag)},
        })
        db[CARTS].update_one({"user": user["_id"]}, {"$set": {"items": [], "updatedAt": now()}})
    try:
        issue_otp(booking, user.get("email"))
    except Exception:
        __import__("traceback").print_exc()

    receipt = receipt_for(payment)

    send_mail(user.get("email"), f"GhurboDesh receipt {receipt['invoiceNo']} – {receipt['hotel']}",
              f"<p>Hi {html.escape(user.get('name', ''))},</p><p>We received your payment of <b>BDT {bdt(amount)}</b> for booking {booking['bookingRef']}.</p>"
              f"<p>Transaction ID: {transaction_id}<br>Your check-in OTP is sent separately.</p>"
              "<p>Enjoy the trip!<br>GhurboDesh</p>", kind="receipt", booking=booking["_id"])

    return reply(status="PAID", title="Payment Successful", message="Your booking is paid and a receipt was sent to your email", receipt=receipt)



def stripe_client():
    import os
    import stripe
    key = os.getenv("STRIPE_SECRET_KEY", "")
    if not key.startswith("sk_test_"):
        raise ApiError(503, "Configure a Stripe sandbox secret key in api/.env")
    return stripe.StripeClient(key)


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
    claimed = db[BOOKINGS].find_one_and_update({"_id": booking["_id"], "status": "confirmed", "paymentStatus": "unpaid", "stripeLock": {"$exists": False}}, {"$set": {"stripeLock": lock}})
    if not claimed:
        raise ApiError(409, "Checkout already in progress")
    from decimal import Decimal, ROUND_HALF_UP
    amount = int((Decimal(str(total(bill_lines(booking)))) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    from flask import request
    origin = f"http://localhost:{config.PORT}"
    path = f"/trips/{booking['_id']}/pay"
    try:
        session = client.v1.checkout.sessions.create({"mode": "payment", "allowed_payment_method_types": ["card"], "line_items": [{"price_data": {"currency": "bdt", "unit_amount": amount, "product_data": {"name": f"GhurboDesh booking {booking['bookingRef']}"}}, "quantity": 1}], "success_url": origin + path + "?stripe=success", "cancel_url": origin + path + "?stripe=cancel", "metadata": {"booking": str(booking["_id"]), "user": str(g.user["_id"]) }}, options={"idempotency_key": lock})
    except Exception as e:
        import traceback
        traceback.print_exc()
        db[BOOKINGS].update_one({"_id": booking["_id"], "stripeLock": lock}, {"$unset": {"stripeLock": 1}})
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
            candidate = {"_id": ObjectId(), "transactionId": txn, "booking": booking["_id"], "user": g.user["_id"], "method": "card", "paymentReference": session.payment_intent, "provider": "stripe", "stripeSession": sid, "amount": total(items), "items": items, "status": "success", "invoiceNo": next_invoice_no(), "createdAt": now(), "updatedAt": now()}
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
                f"<p>Your check-in OTP will arrive separately.</p>"
                f"<p>Thank you for choosing GhurboDesh.</p>",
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
 <div class="total"><span class="paid">PAID</span><span>BDT {bdt(r['total'])}</span></div>
 <div class="muted" style="margin-top:16px">Transaction ID: {esc(r['transactionId'])}<br>Method: {esc(r['method'].upper())} ({esc(r['paymentReference'])})<br>Booking: {esc(r['bookingRef'])} · {esc(r['hotel'])}</div>
 <div class="code">Request a valid check-in OTP from My trips when you arrive.</div>
 <button onclick="window.print()">Print / Save as PDF</button>
</div></body></html>"""
    return Response(page, mimetype="text/html")


def _num(n):
    return int(n) if isinstance(n, float) and n.is_integer() else n

