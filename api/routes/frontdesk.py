"""Feature 01: Front-Desk Check-In (hotel staff).   /api/frontdesk"""
import re

from flask import Blueprint, g

from database import BOOKINGS, DAY, HOTELS, ROOMS, db, dhaka_date, populate
from errors import ApiError
from helpers import arg, body, day_range, find_hotel, reply
from models import booking as booking_model
from services.booking import room_options
from services.checkin import check_id, check_in_booking, check_out_booking
from services.inventory_lock import synchronized_inventory
from services.otp import validate_otp
from services.seasonal_pricing import quote_stay
from services.staff import hotel_query, hotels_for, require_hotel_access

bp = Blueprint("frontdesk", __name__)


@bp.get("/hotels")
def my_hotels():
    """GET /api/frontdesk/hotels   The hotels this account works at (front-desk staff: the ones their manager assigned)."""
    hotels = hotels_for(g.user)
    return reply(count=len(hotels), hotels=hotels)


# The same list under the name the seasonal-rates page uses
bp.get("/properties", endpoint="staff_properties")(my_hotels)


def staff_hotel(hotel_id):
    hotel = find_hotel(hotel_id)
    require_hotel_access(g.user, hotel["_id"])
    return hotel


@bp.get("/hotels/<hotel_id>/arrivals")
def get_arrivals(hotel_id):
    """API 1.1  GET /api/frontdesk/hotels/:hotelId/arrivals?date=YYYY-MM-DD
    Lists the guests expected to arrive at a hotel on a given day (default: today)."""
    hotel = staff_hotel(hotel_id)
    start, end = day_range(arg("date") or None)
    query = {"hotel": hotel["_id"], "checkInDate": {"$gte": start, "$lt": end}}
    if arg("status"):
        query["status"] = arg("status")
    bookings = list(db[BOOKINGS].find(query, {"hotel": 0}).sort([("status", 1), ("guestName", 1)]))
    populate(bookings, "room", ROOMS, ["roomNumber", "type"])
    summary = {
        "expected": len(bookings),
        "checkedIn": sum(1 for b in bookings if b["status"] == "checked_in"),
        "pending": sum(1 for b in bookings if b["status"] == "confirmed"),
    }
    return reply(hotel=hotel["name"], date=dhaka_date(start), summary=summary, arrivals=[booking_model.staff_json(b) for b in bookings])


@bp.get("/bookings/search")
def search_booking():
    """API 1.2  GET /api/frontdesk/bookings/search?ref=GD-XXXXXX  or  ?code=123456  or  ?phone=01XXXXXXXXX
    Looks up a reservation by booking reference, confirmation code or the guest's phone number."""
    ref, code, phone = arg("ref"), arg("code"), arg("phone")
    if not ref and not code and not phone:
        raise ApiError(400, "Provide a booking ref, confirmation code or phone number")
    query = {"bookingRef": ref.upper()} if ref else {"confirmationCode": code.strip()} if code else {"phone": phone}
    query.update(hotel_query(g.user))  # only bookings at this account's hotels
    bookings = list(db[BOOKINGS].find(query).sort("checkInDate", -1))
    if not bookings:
        raise ApiError(404, "No booking found")
    populate(bookings, "hotel", HOTELS, ["name", "slug", "district", "checkInTime"])
    populate(bookings, "room", ROOMS, ["roomNumber", "type", "floor"])
    return reply(count=len(bookings), bookings=[booking_model.staff_json(b) for b in bookings])


@bp.get("/hotels/<hotel_id>/rooms")
def get_rooms(hotel_id):
    """API 1.3  GET /api/frontdesk/hotels/:hotelId/rooms?type=Deluxe&status=available
    The room board, so the receptionist can pick a room to assign."""
    hotel = staff_hotel(hotel_id)
    query = {"hotel": hotel["_id"], "status": arg("status") or "available"}
    if arg("type"):
        query["type"] = arg("type")
    rooms = list(db[ROOMS].find(query, {"hotel": 0}).sort("roomNumber", 1))
    return reply(hotel=hotel["name"], count=len(rooms), rooms=rooms)


