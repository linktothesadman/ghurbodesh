"""Check-in and check-out, used by the front desk (/api/frontdesk) and the code check-in (/api/checkin)."""
from flask import g, has_request_context
from pymongo import ReturnDocument

from database import BOOKINGS, HOTELS, ROOMS, db, now, populate
from errors import ApiError
from helpers import day_range
from models.booking import ID_TYPES
from services.inventory_lock import synchronized_inventory


def assert_can_check_in(booking):
    """Checks that a booking can be checked in today."""
    if booking["status"] != "confirmed":
        raise ApiError(409, f"Cannot check in: booking is {booking['status']}")
    start_of_today, end_of_today = day_range()
    if booking["checkInDate"] >= end_of_today:
        raise ApiError(409, "Too early: check-in date is in the future")
    if booking["checkOutDate"] <= start_of_today:
        raise ApiError(409, "This booking's stay has already ended")


def staff_member():
    """{_id, name} of the signed-in staff member, recorded on check-in and check-out."""
    user = g.get("user") if has_request_context() else None
    return {"_id": user["_id"], "name": user.get("name")} if user else None


def check_id(id_type, id_number):
    if id_type not in ID_TYPES:
        raise ApiError(400, f"idType must be one of: {', '.join(ID_TYPES)}")
    if not id_number or len(str(id_number).strip()) < 6:
        raise ApiError(400, "A valid idNumber is required")


@synchronized_inventory
def check_in_booking(booking, id_type=None, id_number=None, room_number=None):
    """Marks a booking as checked in. Optionally verifies an ID document and assigns a room."""
    fresh = db[BOOKINGS].find_one({"_id": booking["_id"]})

    if not fresh:
        raise ApiError(404, "Booking not found")

    if fresh.get("cancellationPending"):
        raise ApiError(409, "Booking cancellation is being processed")

    if fresh.get("paymentStatus") != "paid":
        raise ApiError(403, "Payment required before check-in")

    booking.update(fresh)  # the caller's copy, so it gets the room and times set below
    assert_can_check_in(booking)
    if id_type or id_number:
        check_id(id_type, id_number)

    room = None
    if room_number:
        from services.occupancy import blocked_room_ids

        blocked = blocked_room_ids(
            booking["hotel"],
            booking["checkInDate"],
            booking["checkOutDate"],
        )

        candidate = db[ROOMS].find_one({
            "hotel": booking["hotel"],
            "roomNumber": str(room_number),
        })

        if candidate and candidate["_id"] in blocked:
            raise ApiError(
                409,
                "This room is blocked for maintenance during the stay"
            )

        # Claim the room in one step, only if it is still available and matches the booked type
        room = db[ROOMS].find_one_and_update(
            {"hotel": booking["hotel"], "roomNumber": str(room_number), "type": booking.get("inventoryType") or booking["roomType"], "status": "available"},
            {"$set": {"status": "occupied", "updatedAt": now()}},
            return_document=ReturnDocument.AFTER,
        )
        if not room:
            raise ApiError(409, f"Room {room_number} is not an available {booking['roomType']} room")

    changes = {"status": "checked_in", "checkedInAt": now(), "checkedInBy": staff_member(), "updatedAt": now()}
    if id_type:
        changes["idDocument"] = {"idType": id_type, "idNumber": str(id_number).strip(), "verified": True}
    if room:
        changes["room"] = room["_id"]
    try:
        result = db[BOOKINGS].update_one(
            {
                "_id": booking["_id"],
                "status": "confirmed",
                "paymentStatus": "paid",
                "cancellationPending": {"$ne": True}
            },
            {"$set": changes}
        )

        if result.modified_count != 1:
            raise ApiError(
                409,
                "Booking changed during check-in. Reload and try again."
            )
    except Exception:
        if room:  # release the room again
            db[ROOMS].update_one({"_id": room["_id"]}, {"$set": {"status": "available"}})
        raise
    booking.update(changes)
    populate(booking, "room", ROOMS, ["roomNumber", "type", "floor"])
    populate(booking, "hotel", HOTELS, ["name", "slug", "district", "checkInTime", "checkOutTime"])
    return booking


@synchronized_inventory
def check_out_booking(booking):
    """Closes the stay and sends the assigned room (if any) to housekeeping."""
    if booking["status"] != "checked_in":
        raise ApiError(409, f"Cannot check out: booking is {booking['status']}")
    if booking.get("room"):
        db[ROOMS].update_one({"_id": booking["room"]}, {"$set": {"status": "cleaning", "updatedAt": now()}})
    changes = {"status": "checked_out", "checkedOutAt": now(), "checkedOutBy": staff_member(), "updatedAt": now()}
    db[BOOKINGS].update_one({"_id": booking["_id"]}, {"$set": changes})
    booking.update(changes)
    populate(booking, "room", ROOMS, ["roomNumber", "type", "status"])
    populate(booking, "hotel", HOTELS, ["name", "slug", "district"])
    return booking
