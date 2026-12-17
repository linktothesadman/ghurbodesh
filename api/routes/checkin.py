"""Check-in by the 6-digit confirmation code (hotel staff).   /api/checkin"""
import re

from flask import Blueprint, g

from database import BOOKINGS, HOTELS, ROOMS, db, populate
from errors import ApiError
from helpers import body, reply
from models import booking as booking_model
from services.checkin import check_in_booking, check_out_booking
from services.inventory_lock import synchronized_inventory
from services.otp import validate_otp
from services.staff import require_hotel_access

bp = Blueprint("checkin", __name__)


def read_code(value):
    code = re.sub(r"\s+", "", str(value or ""))
    if not re.fullmatch(r"\d{6}", code):
        raise ApiError(400, "Enter the 6-digit confirmation code")
    return code


def find_by_code(code):
    booking = db[BOOKINGS].find_one({"confirmationCode": code})
    if not booking:
        raise ApiError(404, "No booking matches this confirmation code")
    require_hotel_access(g.user, booking["hotel"])  # staff only see bookings at their own hotels
    return booking


@bp.get("/<code>")
def lookup(code):
    """GET /api/checkin/:code
    Looks up a booking by its confirmation code so the desk can review it before checking in."""
    booking = find_by_code(read_code(code))
    if booking.get("status") != "checked_in":
        validate_otp(booking)
    populate(booking, "hotel", HOTELS, ["name", "slug", "district", "checkInTime", "checkOutTime"])
    populate(booking, "room", ROOMS, ["roomNumber", "type", "floor"])
    return reply(booking=booking_model.staff_json(booking))


@bp.post("")
@synchronized_inventory
def check_in():
    """POST /api/checkin   { code, roomNumber?, idType?, idNumber? }
    Verifies the code, moves the booking from confirmed to checked_in and records the time."""
    data = body()
    booking = find_by_code(read_code(data.get("code")))
    validate_otp(booking)
    check_in_booking(booking, data.get("idType"), data.get("idNumber"), data.get("roomNumber"))
    db[BOOKINGS].update_one(
        {"_id": booking["_id"]},
        {"$unset": {"otpExpiresAt": 1}}
    )
    where = f" to room {booking['room']['roomNumber']}" if booking.get("room") else ""
    return reply(message=f"{booking['guestName']} checked in{where}", booking=booking_model.staff_json(booking))


@bp.post("/checkout")
@synchronized_inventory
def check_out():
    """POST /api/checkin/checkout   { code }
    Checks the guest out and sends the room for cleaning."""
    booking = find_by_code(read_code(body().get("code")))
    check_out_booking(booking)
    return reply(message=f"{booking['guestName']} checked out", booking=booking_model.staff_json(booking))