@bp.post("/bookings")
@synchronized_inventory
def create_walk_in():
    """API 1.4  POST /api/frontdesk/bookings
    Creates a walk-in reservation at the desk (guest arrives without booking online)."""
    data = body()
    hotel_key, guest_name, phone, room_type = data.get("hotel"), data.get("guestName"), data.get("phone"), data.get("roomType")
    guests, nights = data.get("guests", 1), data.get("nights", 1)
    if not hotel_key or not guest_name or not phone or not room_type:
        raise ApiError(400, "hotel, guestName, phone and roomType are required")
    if not re.fullmatch(r"01[3-9]\d{8}", str(phone)):
        raise ApiError(400, "phone must be a valid Bangladeshi mobile number (01XXXXXXXXX)")
    try:
        if isinstance(nights, bool):
            raise ValueError()
        nights = float(nights)
        if not nights.is_integer() or not 1 <= nights <= 30:
            raise ValueError()
        nights = int(nights)
    except (TypeError, ValueError, OverflowError):
        raise ApiError(400, "nights must be a whole number between 1 and 30")

    hotel = staff_hotel(hotel_key)
    if hotel.get("approvalStatus") != "approved":
        raise ApiError(409, "This hotel is not open for bookings yet")
    rt = next((r for r in room_options(hotel) if r["type"].lower() == str(room_type).lower()), None)
    if not rt:
        raise ApiError(400, f'{hotel["name"]} has no room type "{room_type}"')
    try:
        if isinstance(guests, bool):
            raise ValueError()
        guests = float(guests)
        if not guests.is_integer() or guests < 1:
            raise ValueError()
        guests = int(guests)
    except (TypeError, ValueError, OverflowError):
        raise ApiError(400, "Guests must be a positive whole number")

    if guests > rt.get("capacity", 2):
        raise ApiError(400, f"{rt['type']} rooms hold at most {rt.get('capacity', 2)} guests")

    start, _ = day_range()

    from services.occupancy import available_for_stay

    left = available_for_stay(
        hotel["_id"], rt.get("inventoryType") or rt["type"], start,
        start + nights * DAY
    )

    if left is None or left <= 0:
        raise ApiError(409, "No rooms available for this stay")

    pricing = quote_stay(hotel, rt, start, start + nights * DAY)

    booking = booking_model.new_booking(
        bookingRef=booking_model.make_booking_ref(),
        confirmationCode=booking_model.generate_confirmation_code(),
        hotel=hotel["_id"], guestName=str(guest_name).strip(), phone=str(phone), roomType=rt["type"], inventoryType=rt.get("inventoryType") or rt["type"], guests=guests,
        checkInDate=start, checkOutDate=start + nights * DAY, source="walk-in", totalAmount=pricing["total"], pricing=pricing,
    )
    db[BOOKINGS].insert_one(booking)
    return reply(201, message="Walk-in booking created", booking=booking_model.staff_json(booking))


def _booking_by_ref(ref):
    booking = db[BOOKINGS].find_one({"bookingRef": ref.upper()})
    if not booking:
        raise ApiError(404, "Booking not found")
    require_hotel_access(g.user, booking["hotel"])
    return booking


@bp.put("/bookings/<ref>/check-in")
@synchronized_inventory
def check_in(ref):
    """API 1.5  PUT /api/frontdesk/bookings/:ref/check-in   { idType, idNumber, roomNumber, code? }
    Verifies the guest's ID, assigns a room and marks the booking as checked in.
    Online bookings must be paid and need the guest's current check-in code; walk-ins do not."""
    data = body()
    id_type, id_number, room_number = data.get("idType"), data.get("idNumber"), data.get("roomNumber")
    check_id(id_type, id_number)
    if not room_number:
        raise ApiError(400, "roomNumber is required")
    booking = _booking_by_ref(ref)
    if booking.get("source") == "online":
        # Online guests pay first and show the check-in code (OTP) emailed to them
        validate_otp(booking)
        if str(data.get("code") or "").strip() != booking.get("confirmationCode"):
            raise ApiError(403, "Enter the guest's check-in code (code) to check in an online booking")
    check_in_booking(booking, id_type, id_number, room_number)
    db[BOOKINGS].update_one({"_id": booking["_id"]}, {"$unset": {"otpExpiresAt": 1}})
    return reply(message=f"{booking['guestName']} checked in to room {booking['room']['roomNumber']}", booking=booking_model.staff_json(booking))


@bp.put("/bookings/<ref>/check-out")
@synchronized_inventory
def check_out(ref):
    """API 1.6  PUT /api/frontdesk/bookings/:ref/check-out
    Closes the stay and sends the room to housekeeping."""
    booking = _booking_by_ref(ref)
    check_out_booking(booking)
    return reply(message=f"{booking['guestName']} checked out; room sent for cleaning", booking=booking_model.staff_json(booking))
