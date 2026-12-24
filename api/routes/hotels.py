"""Hotels: list, compare, details, and (for managers and admins) create, update, delete.   /api/hotels

Feature 02: Side-by-Side Hotel Comparison
"""
from bson import ObjectId
from flask import Blueprint, g, request, send_from_directory
from pathlib import Path
from uuid import uuid4
from io import BytesIO
import re
import warnings
from PIL import Image, ImageOps, UnidentifiedImageError

from auth import require_role
from demo_images import room_type_photo
from database import BOOKINGS, HOTELS, REVIEWS, ROOM_LISTINGS, ROOMS, UNSET, USERS, db, equals_ignoring_case, now, populate
from errors import ApiError
from helpers import arg, body, find_hotel, reply
from models import hotel as hotel_model
from models.schema import check
from routes.reviews import list_reviews, rating_summary
from services.inventory_lock import synchronized_inventory

bp = Blueprint("hotels", __name__)

LIST_FIELDS = ["name", "slug", "district", "starRating", "guestRating", "reviewCount", "verifiedRating", "verifiedReviewCount", "roomTypes",
               "amenities", "distanceFromCenterKm", "location", "landmarks", "images", "approvalStatus"]
MAX_COMPARE = 3


def find_public_hotel(id_or_slug):
    hotel = find_hotel(id_or_slug)

    if hotel.get("approvalStatus") != "approved":
        raise ApiError(404, "Hotel not found")

    return hotel


def offers_for(hotels):
    """Rooms on offer: the listings the hotel manager has published, or the room types from the hotel's
    application when nothing is published yet. Prices and comparison use these.
    Returns a function: hotel -> {"source": "listings" | "hotel", "rooms": [...]}."""
    listings = db[ROOM_LISTINGS].find({"hotel": {"$in": [h["_id"] for h in hotels]}, "status": "published"}).sort("baseRate", 1)
    by_hotel = {}
    for l in listings:
        by_hotel.setdefault(str(l["hotel"]), []).append({
            "type": l["roomName"], "inventoryType": l.get("inventoryType") or l["roomName"], "category": l["roomType"], "pricePerNight": l["baseRate"], "capacity": l["guestCapacity"],
            "amenities": l.get("amenities", []), "imageUrl": l.get("imageUrl", ""), "description": l.get("description", ""), "_id": l["_id"],
        })

    linked = {}

    for listing in db[ROOM_LISTINGS].find({
        "hotel": {"$in": [h["_id"] for h in hotels]}
    }, {"hotel": 1, "inventoryType": 1}):
        if listing.get("inventoryType"):
            linked.setdefault(str(listing["hotel"]), set()).add(
                listing["inventoryType"]
            )

    def offer(hotel):
        key = str(hotel["_id"])
        listed = by_hotel.get(key)

        if listed:
            return {"source": "listings", "rooms": listed}

        fallback = [
            {**r, "imageUrl": r.get("imageUrl") or room_type_photo(r["type"])}
            for r in hotel.get("roomTypes", [])
            if r["type"] not in linked.get(key, set())
        ]

        return {"source": "hotel", "rooms": fallback}
    return offer


def min_price(offer):
    prices = [r["pricePerNight"] for r in offer["rooms"]]
    return min(prices) if prices else None


@bp.get("")
def list_hotels():
    """API 2.1  GET /api/hotels?district=&minStars=&maxPrice=&amenity=&sort=price|rating|stars|distance
    Lists approved hotels with filters, used to pick hotels for comparison."""
    query = {"approvalStatus": "approved"}
    if arg("district"):
        query["district"] = equals_ignoring_case(arg("district"))
    if arg("minStars"):
        query["starRating"] = {"$gte": _number(arg("minStars"))}
    if arg("amenity"):
        query["amenities"] = {"$all": [a.strip() for a in arg("amenity").split(",")]}

    found = list(db[HOTELS].find(query, {f: 1 for f in LIST_FIELDS}))
    offer = offers_for(found)
    hotels = []
    for h in found:
        o = offer(h)
        hotels.append({**hotel_model.to_json(h), "startingPrice": min_price(o), "listedRooms": len(o["rooms"]) if o["source"] == "listings" else 0})
    if arg("maxPrice"):
        limit = _number(arg("maxPrice"))
        hotels = [h for h in hotels if h["startingPrice"] is not None and h["startingPrice"] <= limit]

    sorters = {
        "price": lambda h: h["startingPrice"] if h["startingPrice"] is not None else float("inf"),
        "rating": lambda h: -h.get("guestRating", 0),
        "stars": lambda h: -h.get("starRating", 0),
        "distance": lambda h: h.get("distanceFromCenterKm", 0),
    }
    sort = arg("sort")
    if sort:
        if sort not in sorters:
            raise ApiError(400, "sort must be one of: price, rating, stars, distance")
        hotels.sort(key=sorters[sort])
    return reply(count=len(hotels), hotels=hotels)


