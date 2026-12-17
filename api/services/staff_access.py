"""Property-level access control for hotel staff."""

from flask import g
from database import oid, is_object_id
from errors import ApiError


def allowed_staff_hotels():
    user = g.user
    role = user.get("role")

    if role == "admin":
        return None

    if role == "hotel_manager":
        values = user.get("managedHotels") or []
    elif role == "frontdesk":
        values = [user.get("assignedHotel")]
    else:
        raise ApiError(403, "Staff access required")

    return [
        oid(str(value)) for value in values
        if value and is_object_id(str(value))
    ]


def enforce_staff_property(hotel_id):
    allowed = allowed_staff_hotels()

    if allowed is not None and str(hotel_id) not in {
        str(value) for value in allowed
    }:
        raise ApiError(403, "You are not assigned to this property")


def staff_booking_filter():
    allowed = allowed_staff_hotels()
    return {} if allowed is None else {
        "hotel": {"$in": allowed}
    }
