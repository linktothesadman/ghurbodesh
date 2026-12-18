"""Hotel staff tools for each staff role (Staff Account Delegation).   /api/desk

    GET   /api/desk/me                              my staff role, what it allows, and my hotels
    GET   /api/desk/hotels/:hotelId/rooms           room board: every room with its status        (rooms)
    PATCH /api/desk/rooms/:roomId   { status }      mark a room available / cleaning / maintenance (room_status)
    POST  /api/desk/bookings/:ref/cancel  { reason } cancel a booking before check-in              (cancel)
    POST  /api/desk/bookings/:ref/resend-code       email the guest a new check-in code            (resend_code)
    POST  /api/desk/bookings/:ref/move-room  { roomNumber }  move a staying guest to another room  (move_room)
    GET   /api/desk/hotels/:hotelId/payments        payments and invoices of the hotel             (payments)
    GET   /api/desk/hotels/:hotelId/unpaid          unpaid bookings that can be paid at the desk   (payments)
    POST  /api/desk/bookings/:ref/pay  { method, reference? }  take payment at the desk            (payments)

Which staff role may call which route is in services/staff.py (ENDPOINT_PERMISSIONS). Every route is also
limited to the hotels of the signed-in account.
"""
import secrets

from bson import ObjectId
from flask import Blueprint, g
from pymongo.errors import DuplicateKeyError

from database import BOOKINGS, HOTELS, PAYMENTS, ROOMS, USERS, db, is_object_id, now, oid, populate
from errors import ApiError
from helpers import arg, body, find_hotel, reply
from mailer import send_mail
from models import booking as booking_model
from routes.payment import bill_lines, next_invoice_no, receipt_for, total
from services.booking import cancellation_email
from services.cancellation_process import prepare_cancellation, process_cancellation
from services.inventory_lock import synchronized_inventory
from services.checkin import staff_member
from services.otp import OTP_MINUTES, issue_otp
from services.staff import STAFF_ROLES, permissions_for, require_hotel_access, staff_role, hotels_for

bp = Blueprint("desk", __name__)

ROOM_STATUSES = ["available", "cleaning", "maintenance"]  # "occupied" is set by check-in and check-out only
DESK_METHODS = {"cash": "Cash", "card": "Card (POS machine)", "mfs": "bKash / Nagad"}


def staff_hotel(hotel_id):
    hotel = find_hotel(hotel_id)
    require_hotel_access(g.user, hotel["_id"])
    return hotel


def booking_by_ref(ref):
    booking = db[BOOKINGS].find_one({"bookingRef": str(ref).upper()})
    if not booking:
        raise ApiError(404, "Booking not found")
    require_hotel_access(g.user, booking["hotel"])
    return booking


def guest_email(booking):
    if booking.get("guestEmail"):
        return booking["guestEmail"]
    user = db[USERS].find_one({"_id": booking["user"]}, {"email": 1}) if booking.get("user") else None
    return (user or {}).get("email")


def with_rooms(booking):
    if isinstance(booking.get("hotel"), ObjectId):
        populate(booking, "hotel", HOTELS, ["name", "slug", "district"])
    populate(booking, "room", ROOMS, ["roomNumber", "type", "floor"])
    return booking_model.staff_json(booking)


@bp.get("/me")
def me():
    """What the signed-in staff account is allowed to do, for the staff pages and menu."""
    role = staff_role(g.user)
    info = STAFF_ROLES.get(role) or {"label": {"hotel_manager": "Hotel manager", "admin": "Tourism Board admin"}.get(g.user.get("role"), "Staff"),
                                     "about": "Can do everything at their hotels."}
    return reply(staffRole=role, label=info["label"], about=info["about"], permissions=permissions_for(g.user), hotels=hotels_for(g.user))


# ---- Housekeeping ----

