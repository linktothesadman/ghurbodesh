"""Wishlist & Destination Planner: heritage sites (everyone) and the traveller's saved places.

    /api/sites       GET list, GET one
    /api/wishlist    GET, POST, DELETE (signed in)
"""
from bson import ObjectId
from flask import Blueprint, g

from database import HERITAGE_SITES, HOTELS, ROOM_LISTINGS, WISHLISTS, contains, db, equals_ignoring_case, is_object_id, now, oid
from errors import ApiError
from helpers import arg, body, reply
from models.hotel import starting_price

sites_bp = Blueprint("sites", __name__)
bp = Blueprint("wishlist", __name__)

TYPES = ("hotel", "site")


def by_id_or_slug(key):
    return {"_id": oid(key)} if is_object_id(key) else {"slug": str(key).lower()}


def find_item(item_type, key):
    """Only approved hotels are public, so only they can be saved or shown."""
    if item_type not in TYPES:
        raise ApiError(400, "itemType must be 'hotel' or 'site'")
    if not key:
        raise ApiError(400, "itemId is required")
    if item_type == "hotel":
        item = db[HOTELS].find_one({**by_id_or_slug(key), "approvalStatus": "approved"})
    else:
        item = db[HERITAGE_SITES].find_one(by_id_or_slug(key))
    if not item:
        raise ApiError(404, "Hotel not found" if item_type == "hotel" else "Heritage site not found")
    return item


def starting_prices(hotels):
    """Lowest price per hotel: published room listings, else the room types from the application."""
    listed = db[ROOM_LISTINGS].aggregate([
        {"$match": {"hotel": {"$in": [h["_id"] for h in hotels]}, "status": "published"}},
        {"$group": {"_id": "$hotel", "min": {"$min": "$baseRate"}}},
    ])
    from_listings = {str(l["_id"]): l["min"] for l in listed}
    return lambda h: from_listings.get(str(h["_id"]), starting_price(h))


def site_card(s):
    return {"itemType": "site", "itemId": str(s["_id"]), "slug": s["slug"], "name": s["name"], "district": s["district"],
            "category": s.get("category"), "description": s.get("description"), "image": s.get("imageUrl") or None}


def hotel_card(h, price):
    return {"itemType": "hotel", "itemId": str(h["_id"]), "slug": h["slug"], "name": h["name"], "district": h["district"],
            "starRating": h["starRating"], "guestRating": h.get("guestRating", 0), "startingPrice": price(h), "image": (h.get("images") or [None])[0]}


def present(wishlist):
    """The wishlist with full details, newest first, and grouped by district for the planner."""
    entries = (wishlist or {}).get("items", [])
    ids = lambda kind: [e["item"] for e in entries if e["itemType"] == kind]
    hotels = list(db[HOTELS].find({"_id": {"$in": ids("hotel")}, "approvalStatus": "approved"}))
    sites = list(db[HERITAGE_SITES].find({"_id": {"$in": ids("site")}}))
    price = starting_prices(hotels)
    cards = {f"hotel:{h['_id']}": hotel_card(h, price) for h in hotels}
    cards.update({f"site:{s['_id']}": site_card(s) for s in sites})

    items = [{**cards[f"{e['itemType']}:{e['item']}"], "savedAt": e.get("savedAt")}
             for e in entries if f"{e['itemType']}:{e['item']}" in cards]  # a hotel that is no longer approved drops out
    items.sort(key=lambda i: i["savedAt"], reverse=True)

    districts = {}
    for i in items:
        d = districts.setdefault(i["district"], {"district": i["district"], "hotels": 0, "sites": 0, "items": []})
        d["hotels" if i["itemType"] == "hotel" else "sites"] += 1
        d["items"].append(i)
    plan = sorted(districts.values(), key=lambda d: (-len(d["items"]), d["district"]))
    return {"count": len(items), "districtCount": len(plan), "items": items, "plan": plan}


@sites_bp.get("")
def list_sites():
    """API 6.1  GET /api/sites?q=&district=   Heritage sites for the explore page."""
    query = {}
    q = arg("q").strip()
    if q:
        query["$or"] = [{"name": contains(q)}, {"district": contains(q)}]
    if arg("district"):
        query["district"] = equals_ignoring_case(arg("district"))
    sites = list(db[HERITAGE_SITES].find(query).sort("name", 1))
    return reply(count=len(sites), sites=sites)


@sites_bp.get("/<id_or_slug>")
def get_site(id_or_slug):
    """API 6.2  GET /api/sites/:idOrSlug"""
    return reply(site=find_item("site", id_or_slug))


@bp.get("")
def get_wishlist():
    """API 6.3  GET /api/wishlist"""
    return reply(wishlist=present(db[WISHLISTS].find_one({"user": g.user["_id"]})))


@bp.post("")
def add_to_wishlist():
    """API 6.4  POST /api/wishlist   { itemType: "hotel" | "site", itemId: id or slug }
    Saving the same place twice keeps one entry."""
    data = body()
    item_type, item_id = data.get("itemType"), data.get("itemId")
    item = find_item(item_type, item_id)
    user_id, t = g.user["_id"], now()
    db[WISHLISTS].update_one({"user": user_id}, {"$setOnInsert": {"_id": ObjectId(), "user": user_id, "items": [], "createdAt": t}}, upsert=True)
    added = db[WISHLISTS].update_one(
        {"user": user_id, "items": {"$not": {"$elemMatch": {"itemType": item_type, "item": item["_id"]}}}},
        {"$push": {"items": {"itemType": item_type, "item": item["_id"], "savedAt": t}}, "$set": {"updatedAt": t}},
    )
    wishlist = present(db[WISHLISTS].find_one({"user": user_id}))
    if added.modified_count:
        return reply(201, message=f"{item['name']} saved to your wishlist", wishlist=wishlist)
    return reply(message=f"{item['name']} is already in your wishlist", wishlist=wishlist)


@bp.delete("/<item_type>/<item_id>")
def remove_from_wishlist(item_type, item_id):
    """API 6.5  DELETE /api/wishlist/:itemType/:itemId"""
    if item_type not in TYPES:
        raise ApiError(400, "itemType must be 'hotel' or 'site'")
    collection = HOTELS if item_type == "hotel" else HERITAGE_SITES
    item = db[collection].find_one(by_id_or_slug(item_id))
    if item:
        db[WISHLISTS].update_one({"user": g.user["_id"]}, {"$pull": {"items": {"itemType": item_type, "item": item["_id"]}}})
    return reply(message="Removed from your wishlist", wishlist=present(db[WISHLISTS].find_one({"user": g.user["_id"]})))
