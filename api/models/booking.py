"""bookings: a stay at a hotel, from booking to check-in, check-out and payment.

Fields: bookingRef (GD-7Q2K9A), confirmationCode (6 digits for the front desk), hotel, user (empty for
walk-ins), guestName, phone, roomType, guests, checkInDate, checkOutDate, source (online | walk-in),
status (confirmed | checked_in | checked_out | cancelled), idDocument {idType, idNumber, verified}, room,
checkedInAt, checkedOutAt, totalAmount (room charges, BDT), paymentStatus (unpaid | paid), paidAt,
souvenirs [{product, name, quantity, price}] and souvenirTotal (souvenirs added at payment).
"""
import random

from bson import ObjectId

from database import BOOKINGS, DAY, db, now
from models import hotel as hotel_model

ID_TYPES = ["NID", "Passport", "Birth Certificate", "Driving License"]
DONE = ("checked_out", "cancelled")


def new_booking(**data):
    """A booking with the default values filled in."""
    t = now()
    booking = {
        "_id": ObjectId(), "guests": 1, "source": "online", "status": "confirmed", "idDocument": {"verified": False},
        "paymentStatus": "unpaid", "souvenirs": [], "souvenirTotal": 0,
    }
    booking.update(data)
    booking.setdefault("createdAt", t)
    booking.setdefault("updatedAt", t)
    return booking


def make_booking_ref():
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "GD-" + "".join(random.choice(chars) for _ in range(6))


def generate_confirmation_code():
    """A random 6-digit code that no other booking uses."""
    for _ in range(20):
        code = str(random.randint(100000, 999999))
        if not db[BOOKINGS].find_one({"confirmationCode": code}, {"_id": 1}):
            return code
    raise RuntimeError("Could not generate a unique confirmation code")


def nights(booking):
    start, end = booking.get("checkInDate"), booking.get("checkOutDate")
    if not start or not end:
        return None
    return max(1, round((end - start) / DAY))


def to_json(booking):
    """The booking plus nights and amountDue (room + souvenirs)."""
    if not isinstance(booking, dict):
        return booking
    out = {k: v for k, v in booking.items() if k != "__v"}
    if isinstance(out.get("hotel"), dict):
        out["hotel"] = hotel_model.to_json(out["hotel"])
    out["nights"] = nights(booking)
    out["amountDue"] = (booking.get("totalAmount") or 0) + (booking.get("souvenirTotal") or 0)
    return out


PAYMENT_INTERNALS = ("stripeLock", "stripeSession", "stripeAmount")


def staff_json(booking):
    """to_json for front-desk staff: without the online payment's internal details."""
    out = to_json(booking)
    if isinstance(out, dict):
        for key in PAYMENT_INTERNALS:
            out.pop(key, None)
    return out