@bp.get("/hotels/<hotel_id>/rooms")
def room_board(hotel_id):
    hotel = staff_hotel(hotel_id)
    rooms = list(db[ROOMS].find({"hotel": hotel["_id"]}, {"hotel": 0}).sort("roomNumber", 1))
    counts = {s: sum(1 for r in rooms if r.get("status") == s) for s in ["available", "occupied", "cleaning", "maintenance"]}
    return reply(hotel=hotel["name"], counts=counts, rooms=rooms)


@bp.patch("/rooms/<room_id>")
@synchronized_inventory
def set_room_status(room_id):
    status = str(body().get("status") or "")
    if status not in ROOM_STATUSES:
        raise ApiError(400, "status must be available, cleaning or maintenance")
    room = db[ROOMS].find_one({"_id": oid(room_id)}) if is_object_id(room_id) else None
    if not room:
        raise ApiError(404, "Room not found")
    require_hotel_access(g.user, room["hotel"])
    if room.get("status") == "occupied":
        raise ApiError(409, f"Room {room['roomNumber']} has a guest staying. It changes when the guest checks out.")
    t = now()
    result = db[ROOMS].update_one({"_id": room["_id"], "status": {"$ne": "occupied"}},
                                  {"$set": {"status": status, "statusBy": staff_member(), "statusAt": t, "updatedAt": t}})
    if not result.matched_count:
        raise ApiError(409, f"Room {room['roomNumber']} was just taken by a guest. Reload the board.")
    words = {"available": "is ready for guests", "cleaning": "is being cleaned", "maintenance": "is under maintenance"}
    return reply(message=f"Room {room['roomNumber']} {words[status]}", room={**room, "status": status})


# ---- Front Desk Supervisor ----

@bp.post("/bookings/<ref>/cancel")
@synchronized_inventory
def cancel(ref):
    booking = booking_by_ref(ref)
    reason = str(body().get("reason") or "").strip()
    if not reason:
        raise ApiError(400, "Write why the booking is cancelled")
    if booking["status"] != "confirmed":
        raise ApiError(409, f"Only bookings that are not checked in can be cancelled; this one is {booking['status'].replace('_', ' ')}")
    if booking.get("cancellationPending"):
        raise ApiError(409, "This booking is already being cancelled")
    online_payment = db[PAYMENTS].find_one({"booking": booking["_id"], "status": "success", "provider": {"$in": ["stripe", "builtin"]}}, {"_id": 1})
    if booking.get("user") and not booking.get("paidAtDesk") and (online_payment or booking.get("paymentStatus") == "unpaid"):
        # Online bookings go through the guest's cancellation policy: the refund goes back to their Stripe payment
        _, _, quote = prepare_cancellation(booking["_id"], booking["user"])
        record = process_cancellation(booking["_id"], booking["user"], quote["refundMinor"])
        t = now()
        db[BOOKINGS].update_one({"_id": booking["_id"]}, {"$set": {"cancelledBy": staff_member(), "cancelReason": reason[:300], "updatedAt": t}})
        booking = db[BOOKINGS].find_one({"_id": booking["_id"]})
        populate(booking, "hotel", HOTELS, ["name", "slug", "district"])
        email = guest_email(booking)
        if email:
            subject, html = cancellation_email(booking, booking["hotel"])
            send_mail(email, subject, html, kind="booking_cancelled", booking=booking["_id"])
        if record.get("refundAmount"):
            refund = f" BDT {record['refundAmount']:,.0f} refunded to the guest ({record['refundPercentage']}%)."
        else:
            refund = " No refund under the hotel's cancellation policy." if record.get("paidAmount") else ""
        return reply(message=f"Booking {booking['bookingRef']} cancelled.{refund}", booking=with_rooms(booking), cancellation=record)
    # Walk-ins, bookings paid at the desk and older bookings without an online payment record:
    # any refund is paid back at the desk by Accounts
    t = now()
    changes = {"status": "cancelled", "cancelledAt": t, "cancelledBy": staff_member(), "cancelReason": reason[:300], "updatedAt": t}
    result = db[BOOKINGS].update_one({"_id": booking["_id"], "status": "confirmed", "stripeLock": {"$exists": False}},
                                     {"$set": changes, "$unset": {"otpExpiresAt": 1}})
    if not result.modified_count:
        raise ApiError(409, "This booking was just changed. Search for it again.")
    booking.update(changes)
    populate(booking, "hotel", HOTELS, ["name", "slug", "district"])
    email = guest_email(booking)
    if email:
        subject, html = cancellation_email(booking, booking["hotel"])
        send_mail(email, subject, html, kind="booking_cancelled", booking=booking["_id"])
    paid = " It was already paid: ask Accounts to refund the guest." if booking.get("paymentStatus") == "paid" else ""
    return reply(message=f"Booking {booking['bookingRef']} cancelled.{paid}", booking=with_rooms(booking))


