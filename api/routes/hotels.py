"""Hotels: list, compare, details, and (for managers and admins) create, update, delete.   /api/hotels

Feature 02: Side-by-Side Hotel Comparison
"""
from bson import ObjectId
from flask import Blueprint

from auth import require_role
from database import BOOKINGS, HOTELS, REVIEWS, ROOM_LISTINGS, ROOMS, UNSET, USERS, db, equals_ignoring_case, now, populate
from errors import ApiError
from helpers import arg, body, find_hotel, reply
from models import hotel as hotel_model
from models.schema import check
from routes.reviews import list_reviews, rating_summary

bp = Blueprint("hotels", __name__)

LIST_FIELDS = ["name", "slug", "district", "starRating", "guestRating", "reviewCount", "verifiedRating", "verifiedReviewCount", "roomTypes",
               "amenities", "distanceFromCenterKm", "location", "landmarks", "images", "approvalStatus"]
MAX_COMPARE = 3


def offers_for(hotels):
    """Rooms on offer: the listings the hotel manager has published, or the room types from the hotel's
    application when nothing is published yet. Prices and comparison use these.
    Returns a function: hotel -> {"source": "listings" | "hotel", "rooms": [...]}."""
    listings = db[ROOM_LISTINGS].find({"hotel": {"$in": [h["_id"] for h in hotels]}, "status": "published"}).sort("baseRate", 1)
    by_hotel = {}
    for l in listings:
        by_hotel.setdefault(str(l["hotel"]), []).append({
            "type": l["roomName"], "category": l["roomType"], "pricePerNight": l["baseRate"], "capacity": l["guestCapacity"],
            "amenities": l.get("amenities", []), "imageUrl": l.get("imageUrl", ""), "description": l.get("description", ""), "_id": l["_id"],
        })

    def offer(hotel):
        listed = by_hotel.get(str(hotel["_id"]))
        return {"source": "listings", "rooms": listed} if listed else {"source": "hotel", "rooms": hotel.get("roomTypes", [])}
    return offer


def min_price(offer):
    prices = [r["pricePerNight"] for r in offer["rooms"]]
    return min(prices) if prices else None


@bp.get("")
def list_hotels():
    """API 2.1  GET /api/hotels?district=&minStars=&maxPrice=&amenity=&sort=price|rating|stars|distance
    Lists approved hotels with filters, used to pick hotels for comparison."""
    query = {}
    status = arg("status")
    if status != "all":
        query["approvalStatus"] = status or "approved"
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
        "price": lambda h: h["startingPrice"],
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
    found = [find_hotel(k) for k in unique]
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

    def best(value, better):
        winner = rows[0]
        for row in rows[1:]:
            if better(value(row), value(winner)):
                winner = row
        return winner["slug"]

    highlights = {
        "lowestPrice": best(lambda r: r["startingPrice"], lambda x, y: x < y),
        "highestGuestRating": best(lambda r: r["guestRating"], lambda x, y: x > y),
        "highestVerifiedRating": best(lambda r: r["verifiedRating"] if r["verifiedReviewCount"] else -1, lambda x, y: x > y),
        "mostStars": best(lambda r: r["starRating"], lambda x, y: x > y),
        "closestToCenter": best(lambda r: r["distanceFromCenterKm"], lambda x, y: x < y),
        "mostAmenities": best(lambda r: r["amenityCount"], lambda x, y: x > y),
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
    hotel = find_hotel(id_or_slug)
    counts = db[ROOMS].aggregate([
        {"$match": {"hotel": hotel["_id"], "status": "available"}},
        {"$group": {"_id": "$type", "available": {"$sum": 1}}},
    ])
    availability = {r["type"]: 0 for r in hotel.get("roomTypes", [])}
    for c in counts:
        availability[c["_id"]] = c["available"]
    offer = offers_for([hotel])(hotel)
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

    hotel = find_hotel(id_or_slug)
    check_in, check_out, nights = check_dates(arg("checkIn"), arg("checkOut"))
    try:
        guests = max(1, int(arg("guests") or 1))
    except ValueError:
        guests = 1
    return reply(hotel={"_id": hotel["_id"], "name": hotel["name"], "slug": hotel["slug"]},
                 bookable=hotel.get("approvalStatus") == "approved", checkIn=arg("checkIn"), checkOut=arg("checkOut"),
                 nights=nights, guests=guests, rooms=availability(hotel, check_in, check_out, nights, guests))


bp.get("/<id_or_slug>/reviews")(list_reviews)
bp.get("/<id_or_slug>/rating-summary")(rating_summary)


@bp.post("")
@require_role("hotel_manager", "admin")
def create_hotel():
    """API 2.4  POST /api/hotels
    Registers a new hotel (starts as "pending" until an admin approves it)."""
    data = body()
    if not data.get("name"):
        raise ApiError(400, "name is required")
    data = {**data, "slug": data.get("slug") or hotel_model.slugify(str(data["name"]))}
    fields = check("Hotel", hotel_model.FIELDS, data)
    if not fields.get("applicationId"):
        fields["applicationId"] = hotel_model.next_application_id()
    t = now()
    hotel = {"_id": ObjectId(), **fields, "createdAt": t, "updatedAt": t}
    db[HOTELS].insert_one(hotel)
    return reply(201, message="Hotel registered", hotel=hotel_model.to_json(hotel))


@bp.put("/<id_or_slug>")
@require_role("admin")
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
def delete_hotel(id_or_slug):
    """API 2.6  DELETE /api/hotels/:idOrSlug
    Removes a hotel and its rooms, unless guests are currently staying there."""
    hotel = find_hotel(id_or_slug)
    in_house = db[BOOKINGS].count_documents({"hotel": hotel["_id"], "status": "checked_in"})
    if in_house > 0:
        raise ApiError(409, f"Cannot delete: {in_house} guest(s) currently checked in")
    rooms = db[ROOMS].delete_many({"hotel": hotel["_id"]})
    db[ROOM_LISTINGS].delete_many({"hotel": hotel["_id"]})
    db[BOOKINGS].update_many({"hotel": hotel["_id"], "status": "confirmed"}, {"$set": {"status": "cancelled", "updatedAt": now()}})
    db[HOTELS].delete_one({"_id": hotel["_id"]})
    return reply(message=f"{hotel['name']} deleted", roomsRemoved=rooms.deleted_count)
