"""Property & Room Listings for hotel managers. Guests only see published listings.   /api/rooms"""
from bson import ObjectId
from flask import Blueprint, g

from auth import require_role
from database import HOTELS, ROOM_LISTINGS, contains, db, is_object_id, now, oid, populate
from errors import ApiError
from helpers import arg, body, find_hotel, reply
from models import room_listing as listing_model
from models.schema import check

bp = Blueprint("rooms", __name__)
manager = require_role("hotel_manager", "admin")

FIELDS = ["roomName", "roomType", "baseRate", "guestCapacity", "amenities", "description", "imageUrl", "status"]
HOTEL_FIELDS = ["name", "slug", "district"]



def assigned_hotels():
    if g.user.get("role") == "admin":
        return None
    return [
        oid(value)
        for value in g.user.get("managedHotels", [])
        if is_object_id(value)
    ]


def enforce_ownership(hotel_id):
    allowed = assigned_hotels()
    if allowed is not None and hotel_id not in allowed:
        raise ApiError(403, "You cannot manage this property")


@bp.get("/properties")
@manager
def managed_properties():
    allowed = assigned_hotels()
    query = {} if allowed is None else {
        "_id": {"$in": allowed}
    }
    hotels = list(db[HOTELS].find(
        query, {"name": 1, "slug": 1, "district": 1}
    ).sort("name", 1))
    return reply(hotels=hotels)


def pick(data):
    return {f: data[f] for f in FIELDS if f in data and data[f] is not None}


def find_listing(room_id):
    if not is_object_id(room_id):
        raise ApiError(400, "Invalid room id")
    room = db[ROOM_LISTINGS].find_one({"_id": oid(room_id)})
    if not room:
        raise ApiError(404, "Room not found")
    enforce_ownership(room["hotel"])
    return populate(room, "hotel", HOTELS, HOTEL_FIELDS)


def hotel_filter():
    """{hotel: id} from ?hotel=<id or slug>."""
    key = arg("hotel") or arg("hotelId")
    if key:
        hotel_id = find_hotel(key)["_id"]
        enforce_ownership(hotel_id)
        return {"hotel": hotel_id}
    allowed = assigned_hotels()
    return {} if allowed is None else {
        "hotel": {"$in": allowed}
    }


def save(room, changes):
    """Checks the whole listing with the changes, then saves them."""
    hotel = room["hotel"]
    fields = check("RoomListing", listing_model.FIELDS, {**room, "hotel": hotel["_id"] if isinstance(hotel, dict) else hotel, **changes})
    fields.pop("hotel")
    fields["updatedAt"] = now()
    db[ROOM_LISTINGS].update_one({"_id": room["_id"]}, {"$set": fields})
    room.update(fields)
    return room


@bp.get("")
@manager
def list_rooms():
    """GET /api/rooms?hotel=&type=&status=&search="""
    query = hotel_filter()
    room_type, status, search = arg("type"), arg("status"), arg("search").strip()
    if room_type and room_type != "all":
        query["roomType"] = room_type
    if status and status != "all":
        query["status"] = status
    if search:
        query["$or"] = [{"roomName": contains(search)}, {"roomType": contains(search)}, {"amenities": contains(search)}]
    rooms = list(db[ROOM_LISTINGS].find(query).sort([("createdAt", -1), ("_id", -1)]))
    populate(rooms, "hotel", HOTELS, HOTEL_FIELDS)
    return reply(count=len(rooms), rooms=rooms)


@bp.get("/stats/summary")
@manager
def room_stats():
    """GET /api/rooms/stats/summary?hotel="""
    query = hotel_filter()
    every = db[ROOM_LISTINGS].count_documents(query)
    published = db[ROOM_LISTINGS].count_documents({**query, "status": "published"})
    return reply(all=every, published=published, drafts=every - published)


@bp.get("/options")
def room_options():
    """GET /api/rooms/options   Allowed room types and amenities for the form."""
    return reply(roomTypes=listing_model.ROOM_TYPES, amenities=listing_model.AMENITIES)


@bp.get("/<room_id>")
@manager
def get_room(room_id):
    """GET /api/rooms/:id"""
    return reply(room=find_listing(room_id))


@bp.post("")
@manager
def create_room():
    """POST /api/rooms  { hotel, roomName, roomType, baseRate, guestCapacity, amenities[], description, imageUrl, status }"""
    data = body()
    if not data.get("hotel"):
        raise ApiError(400, "hotel is required")
    hotel = find_hotel(str(data["hotel"]))
    enforce_ownership(hotel["_id"])
    fields = check("RoomListing", listing_model.FIELDS, {**pick(data), "hotel": hotel["_id"]})
    t = now()
    room = {"_id": ObjectId(), **fields, "createdAt": t, "updatedAt": t}
    db[ROOM_LISTINGS].insert_one(room)
    populate(room, "hotel", HOTELS, HOTEL_FIELDS)
    return reply(201, message="Room published" if room["status"] == "published" else "Room saved as draft", room=room)


@bp.put("/<room_id>")
@manager
def update_room(room_id):
    """PUT /api/rooms/:id"""
    room = find_listing(room_id)
    changes = pick(body())
    if not changes:
        raise ApiError(400, "No valid fields to update")
    return reply(message="Room updated", room=save(room, changes))


@bp.patch("/<room_id>/status")
@manager
def set_room_status(room_id):
    """PATCH /api/rooms/:id/status  { status: published|draft }"""
    status = body().get("status")
    if status not in ("published", "draft"):
        raise ApiError(400, "status must be 'published' or 'draft'")
    room = find_listing(room_id)
    return reply(message=f"Room is now {status}", room=save(room, {"status": status}))


@bp.delete("/<room_id>")
@manager
def delete_room(room_id):
    """DELETE /api/rooms/:id"""
    room = find_listing(room_id)
    db[ROOM_LISTINGS].delete_one({"_id": room["_id"]})
    return reply(message="Room deleted", id=room["_id"])
