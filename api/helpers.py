"""Small helpers shared by the routes."""
from datetime import datetime

from flask import jsonify, request

import config

from database import BOOKINGS, DAY, DHAKA, HOTELS, db, is_object_id, oid, populate
from errors import ApiError


def reply(code=200, /, **data):
    """A JSON reply: {"success": true, ...data}, with HTTP status `code`."""
    response = jsonify({"success": True, **data})
    response.status_code = code
    return response


def body():
    """The JSON body of the request ({} when there is none)."""
    if request.data and request.is_json:
        data = request.get_json(silent=True)
        if data is None:
            raise ApiError(400, "The request body is not valid JSON")
        return data if isinstance(data, dict) else {}
    return request.get_json(silent=True) or {}


def arg(name, default=""):
    """A query string value (?name=...)."""
    return request.args.get(name, default)


def to_int(text, default):
    """Like JavaScript's parseInt(text) || default."""
    try:
        return int(float(str(text).strip())) or default
    except (TypeError, ValueError):
        return default


def find_hotel(id_or_slug):
    """A hotel by its _id or its slug (e.g. "inani-shore-resort")."""
    key = str(id_or_slug)
    query = {"_id": oid(key)} if is_object_id(key) else {"slug": key.lower()}
    hotel = db[HOTELS].find_one(query)
    if not hotel:
        raise ApiError(404, f"Hotel not found: {key}")
    return hotel


def day_range(date_text=None):
    """Start and end of a calendar day in Bangladesh time (today when no date is given)."""
    if date_text:
        try:
            start = datetime.strptime(date_text, "%Y-%m-%d").replace(tzinfo=DHAKA)
        except ValueError:
            raise ApiError(400, "date must be in YYYY-MM-DD format")
    else:
        start = datetime.now(DHAKA).replace(hour=0, minute=0, second=0, microsecond=0)
    return start, start + DAY


def find_own_booking(id_or_ref, user):
    """A booking by _id or booking reference (GD-7Q2K9A) that belongs to the signed-in user."""
    if not id_or_ref:
        raise ApiError(400, "bookingId is required")
    key = str(id_or_ref).strip()
    query = {"_id": oid(key)} if is_object_id(key) else {"bookingRef": key.upper()}
    booking = db[BOOKINGS].find_one(query)
    if not booking:
        raise ApiError(404, "Booking not found")
    if booking.get("user") != user["_id"]:
        raise ApiError(403, "This booking belongs to another user")
    return populate(booking, "hotel", HOTELS, ["name", "slug", "district", "address", "checkInTime", "checkOutTime"])


def site_origin():
    """The address the site is opened at (e.g. http://localhost:5000 or the Render address), for links back to it."""
    return config.PUBLIC_URL or request.host_url.rstrip("/")
