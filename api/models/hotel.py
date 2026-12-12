"""hotels: every hotel, from its application (pending) to approved or rejected."""
import re
from datetime import datetime

from database import HOTELS, UNSET, db
from models.schema import Field

STATUSES = ["pending", "approved", "rejected"]

ROOM_TYPE = {  # "Standard", "Deluxe", "Suite" with the price per night in BDT
    "type": Field(str, required=True),
    "pricePerNight": Field(float, required=True, min=0),
    "capacity": Field(float, default=2),
}

FIELDS = {
    "name": Field(str, required=True, trim=True),
    "slug": Field(str, required=True, trim=True, lower=True),
    "district": Field(str, required=True),
    "address": Field(str, required=True),
    "starRating": Field(float, required=True, min=1, max=5),
    "guestRating": Field(float, default=0, min=0, max=10),
    "reviewCount": Field(float, default=0),
    "verifiedRating": Field(float, default=0, min=0, max=5),  # average of verified guest reviews (1-5)
    "verifiedReviewCount": Field(float, default=0),
    "amenities": Field(list, of=Field(str)),
    "roomTypes": Field(list, of=ROOM_TYPE, required=True, message="At least one room type is required"),
    "distanceFromCenterKm": Field(float, default=0),
    "location": Field(dict, fields={"lat": Field(float, min=-90, max=90), "lng": Field(float, min=-180, max=180)}),
    "landmarks": Field(list, of={"name": Field(str, required=True), "distanceKm": Field(float, required=True, min=0)}),
    "images": Field(list, of=Field(str)),
    "checkInTime": Field(str, default="14:00"),
    "checkOutTime": Field(str, default="12:00"),
    "approvalStatus": Field(str, enum=STATUSES, default="pending"),
    # Hotel Approval Portal: what the manager submits and what the admin decides
    "applicationId": Field(str, upper=True),  # e.g. GD-0121
    "owner": Field(dict, fields={"name": Field(str, trim=True), "phone": Field(str, trim=True), "email": Field(str, trim=True, lower=True)}),
    "tradeLicense": Field(dict, fields={"number": Field(str, trim=True), "validUntil": Field(datetime), "documentUrl": Field(str)}),
    "reviewedAt": Field(datetime),
    "reviewedBy": Field(str),
    "rejectionReason": Field(str, trim=True),
}


def slugify(name):
    """"Hotel Shanti Nibash" -> "hotel-shanti-nibash"."""
    return re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", name.lower()))


def next_application_id():
    """Sequential ids: GD-0121, GD-0122, ..."""
    last = db[HOTELS].find_one({"applicationId": {"$regex": r"^GD-\d+$"}}, {"applicationId": 1}, sort=[("applicationId", -1)])
    number = int(last["applicationId"][3:]) + 1 if last else 1
    return f"GD-{number:04d}"


def starting_price(hotel):
    prices = [r["pricePerNight"] for r in hotel.get("roomTypes") or []]
    return min(prices) if prices else None


def to_json(hotel):
    """The hotel plus two worked-out values: startingPrice (cheapest room) and isVerified."""
    if not isinstance(hotel, dict):
        return hotel
    out = {k: v for k, v in hotel.items() if k != "__v"}
    price = starting_price(hotel)
    out["startingPrice"] = price if price is not None else UNSET
    out["isVerified"] = hotel.get("approvalStatus") == "approved"
    return out
