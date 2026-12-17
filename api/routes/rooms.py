"""Property & Room Listings for hotel managers. Guests only see published listings.   /api/rooms"""
from bson import ObjectId
from pymongo.errors import DuplicateKeyError
from pathlib import Path
from io import BytesIO
from uuid import uuid4
from urllib.parse import urlsplit, unquote
import re
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError
from flask import Blueprint, g, request, send_from_directory

from auth import require_role
from database import HOTELS, ROOM_LISTINGS, contains, db, is_object_id, now, oid, populate
from errors import ApiError
from helpers import arg, body, find_hotel, reply
from models import room_listing as listing_model
from models.schema import check
from services.inventory_lock import synchronized_inventory

bp = Blueprint("rooms", __name__)
manager = require_role("hotel_manager", "admin")

FIELDS = ["inventoryType", "roomName", "roomType", "baseRate", "guestCapacity", "amenities", "description", "imageUrl", "status"]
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



def validate_inventory(fields, existing=None):
    hotel_id = fields["hotel"]
    inventory_type = fields.get("inventoryType", "")

    previous = (existing or {}).get("inventoryType", "")

    if previous and previous != inventory_type:
        raise ApiError(
            409, "An established inventory link cannot be changed"
        )

    duplicate_name = {
        "hotel": hotel_id,
        "roomName": {
            "$regex": "^" + re.escape(fields["roomName"]) + "$",
            "$options": "i"
        }
    }

    if existing:
        duplicate_name["_id"] = {"$ne": existing["_id"]}

    if db[ROOM_LISTINGS].find_one(duplicate_name):
        raise ApiError(409, "A listing with this name already exists")

    if not inventory_type:
        if fields["status"] == "published":
            raise ApiError(
                400, "Link physical inventory before publishing"
            )
        return

    if not db["rooms"].find_one({
        "hotel": hotel_id,
        "type": inventory_type
    }):
        raise ApiError(
            400, "Physical inventory does not exist for this property"
        )

    query = {
        "hotel": hotel_id,
        "inventoryType": inventory_type
    }

    if existing:
        query["_id"] = {"$ne": existing["_id"]}

    if db[ROOM_LISTINGS].find_one(query):
        raise ApiError(
            409, "This inventory is already linked to another listing"
        )





def protect_active_listing(room):
    inventory_type = room.get("inventoryType")

    if not inventory_type:
        return

    hotel = room["hotel"]
    hotel_id = hotel["_id"] if isinstance(hotel, dict) else hotel

    active = db["bookings"].find_one({
        "hotel": hotel_id,
        "status": {"$in": ["confirmed", "checked_in"]},
        "$or": [
            {"inventoryType": inventory_type},
            {
                "inventoryType": {"$exists": False},
                "roomType": inventory_type
            }
        ]
    })

    if active:
        raise ApiError(
            409,
            "Listing has active reservations"
        )


def save(room, changes):
    """Checks the whole listing with the changes, then saves them."""
    hotel = room["hotel"]
    fields = check("RoomListing", listing_model.FIELDS, {**room, "hotel": hotel["_id"] if isinstance(hotel, dict) else hotel, **changes})
    if "imageUrl" in changes:
        fields["imageUrl"] = validate_image_reference(
            changes["imageUrl"], fields["hotel"]
        )
    if room.get("status") == "published" and fields["status"] == "draft":
        protect_active_listing(room)

    validate_inventory(fields, room)
    fields.pop("hotel")
    fields["updatedAt"] = now()
    try:
        db[ROOM_LISTINGS].update_one(
            {"_id": room["_id"]}, {"$set": fields}
        )
    except DuplicateKeyError:
        raise ApiError(409, "Inventory is already linked to another listing")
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
@synchronized_inventory
def create_room():
    """POST /api/rooms  { hotel, roomName, roomType, baseRate, guestCapacity, amenities[], description, imageUrl, status }"""
    data = body()
    if not data.get("hotel"):
        raise ApiError(400, "hotel is required")
    hotel = find_hotel(str(data["hotel"]))
    enforce_ownership(hotel["_id"])
    fields = check("RoomListing", listing_model.FIELDS, {**pick(data), "hotel": hotel["_id"]})
    fields["imageUrl"] = validate_image_reference(
        data.get("imageUrl", ""), hotel["_id"]
    )
    validate_inventory(fields)
    t = now()
    room = {"_id": ObjectId(), **fields, "createdAt": t, "updatedAt": t}
    try:
        db[ROOM_LISTINGS].insert_one(room)
    except DuplicateKeyError:
        raise ApiError(409, "Inventory is already linked to another listing")
    populate(room, "hotel", HOTELS, HOTEL_FIELDS)
    return reply(201, message="Room published" if room["status"] == "published" else "Room saved as draft", room=room)