def _number(text):
    try:
        return float(text)
    except ValueError:
        return float("nan")


@bp.get("/compare")
def compare_hotels():
    """API 2.2  GET /api/hotels/compare?ids=id1,id2[,id3]   (?hotels=slug1,slug2 also works)
    Side-by-side comparison of 2-3 hotels, with highlighted winners, an amenity matrix and landmark distances."""
    keys = [k.strip() for k in (arg("ids") or arg("hotels")).split(",") if k.strip()]
    unique = list(dict.fromkeys(keys))
    if len(unique) < 2 or len(unique) > MAX_COMPARE:
        raise ApiError(400, f"Provide 2 to {MAX_COMPARE} different hotels, e.g. ?ids=a,b,c")
    found = [find_public_hotel(k) for k in unique]
    # an id and a slug can point to the same hotel, so de-duplicate on the real _id
    hotels, seen = [], set()
    for h in found:
        if h["_id"] not in seen:
            seen.add(h["_id"])
            hotels.append(h)
    if len(hotels) < 2:
        raise ApiError(400, "Provide at least 2 different hotels")

    offer = offers_for(hotels)
    rows = []
    for h in hotels:
        o = offer(h)
        rows.append({
            "_id": h["_id"], "name": h["name"], "slug": h["slug"], "district": h["district"], "starRating": h["starRating"],
            "guestRating": h.get("guestRating", 0), "reviewCount": h.get("reviewCount", 0),
            "verifiedRating": h.get("verifiedRating", 0), "verifiedReviewCount": h.get("verifiedReviewCount", 0),
            "startingPrice": min_price(o), "roomTypes": o["rooms"], "roomsSource": o["source"],  # "listings" = published by the hotel manager
            "distanceFromCenterKm": h.get("distanceFromCenterKm", 0), "checkInTime": h.get("checkInTime"), "checkOutTime": h.get("checkOutTime"),
            "amenityCount": len(h.get("amenities", [])), "location": h.get("location"), "landmarks": h.get("landmarks", []),
            "image": (h.get("images") or [UNSET])[0],
        })

    def best(value, better, eligible=lambda r: True):
        candidates = [r for r in rows if eligible(r)]

        if len(candidates) < 2:
            return None

        winner = candidates[0]

        for row in candidates[1:]:
            if better(value(row), value(winner)):
                winner = row

        winners = [
            r for r in candidates
            if value(r) == value(winner)
        ]

        return winner["slug"] if len(winners) == 1 else None

    highlights = {
        "lowestPrice": best(
            lambda r: r["startingPrice"],
            lambda x, y: x < y,
            lambda r: r["startingPrice"] is not None
        ),
        "highestGuestRating": best(
            lambda r: r["guestRating"],
            lambda x, y: x > y,
            lambda r: r["guestRating"] > 0 and r["reviewCount"] > 0
        ),
        "highestVerifiedRating": best(
            lambda r: r["verifiedRating"],
            lambda x, y: x > y,
            lambda r: r["verifiedReviewCount"] > 0
        ),
        "mostStars": best(
            lambda r: r["starRating"],
            lambda x, y: x > y
        ),
        "closestToCenter": best(
            lambda r: r["distanceFromCenterKm"],
            lambda x, y: x < y
        ),
        "mostAmenities": best(
            lambda r: r["amenityCount"],
            lambda x, y: x > y
        ),
    }

    # amenity -> { hotelSlug: true/false }
    all_amenities = sorted({a for h in hotels for a in h.get("amenities", [])})
    amenity_matrix = {a: {h["slug"]: a in h.get("amenities", []) for h in hotels} for a in all_amenities}
    common = [a for a in all_amenities if all(a in h.get("amenities", []) for h in hotels)]

    # landmark -> { hotelSlug: distanceKm or None }
    all_landmarks = sorted({l["name"] for h in hotels for l in h.get("landmarks", [])})
    landmark_matrix = {
        name: {h["slug"]: next((l["distanceKm"] for l in h.get("landmarks", []) if l["name"] == name), None) for h in hotels}
        for name in all_landmarks
    }
    return reply(compared=len(rows), hotels=rows, highlights=highlights, commonAmenities=common,
                 amenityMatrix=amenity_matrix, landmarkMatrix=landmark_matrix)