@bp.post("/bookings/<ref>/resend-code")
def resend_code(ref):
    booking = booking_by_ref(ref)
    if booking.get("source") != "online":
        raise ApiError(409, "Walk-in bookings don't use a check-in code")
    if booking["status"] != "confirmed":
        raise ApiError(409, f"The check-in code is only needed before check-in; this booking is {booking['status'].replace('_', ' ')}")
    if booking.get("paymentStatus") != "paid":
        raise ApiError(409, "The guest gets a check-in code once the booking is paid")
    email = guest_email(booking)
    if not email:
        raise ApiError(409, "This booking has no guest email to send the code to")
    issue_otp(booking, email)
    return reply(message=f"New check-in code sent to {email}. It is valid for {OTP_MINUTES} minutes.")


@bp.post("/bookings/<ref>/move-room")
@synchronized_inventory
def move_room(ref):
    booking = booking_by_ref(ref)
    number = str(body().get("roomNumber") or "").strip()
    if not number:
        raise ApiError(400, "roomNumber is required")
    if booking["status"] != "checked_in":
        raise ApiError(409, "Only a guest who is staying can be moved to another room")
    old = db[ROOMS].find_one({"_id": booking.get("room")}) if booking.get("room") else None
    if old and old["roomNumber"] == number:
        raise ApiError(400, f"The guest is already in room {number}")
    new = db[ROOMS].find_one_and_update(
        {"hotel": booking["hotel"], "roomNumber": number, "type": booking.get("inventoryType") or booking["roomType"], "status": "available"},
        {"$set": {"status": "occupied", "updatedAt": now()}})
    if not new:
        raise ApiError(409, f"Room {number} is not a free {booking.get('inventoryType') or booking['roomType']} room")
    if old:
        db[ROOMS].update_one({"_id": old["_id"]}, {"$set": {"status": "cleaning", "updatedAt": now()}})
    move = {"from": old["roomNumber"] if old else None, "to": number, "at": now(), "by": staff_member()}
    db[BOOKINGS].update_one({"_id": booking["_id"]}, {"$set": {"room": new["_id"], "updatedAt": now()}, "$push": {"roomMoves": move}})
    booking.update(room=new["_id"], roomMoves=booking.get("roomMoves", []) + [move])
    return reply(message=f"{booking['guestName']} moved to room {number}" + (f"; room {old['roomNumber']} sent for cleaning" if old else ""),
                 booking=with_rooms(booking))


# ---- Accounts / Cashier ----

@bp.get("/hotels/<hotel_id>/payments")
def payments(hotel_id):
    hotel = staff_hotel(hotel_id)
    bookings = {b["_id"]: b for b in db[BOOKINGS].find({"hotel": hotel["_id"]}, {"bookingRef": 1, "guestName": 1, "source": 1})}
    rows = list(db[PAYMENTS].find({"booking": {"$in": list(bookings)}}, {"items": 0}).sort("createdAt", -1).limit(200))
    out = []
    for p in rows:
        b = bookings.get(p["booking"], {})
        out.append({"transactionId": p["transactionId"], "invoiceNo": p.get("invoiceNo"), "status": p["status"], "method": p["method"],
                    "amount": p["amount"], "date": p.get("createdAt"), "bookingRef": b.get("bookingRef"), "guestName": b.get("guestName"),
                    "takenAt": "desk" if p.get("takenBy") else "online", "takenBy": (p.get("takenBy") or {}).get("name"),
                    "failureReason": p.get("failureReason"), "refunded": (p.get("refund") or {}).get("refundAmount") or 0})
    paid = [p for p in out if p["status"] == "success"]
    summary = {"received": sum(p["amount"] for p in paid), "count": len(paid),
               "atDesk": sum(p["amount"] for p in paid if p["takenAt"] == "desk"), "declined": len(out) - len(paid),
               "refunded": sum(p["refunded"] for p in paid)}
    return reply(hotel=hotel["name"], summary=summary, payments=out)