@bp.put("/<room_id>")
@manager
@synchronized_inventory
def update_room(room_id):
    """PUT /api/rooms/:id"""
    room = find_listing(room_id)
    changes = pick(body())
    if not changes:
        raise ApiError(400, "No valid fields to update")
    return reply(message="Room updated", room=save(room, changes))


@bp.patch("/<room_id>/status")
@manager
@synchronized_inventory
def set_room_status(room_id):
    """PATCH /api/rooms/:id/status  { status: published|draft }"""
    status = body().get("status")
    if status not in ("published", "draft"):
        raise ApiError(400, "status must be 'published' or 'draft'")
    room = find_listing(room_id)
    return reply(message=f"Room is now {status}", room=save(room, {"status": status}))


@bp.delete("/<room_id>")
@manager
@synchronized_inventory
def delete_room(room_id):
    """DELETE /api/rooms/:id"""
    room = find_listing(room_id)
    protect_active_listing(room)
    db[ROOM_LISTINGS].delete_one({"_id": room["_id"]})
    return reply(message="Room deleted", id=room["_id"])


# Persistent room photograph storage
ROOM_IMAGE_DIR = (
    Path(__file__).resolve().parents[1]
    / ".data"
    / "room-images"
)

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000


@bp.post("/images")
@manager
def upload_room_image():
    if request.content_length and request.content_length > MAX_IMAGE_BYTES + 65536:
        raise ApiError(413, "Image must be smaller than 5 MB")

    hotel_key = request.form.get("hotel", "").strip()

    if not hotel_key:
        raise ApiError(400, "Property is required")

    hotel = find_hotel(hotel_key)
    enforce_ownership(hotel["_id"])

    uploaded = request.files.get("image")

    if uploaded is None or not uploaded.filename:
        raise ApiError(400, "Please select an image")

    raw = uploaded.stream.read(MAX_IMAGE_BYTES + 1)

    if len(raw) > MAX_IMAGE_BYTES:
        raise ApiError(413, "Image must be smaller than 5 MB")

    if not raw:
        raise ApiError(400, "The image is empty")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)

            with Image.open(BytesIO(raw)) as original:
                if original.format not in ("JPEG", "PNG", "WEBP"):
                    raise ApiError(400, "Use a JPEG, PNG or WebP image")

                if original.width * original.height > MAX_IMAGE_PIXELS:
                    raise ApiError(400, "Image resolution is too large")

                if getattr(original, "is_animated", False):
                    raise ApiError(400, "Animated images are not supported")

                original.load()

                image = ImageOps.exif_transpose(original)
                image.thumbnail((1600, 1600))

                rgba = image.convert("RGBA")
                clean = Image.new("RGB", rgba.size, "white")
                clean.paste(rgba, mask=rgba.getchannel("A"))

    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ):
        raise ApiError(400, "Invalid or unsupported image")

    ROOM_IMAGE_DIR.mkdir(parents=True, exist_ok=True)

    filename = f"{hotel['_id']}-{uuid4().hex}.jpg"
    destination = ROOM_IMAGE_DIR / filename

    try:
        clean.save(destination, format="JPEG", quality=88, optimize=True)
    except Exception:
        destination.unlink(missing_ok=True)
        raise

    return reply(
        201,
        message="Image uploaded successfully",
        imageUrl=f"/api/rooms/images/{filename}",
        width=clean.width,
        height=clean.height,
    )


@bp.get("/images/<filename>")
def serve_room_image(filename):
    if not re.fullmatch(r"[0-9a-f]{24}-[0-9a-f]{32}[.]jpg", filename):
        raise ApiError(404, "Image not found")

    return send_from_directory(
        ROOM_IMAGE_DIR,
        filename,
        mimetype="image/jpeg",
        max_age=86400,
    )