@bp.get("/<id_or_slug>")
def get_hotel(id_or_slug):
    """API 2.3  GET /api/hotels/:idOrSlug
    Full details of one hotel, including live room availability per room type."""
    hotel = find_public_hotel(id_or_slug)
    counts = db[ROOMS].aggregate([
        {"$match": {"hotel": hotel["_id"], "status": "available"}},
        {"$group": {"_id": "$type", "available": {"$sum": 1}}},
    ])
    availability = {r["type"]: 0 for r in hotel.get("roomTypes", [])}
    for c in counts:
        availability[c["_id"]] = c["available"]
    offer = offers_for([hotel])(hotel)

    physical_counts = dict(availability)
    availability = {
        r["type"]: physical_counts.get(
            r.get("inventoryType") or r["type"], 0
        )
        for r in offer["rooms"]
    }
    latest = list(db[REVIEWS].find({"hotel": hotel["_id"]}).sort("createdAt", -1).limit(2))
    populate(latest, "user", USERS, ["name"])
    return reply(
        hotel=hotel_model.to_json(hotel), availability=availability, rooms=offer["rooms"], roomsSource=offer["source"],
        startingPrice=min_price(offer),
        latestReviews=[{"_id": r["_id"], "guestName": (r.get("user") or {}).get("name") or "Guest", "rating": r["rating"],
                        "comment": r["comment"], "createdAt": r.get("createdAt")} for r in latest],
    )


@bp.get("/<id_or_slug>/availability")
def get_availability(id_or_slug):
    """GET /api/hotels/:idOrSlug/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&guests=2
    Every bookable room with its price for the stay and whether it is free for those dates."""
    from services.booking import availability, check_dates

    hotel = find_public_hotel(id_or_slug)
    check_in, check_out, nights = check_dates(arg("checkIn"), arg("checkOut"))
    try:
        guests = int(arg("guests") or 1)
        if guests < 1:
            raise ValueError()
    except (TypeError, ValueError, OverflowError):
        raise ApiError(400, "guests must be a positive whole number")
    return reply(hotel={"_id": hotel["_id"], "name": hotel["name"], "slug": hotel["slug"]},
                 bookable=hotel.get("approvalStatus") == "approved", checkIn=arg("checkIn"), checkOut=arg("checkOut"),
                 nights=nights, guests=guests, rooms=availability(hotel, check_in, check_out, nights, guests))


bp.get("/<id_or_slug>/reviews")(list_reviews)
bp.get("/<id_or_slug>/rating-summary")(rating_summary)




HOTEL_IMAGE_DIR = Path(__file__).resolve().parents[1] / ".data" / "hotel-images"
HOTEL_IMAGE_PREFIX = "/api/hotels/images/"
HOTEL_IMAGE_LIMIT = 5 * 1024 * 1024


def check_photo_owner(hotel):
    if g.user.get("role") == "admin":
        return

    assigned = {str(x) for x in g.user.get("managedHotels", [])}

    if str(hotel["_id"]) not in assigned:
        raise ApiError(403, "You do not manage this property")


