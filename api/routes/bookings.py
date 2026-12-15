"""Bookings of the signed-in traveller: book a room, see trips, cancel, get the check-in code again.

    POST /api/bookings                      book a room (emails the 6-digit check-in code)
    GET  /api/bookings/mine                 the traveller's trips
    POST /api/bookings/:bookingId/cancel    cancel an unpaid booking before check-in
    POST /api/bookings/:bookingId/resend-code
    GET  /api/bookings/:bookingId/review-eligibility
"""
from flask import Blueprint, g

from database import BOOKINGS, HOTELS, PAYMENTS, REVIEWS, ROOMS, UNSET, db, now, populate
from errors import ApiError
from helpers import body, find_hotel, find_own_booking, reply
from mailer import send_mail
from models import booking as booking_model
from models.booking import DONE
from routes.reviews import review_eligibility
from services.booking import (cancellation_email, check_dates, confirmation_email, is_bd_mobile, room_options, rooms_left)
from services.otp import OTP_MINUTES, issue_otp

bp = Blueprint("bookings", __name__)


def send_code(booking, hotel):
    subject, html = confirmation_email(booking, hotel)
    return send_mail(booking.get("guestEmail") or g.user.get("email"), subject, html, kind="booking_confirmation", booking=booking["_id"])


@bp.post("")
def create_booking():
    """POST /api/bookings  { hotel, roomType, checkInDate, checkOutDate, guests, phone?, guestName? }
    Books a room for the signed-in user and emails them the check-in code."""
    data, user = body(), g.user
    if not data.get("hotel"):
        raise ApiError(400, "hotel is required")
    if not data.get("roomType"):
        raise ApiError(400, "roomType is required")
    hotel = find_hotel(data["hotel"])
    if hotel.get("approvalStatus") != "approved":
        raise ApiError(409, "This hotel is not open for bookings yet")
    check_in, check_out, nights = check_dates(data.get("checkInDate"), data.get("checkOutDate"))

    option = next((r for r in room_options(hotel) if r["type"].lower() == str(data["roomType"]).strip().lower()), None)
    if not option:
        raise ApiError(400, f'{hotel["name"]} has no room "{data["roomType"]}"')
    try:
        guests = int(data.get("guests", 1))
    except (TypeError, ValueError):
        guests = 0
    capacity = option.get("capacity", 2)
    if guests < 1:
        raise ApiError(400, "guests must be a whole number of at least 1")
    if guests > capacity:
        raise ApiError(400, f"{option['type']} sleeps up to {capacity} guests")

    guest_name = str(data.get("guestName") or user.get("name") or "").strip()
    phone = str(data.get("phone") or user.get("phone") or "").strip()
    if not guest_name:
        raise ApiError(400, "guestName is required")
    if not is_bd_mobile(phone):
        raise ApiError(400, "Enter a valid Bangladeshi mobile number (01XXXXXXXXX)")
    if rooms_left(hotel, option["type"], check_in, check_out) == 0:
        raise ApiError(409, f"No {option['type']} rooms are free for these dates. Try other dates or another room.")

    booking = booking_model.new_booking(
        bookingRef=_unique_ref(), confirmationCode="PENDING-" + __import__("secrets").token_hex(16),
        hotel=hotel["_id"], user=user["_id"], guestName=guest_name, guestEmail=user.get("email"), phone=phone,
        roomType=option["type"], guests=guests, checkInDate=check_in, checkOutDate=check_out, source="online",
        totalAmount=option["pricePerNight"] * nights,
    )
    db[BOOKINGS].insert_one(booking)
    # two people may have booked the last room at the same moment: keep only the first booking
    if _overbooked(hotel, option["type"], check_in, check_out, booking):
        db[BOOKINGS].delete_one({"_id": booking["_id"]})
        raise ApiError(409, f"Someone just booked the last {option['type']} room for these dates. Try other dates or another room.")

    email = {"to": user.get("email")}
    populate(booking, "hotel", HOTELS, ["name", "slug", "district", "address", "checkInTime", "checkOutTime"])
    return reply(201, message="Booking created. Complete payment to receive your check-in OTP.",
                 booking=booking_model.to_json(booking), emailedTo=email["to"])


def _unique_ref():
    for _ in range(20):
        ref = booking_model.make_booking_ref()
        if not db[BOOKINGS].find_one({"bookingRef": ref}, {"_id": 1}):
            return ref
    raise ApiError(500, "Could not make a booking reference, please try again")