@bp.get("/hotels/<hotel_id>/unpaid")
def unpaid(hotel_id):
    hotel = staff_hotel(hotel_id)
    query = {"hotel": hotel["_id"], "paymentStatus": "unpaid", "status": {"$in": ["confirmed", "checked_in", "checked_out"]}, "cancellationPending": {"$ne": True}}
    if arg("ref"):
        query["bookingRef"] = arg("ref").upper()
    bookings = list(db[BOOKINGS].find(query).sort("checkInDate", 1).limit(100))
    populate(bookings, "room", ROOMS, ["roomNumber"])
    return reply(count=len(bookings), bookings=[booking_model.staff_json(b) for b in bookings])


@bp.post("/bookings/<ref>/pay")
@synchronized_inventory
def take_payment(ref):
    booking = booking_by_ref(ref)
    data = body()
    method = str(data.get("method") or "").lower()
    if method not in DESK_METHODS:
        raise ApiError(400, "method must be cash, card or mfs")
    reference = str(data.get("reference") or "").strip()[:60]
    if method != "cash" and not reference:
        raise ApiError(400, "Enter the POS slip or bKash / Nagad transaction number")
    if booking["status"] == "cancelled":
        raise ApiError(409, "A cancelled booking cannot be paid")
    populate(booking, "hotel", HOTELS, ["name", "slug", "district"])
    items = bill_lines(booking)
    amount = total(items)
    claimed = db[BOOKINGS].find_one_and_update({"_id": booking["_id"], "paymentStatus": "unpaid", "stripeLock": {"$exists": False}},
                                               {"$set": {"paymentStatus": "paid", "paidAt": now(), "paidAtDesk": True, "updatedAt": now()}})
    if not claimed:
        raise ApiError(409, "This booking is already paid")
    base = {"provider": "desk", "currency": "BDT", "transactionId": "TXN" + secrets.token_hex(6).upper(), "booking": booking["_id"], "user": booking.get("user"),
            "method": method, "paymentReference": reference or "Cash at the desk", "amount": amount, "items": items,
            "status": "success", "takenBy": staff_member()}
    payment = None
    for attempt in range(5):
        t = now()
        candidate = {"_id": ObjectId(), **base, "invoiceNo": next_invoice_no(), "createdAt": t, "updatedAt": t}
        try:
            db[PAYMENTS].insert_one(candidate)
            payment = candidate
            break
        except DuplicateKeyError as err:
            if "invoiceNo" not in str(err) or attempt == 4:
                db[BOOKINGS].update_one({"_id": booking["_id"]}, {"$set": {"paymentStatus": "unpaid"}, "$unset": {"paidAt": 1, "paidAtDesk": 1}})
                raise
    if booking.get("source") == "online" and booking["status"] == "confirmed":
        email = guest_email(booking)
        if email:  # online guests check in with a code that is sent once the booking is paid
            try:
                issue_otp(booking, email)
            except Exception:
                __import__("traceback").print_exc()
    receipt = receipt_for(payment)
    receipt["guestName"] = receipt.get("guestName") or booking["guestName"]
    return reply(201, message=f"{DESK_METHODS[method]} payment of BDT {amount:,.0f} recorded for {booking['bookingRef']} (invoice {payment['invoiceNo']})",
                 receipt=receipt)