@bp.post("/images")
@require_role("hotel_manager", "admin")
def upload_hotel_image():
    if request.content_length and request.content_length > HOTEL_IMAGE_LIMIT + 65536:
        raise ApiError(413, "Maximum image size is 5 MB")

    uploaded = request.files.get("image")

    if not uploaded or not uploaded.filename:
        raise ApiError(400, "Please select an image")

    raw = uploaded.stream.read(HOTEL_IMAGE_LIMIT + 1)

    if len(raw) > HOTEL_IMAGE_LIMIT:
        raise ApiError(413, "Maximum image size is 5 MB")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)

            with Image.open(BytesIO(raw)) as original:
                if original.format not in ("JPEG", "PNG", "WEBP"):
                    raise ApiError(400, "Use JPEG, PNG or WebP")

                if original.width * original.height > 25000000:
                    raise ApiError(400, "Image resolution is too large")

                if getattr(original, "is_animated", False):
                    raise ApiError(400, "Animated images are not supported")

                original.load()
                image = ImageOps.exif_transpose(original)
                image.thumbnail((1600, 1600))
                rgba = image.convert("RGBA")
                clean = Image.new("RGB", rgba.size, "white")
                clean.paste(rgba, mask=rgba.getchannel("A"))

    except (UnidentifiedImageError, OSError, ValueError,
            Image.DecompressionBombError,
            Image.DecompressionBombWarning):
        raise ApiError(400, "Invalid image")

    HOTEL_IMAGE_DIR.mkdir(parents=True, exist_ok=True)

    filename = f"{g.user['_id']}-{uuid4().hex}.jpg"
    destination = HOTEL_IMAGE_DIR / filename

    try:
        clean.save(destination, format="JPEG", quality=88, optimize=True)
    except Exception:
        destination.unlink(missing_ok=True)
        raise

    return reply(201, imageUrl=HOTEL_IMAGE_PREFIX + filename,
                 message="Hotel photo uploaded successfully")


@bp.get("/images/<filename>")
def serve_hotel_image(filename):
    if not re.fullmatch(r"[0-9a-f]{24}-[0-9a-f]{32}[.]jpg", filename):
        raise ApiError(404, "Image not found")

    return send_from_directory(
        HOTEL_IMAGE_DIR, filename,
        mimetype="image/jpeg", max_age=86400
    )


def validate_hotel_photos(images, existing=None):
    if not isinstance(images, list) or len(images) > 10:
        raise ApiError(400, "Maximum 10 hotel photos allowed")

    existing = existing or []
    result = []

    for value in images:
        if not isinstance(value, str):
            raise ApiError(400, "Invalid photo reference")

        if value not in existing:
            prefix = HOTEL_IMAGE_PREFIX + str(g.user["_id"]) + "-"

            if not value.startswith(prefix):
                raise ApiError(403, "Use your own uploaded photos")

            filename = value[len(HOTEL_IMAGE_PREFIX):]

            if not re.fullmatch(r"[0-9a-f]{24}-[0-9a-f]{32}[.]jpg", filename):
                raise ApiError(400, "Invalid photo reference")

            if not (HOTEL_IMAGE_DIR / filename).is_file():
                raise ApiError(400, "Uploaded photo not found")

        if value not in result:
            result.append(value)

    return result


@bp.get("/<id_or_slug>/photos")
@require_role("hotel_manager", "admin")
def get_hotel_photos(id_or_slug):
    hotel = find_hotel(id_or_slug)
    check_photo_owner(hotel)

    return reply(images=hotel.get("images", []))


@bp.put("/<id_or_slug>/photos")
@require_role("hotel_manager", "admin")
@synchronized_inventory
def update_hotel_photos(id_or_slug):
    hotel = find_hotel(id_or_slug)
    check_photo_owner(hotel)

    images = validate_hotel_photos(
        body().get("images"),
        hotel.get("images", [])
    )

    db[HOTELS].update_one(
        {"_id": hotel["_id"]},
        {"$set": {"images": images, "updatedAt": now()}}
    )

    return reply(images=images,
                 message="Hotel photos saved successfully")