def validate_image_reference(value, hotel_id):
    if not isinstance(value, str):
        raise ApiError(400, "Image reference must be text")

    value = value.strip()

    if not value:
        return ""

    if len(value) > 2048:
        raise ApiError(400, "Image reference is too long")

    if any(ord(c) < 32 or ord(c) == 127 for c in value):
        raise ApiError(400, "Invalid image reference")

    if "\\" in value:
        raise ApiError(400, "Invalid image reference")

    prefix = "/api/rooms/images/"

    if value.startswith(prefix):
        filename = value[len(prefix):]

        if not re.fullmatch(
            r"[0-9a-f]{24}-[0-9a-f]{32}[.]jpg",
            filename
        ):
            raise ApiError(400, "Invalid uploaded image reference")

        if not filename.startswith(str(hotel_id) + "-"):
            raise ApiError(403, "Image belongs to another property")

        if not (ROOM_IMAGE_DIR / filename).is_file():
            raise ApiError(400, "Uploaded image does not exist")

        return value

    try:
        parsed = urlsplit(value)
        decoded_path = parsed.path

        for _ in range(5):
            decoded = unquote(decoded_path)
            if decoded == decoded_path:
                break
            decoded_path = decoded

        normalized = decoded_path.replace("\\", "/").lower()

        if "/api/rooms/images" in normalized:
            raise ApiError(
                400,
                "Use the original local uploaded image reference"
            )

        if (
            parsed.scheme in ("http", "https")
            and parsed.hostname
            and not parsed.username
            and not parsed.password
        ):
            return value

    except ValueError:
        pass

    raise ApiError(400, "Invalid image reference")