def _overbooked(hotel, room_type, check_in, check_out, booking):
    """True when, counting the bookings made before this one, there was no room left for it."""
    total = db[ROOMS].count_documents({"hotel": hotel["_id"], "type": room_type})
    if not total:
        return False
    earlier = db[BOOKINGS].count_documents({
        "hotel": hotel["_id"], "roomType": room_type, "status": {"$in": ["confirmed", "checked_in"]},
        "checkInDate": {"$lt": check_out}, "checkOutDate": {"$gt": check_in}, "_id": {"$lt": booking["_id"]},
    })
    return earlier >= total


@bp.get("/mine")
def my_bookings():
    """GET /api/bookings/mine   The signed-in traveller's trips, with what they can do next (pay, cancel, review)."""
    user = g.user
    every = list(db[BOOKINGS].find({"user": user["_id"]}).sort("checkInDate", 1))
    populate(every, "hotel", HOTELS, ["name", "slug", "district", "address"])
    populate(every, "room", ROOMS, ["roomNumber"])
    # upcoming and current stays first (soonest first), then past ones (most recent first)
    bookings = [b for b in every if b["status"] not in DONE] + [b for b in reversed(every) if b["status"] in DONE]
    ids = [b["_id"] for b in bookings]
    paid = {str(p["booking"]): p for p in db[PAYMENTS].find({"booking": {"$in": ids}, "status": "success"}, {"booking": 1, "transactionId": 1, "invoiceNo": 1})}
    reviewed = {str(r["booking"]): r for r in db[REVIEWS].find({"booking": {"$in": ids}}, {"booking": 1, "rating": 1})}

    trips = []
    for b in bookings:
        key = str(b["_id"])
        payment = paid.get(key) or {}
        trips.append({
            **booking_model.to_json(b),
            "transactionId": payment.get("transactionId", UNSET),
            "invoiceNo": payment.get("invoiceNo", UNSET),
            "review": reviewed.get(key),
            "canPay": b.get("paymentStatus") == "unpaid" and b["status"] != "cancelled",
            "canCancel": b["status"] == "confirmed" and b.get("paymentStatus") == "unpaid",
            "canReview": b["status"] == "checked_out" and key not in reviewed,
        })
    return reply(user={"_id": user["_id"], "name": user["name"], "email": user["email"]}, bookings=trips)


@bp.post("/<booking_id>/cancel")
def cancel_booking(booking_id):
    """POST /api/bookings/:bookingId/cancel   Cancels an unpaid booking before check-in; its code stops working."""
    booking = find_own_booking(booking_id, g.user)
    if booking["status"] != "confirmed":
        raise ApiError(409, f"This booking can't be cancelled: it is {booking['status'].replace('_', ' ')}")
    if booking.get("paymentStatus") == "paid":
        raise ApiError(409, "This booking is already paid. Please contact the hotel to cancel it.")
    t = now()
    result = db[BOOKINGS].update_one({"_id": booking["_id"], "status": "confirmed", "paymentStatus": "unpaid", "stripeLock": {"$exists": False}}, {"$set": {"status": "cancelled", "cancelledAt": t, "updatedAt": t}})
    if not result.modified_count:
        raise ApiError(409, "This booking was just changed. Reload and try again.")
    booking.update(status="cancelled", cancelledAt=t, updatedAt=t)
    subject, html = cancellation_email(booking, booking["hotel"])
    send_mail(booking.get("guestEmail") or g.user.get("email"), subject, html, kind="booking_cancelled", booking=booking["_id"])
    return reply(message=f"Booking {booking['bookingRef']} cancelled", booking=booking_model.to_json(booking))


@bp.post("/<booking_id>/resend-code")
def resend_code(booking_id):
    """POST /api/bookings/:bookingId/resend-code   Emails a new check-in code (the previous one stops working)."""
    booking = find_own_booking(booking_id, g.user)
    if booking["status"] != "confirmed":
        raise ApiError(409, f"The check-in code is only needed before check-in; this booking is {booking['status'].replace('_', ' ')}")
    issue_otp(booking, booking.get("guestEmail") or g.user.get("email"))
    return reply(message=f"New check-in code sent to {booking.get('guestEmail') or g.user.get('email')}. It is valid for {OTP_MINUTES} minutes; only the newest code works.")


# GET /api/bookings/:bookingId/review-eligibility
bp.get("/<booking_id>/review-eligibility")(review_eligibility)