@bp.post("")
@require_role("hotel_manager", "admin")
@synchronized_inventory
def create_hotel():
    """API 2.4  POST /api/hotels
    Registers a new hotel (starts as "pending" until an admin approves it)."""
    data = body()
    if not data.get("name"):
        raise ApiError(400, "name is required")

    allowed = (
        "name", "district", "address", "starRating",
        "roomTypes", "amenities", "location",
        "images", "owner", "tradeLicense"
    )

    data = {k: data[k] for k in allowed if k in data}

    license_info = data.get("tradeLicense") or {}

    if not isinstance(license_info, dict):
        raise ApiError(400, "Invalid trade license information")

    number = license_info.get("number")

    if not isinstance(number, str) or not number.strip():
        raise ApiError(400, "Trade license number is required")

    if not license_info.get("validUntil"):
        raise ApiError(400, "Trade license expiry date is required")

    data["tradeLicense"] = {
        "number": number.strip(),
        "validUntil": license_info["validUntil"]
    }

    data["images"] = validate_hotel_photos(data.get("images", []))

    data["slug"] = hotel_model.slugify(str(data["name"]))
    data["approvalStatus"] = "pending"

    fields = check("Hotel", hotel_model.FIELDS, data)
    fields["applicationId"] = hotel_model.next_application_id()
    t = now()
    hotel = {"_id": ObjectId(), **fields, "createdAt": t, "updatedAt": t}
    hotel["submittedBy"] = g.user["_id"]

    db[HOTELS].insert_one(hotel)

    if g.user.get("role") == "hotel_manager":
        try:
            result = db[USERS].update_one(
                {"_id": g.user["_id"]},
                {"$addToSet": {"managedHotels": hotel["_id"]}}
            )

            if result.matched_count != 1:
                raise RuntimeError("Manager account not found")

        except Exception:
            db[HOTELS].delete_one({"_id": hotel["_id"]})
            raise

    return reply(
        201,
        message="Application submitted for administrative review",
        hotel=hotel_model.to_json(hotel)
    )




@bp.get("/my-applications")
@require_role("hotel_manager", "admin")
def my_applications():
    query = {"submittedBy": g.user["_id"]}

    hotels = list(
        db[HOTELS].find(query).sort("createdAt", -1)
    )

    return reply(
        hotels=[hotel_model.to_json(h) for h in hotels]
    )

@bp.put("/<id_or_slug>")
@require_role("admin")
@synchronized_inventory
def update_hotel(id_or_slug):
    """API 2.5  PUT /api/hotels/:idOrSlug
    Updates hotel details such as prices, amenities or approval status."""
    hotel = find_hotel(id_or_slug)
    changes = {k: v for k, v in body().items() if k not in ("_id", "createdAt", "updatedAt")}  # protect system fields
    fields = check("Hotel", hotel_model.FIELDS, {**hotel, **changes})
    fields["updatedAt"] = now()
    db[HOTELS].update_one({"_id": hotel["_id"]}, {"$set": fields})
    return reply(message="Hotel updated", hotel=hotel_model.to_json({**hotel, **fields}))


@bp.delete("/<id_or_slug>")
@require_role("admin")
@synchronized_inventory
def delete_hotel(id_or_slug):
    """API 2.6  DELETE /api/hotels/:idOrSlug
    Removes a hotel and its rooms, unless guests are currently staying there."""
    hotel = find_hotel(id_or_slug)
    active = db[BOOKINGS].count_documents({
        "hotel": hotel["_id"],
        "status": {"$in": ["confirmed", "checked_in"]}
    })

    if active:
        raise ApiError(409, "Cannot delete a hotel with active reservations")

    if db["roomblocks"].find_one({"hotel": hotel["_id"]}):
        raise ApiError(409, "Cannot delete a hotel with maintenance records")

    if db[BOOKINGS].find_one({"hotel": hotel["_id"]}):
        raise ApiError(409, "Cannot delete a hotel with reservation history")
    rooms = db[ROOMS].delete_many({"hotel": hotel["_id"]})
    db[ROOM_LISTINGS].delete_many({"hotel": hotel["_id"]})
    db[HOTELS].delete_one({"_id": hotel["_id"]})
    return reply(message=f"{hotel['name']} deleted", roomsRemoved=rooms.deleted_count)