@bp.get("/inventory")
@manager
def listing_inventory():
    hotel_key = arg("hotel")

    if not hotel_key:
        raise ApiError(400, "Property is required")

    hotel = find_hotel(hotel_key)
    enforce_ownership(hotel["_id"])

    groups = list(db["rooms"].aggregate([
        {"$match": {"hotel": hotel["_id"]}},
        {"$group": {
            "_id": "$type",
            "total": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]))

    linked = {
        item["inventoryType"]: item
        for item in db[ROOM_LISTINGS].find({
            "hotel": hotel["_id"],
            "inventoryType": {"$gt": ""}
        })
    }

    inventory = []

    for group in groups:
        name = group["_id"]
        listing = linked.get(name)

        inventory.append({
            "type": name,
            "total": group["total"],
            "listingId": str(listing["_id"]) if listing else None,
            "listingName": listing["roomName"] if listing else None
        })

    return reply(inventory=inventory)

# ---- Physical room management ----

def physical_room(room_id):
    if not is_object_id(room_id):
        raise ApiError(400, "Invalid physical room ID")

    room = db["rooms"].find_one({"_id": oid(room_id)})

    if not room:
        raise ApiError(404, "Physical room not found")

    enforce_ownership(room["hotel"])
    return room


def physical_room_fields(data):
    number = data.get("roomNumber")
    floor = data.get("floor")

    if not isinstance(number, str):
        raise ApiError(400, "Room number must be text")

    number = number.strip().upper()

    if not re.fullmatch(r"[A-Z0-9][A-Z0-9-]{0,19}", number):
        raise ApiError(400, "Invalid room number")

    if isinstance(floor, bool):
        raise ApiError(400, "Invalid floor number")

    if not isinstance(floor, (int, str)):
        raise ApiError(400, "Floor must be a whole number")

    try:
        floor = int(floor)
    except (TypeError, ValueError, OverflowError):
        raise ApiError(400, "Invalid floor number")

    if not -5 <= floor <= 100:
        raise ApiError(400, "Floor must be between -5 and 100")

    return {"roomNumber": number, "floor": floor}


def protect_physical_room(room):
    if room["status"] != "available":
        raise ApiError(409, "Only available rooms can be modified")

    if db["bookings"].find_one({"room": room["_id"]}):
        raise ApiError(409, "Room has reservation history")

    if db["roomblocks"].find_one({"room": room["_id"]}):
        raise ApiError(409, "Room has maintenance records")


@bp.get("/physical")
@manager
def list_physical_rooms():
    hotel_key = arg("hotel")

    if not hotel_key:
        raise ApiError(400, "Property is required")

    hotel = find_hotel(hotel_key)
    enforce_ownership(hotel["_id"])

    rooms = list(db["rooms"].find({
        "hotel": hotel["_id"]
    }).sort([("type", 1), ("roomNumber", 1)]))

    return reply(count=len(rooms), rooms=rooms)


@bp.post("/physical")
@manager
@synchronized_inventory
def create_physical_room():
    data = body()

    if not data.get("hotel"):
        raise ApiError(400, "Property is required")

    hotel = find_hotel(str(data["hotel"]))
    enforce_ownership(hotel["_id"])

    fields = physical_room_fields(data)

    inventory_type = data.get("type")

    if not isinstance(inventory_type, str):
        raise ApiError(400, "Inventory category is required")

    inventory_type = inventory_type.strip()

    if not re.fullmatch(
        r"[A-Za-z0-9][A-Za-z0-9 &()/-]{0,79}",
        inventory_type
    ):
        raise ApiError(400, "Invalid inventory category")

    existing = db["rooms"].find_one({
        "hotel": hotel["_id"],
        "type": {
            "$regex": "^" + re.escape(inventory_type) + "$",
            "$options": "i"
        }
    })

    if existing:
        inventory_type = existing["type"]

    duplicate = db["rooms"].find_one({
        "hotel": hotel["_id"],
        "roomNumber": {
            "$regex": "^" + re.escape(fields["roomNumber"]) + "$",
            "$options": "i"
        }
    })

    if duplicate:
        raise ApiError(409, "Room number already exists")

    t = now()

    room = {
        "_id": ObjectId(),
        "hotel": hotel["_id"],
        **fields,
        "type": inventory_type,
        "status": "available",
        "createdAt": t,
        "updatedAt": t
    }

    try:
        db["rooms"].insert_one(room)
    except DuplicateKeyError:
        raise ApiError(409, "Room number already exists")

    return reply(
        201,
        message="Physical room added",
        room=room
    )


@bp.put("/physical/<room_id>")
@manager
@synchronized_inventory
def update_physical_room(room_id):
    room = physical_room(room_id)
    data = body()

    if not data or set(data) - {"roomNumber", "floor"}:
        raise ApiError(
            400,
            "Only room number and floor can be edited"
        )

    protect_physical_room(room)

    fields = physical_room_fields({
        **room,
        **data
    })

    duplicate = db["rooms"].find_one({
        "_id": {"$ne": room["_id"]},
        "hotel": room["hotel"],
        "roomNumber": {
            "$regex": "^" + re.escape(fields["roomNumber"]) + "$",
            "$options": "i"
        }
    })

    if duplicate:
        raise ApiError(409, "Room number already exists")

    fields["updatedAt"] = now()

    try:
        result = db["rooms"].update_one(
            {
                "_id": room["_id"],
                "status": "available",
                "updatedAt": room.get("updatedAt")
            },
            {"$set": fields}
        )
    except DuplicateKeyError:
        raise ApiError(409, "Room number already exists")

    if not result.matched_count:
        raise ApiError(409, "Room changed; refresh and retry")

    room.update(fields)

    return reply(
        message="Physical room updated",
        room=room
    )


@bp.delete("/physical/<room_id>")
@manager
@synchronized_inventory
def delete_physical_room(room_id):
    room = physical_room(room_id)

    protect_physical_room(room)

    hotel_id = room["hotel"]
    inventory_type = room["type"]

    active = db["bookings"].find_one({
        "hotel": hotel_id,
        "status": {"$in": ["confirmed", "checked_in"]},
        "$or": [
            {"inventoryType": inventory_type},
            {"roomType": inventory_type}
        ]
    })

    if active:
        raise ApiError(
            409,
            "Inventory has active reservations"
        )

    remaining = db["rooms"].count_documents({
        "hotel": hotel_id,
        "type": inventory_type
    })

    linked = db[ROOM_LISTINGS].find_one({
        "hotel": hotel_id,
        "inventoryType": inventory_type
    })

    configured = db[HOTELS].find_one({
        "_id": hotel_id,
        "roomTypes.type": inventory_type
    })

    if remaining <= 1 and (linked or configured):
        raise ApiError(
            409,
            "Cannot delete the last room of a linked or configured inventory"
        )

    result = db["rooms"].delete_one({
        "_id": room["_id"],
        "status": "available",
        "updatedAt": room.get("updatedAt")
    })

    if not result.deleted_count:
        raise ApiError(409, "Room changed; refresh and retry")

    return reply(message="Physical room deleted")
