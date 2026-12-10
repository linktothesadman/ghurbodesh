"""
CSE471 - Lab Assignment: API Postman Collection
Project : GhurboDesh (National Tourism Reconstruction & Smart Hospitality Network)
Backend : Python + Flask + MongoDB (PyMongo)

Feature 1: Property & Room Listing CRUD   -> /api/rooms
Feature 2: Local Souvenir Storefront      -> /api/souvenirs  and  /api/cart

PORT must be the last four digits of your student id (set in .env).
Run:  pip install -r requirements.txt   then   python app.py
"""
import os
import re
import sys
from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from pymongo import MongoClient
from pymongo.errors import ServerSelectionTimeoutError

load_dotenv()

PORT = int(os.getenv("PORT", 1358))  # <-- last 4 digits of YOUR student id
MONGO_URI = os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017")
DB_NAME = os.getenv("DB_NAME", "ghurbodesh")

app = Flask(__name__)
CORS(app)

client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
db = client[DB_NAME]
rooms_col = db["rooms"]
souvenirs_col = db["souvenirs"]
carts_col = db["carts"]


# ------------------------------------------------------------------ #
# Helpers                                                              #
# ------------------------------------------------------------------ #
def now():
    return datetime.now(timezone.utc)


def to_oid(value):
    """Convert a string to ObjectId, or return None if invalid."""
    try:
        return ObjectId(str(value))
    except (InvalidId, TypeError):
        return None


def serialize(doc):
    """Make a Mongo document JSON-friendly (ObjectId / datetime -> str)."""
    if doc is None:
        return None
    out = {}
    for k, v in doc.items():
        if isinstance(v, ObjectId):
            out[k] = str(v)
        elif isinstance(v, datetime):
            out[k] = v.isoformat()
        else:
            out[k] = v
    return out


def error(message, status=400, **extra):
    return jsonify({"error": message, **extra}), status


def validate(data, rules, partial=False):
    """Validate a JSON body against `rules`. Returns (clean_dict, errors_list)."""
    if not isinstance(data, dict):
        return None, ["A JSON body is required"]
    clean, errors = {}, []
    for field, rule in rules.items():
        if field not in data:
            if rule.get("required") and not partial:
                errors.append(f"{field} is required")
            continue
        v, t = data[field], rule["type"]
        if t == "str":
            if not isinstance(v, str) or (rule.get("required") and not v.strip()):
                errors.append(f"{field} must be a non-empty string" if rule.get("required") else f"{field} must be a string")
                continue
            v = v.strip()
            if "enum" in rule and v not in rule["enum"]:
                errors.append(f"{field} must be one of {rule['enum']}")
                continue
        elif t in ("number", "int"):
            ok = isinstance(v, (int, float)) and not isinstance(v, bool)
            if t == "int" and ok and not float(v).is_integer():
                ok = False
            if not ok:
                errors.append(f"{field} must be a {'whole ' if t == 'int' else ''}number")
                continue
            v = int(v) if t == "int" else v
            if "min" in rule and v < rule["min"]:
                errors.append(f"{field} must be at least {rule['min']}")
                continue
            if "max" in rule and v > rule["max"]:
                errors.append(f"{field} must be at most {rule['max']}")
                continue
        elif t == "list":
            if not isinstance(v, list) or not all(isinstance(i, str) for i in v):
                errors.append(f"{field} must be a list of strings")
                continue
            bad = [i for i in v if i not in rule.get("enum", v)]
            if bad:
                errors.append(f"{field} has invalid values {bad}; allowed: {rule['enum']}")
                continue
        elif t == "bool":
            if not isinstance(v, bool):
                errors.append(f"{field} must be true or false")
                continue
        clean[field] = v
    return clean, errors


# ================================================================== #
# FEATURE 1 : PROPERTY & ROOM LISTING                                 #
# ================================================================== #
ROOM_TYPES = ["Suite", "Double", "Family", "Single", "Twin"]
AMENITIES = ["Wi-Fi", "Air conditioning", "Breakfast", "Parking", "Balcony", "Kitchenette"]
ROOM_RULES = {
    "hotelId": {"type": "str"},
    "roomName": {"type": "str", "required": True},
    "roomType": {"type": "str", "required": True, "enum": ROOM_TYPES},
    "baseRate": {"type": "number", "required": True, "min": 1},
    "guestCapacity": {"type": "int", "required": True, "min": 1, "max": 10},
    "amenities": {"type": "list", "enum": AMENITIES},
    "description": {"type": "str"},
    "imageUrl": {"type": "str"},
    "status": {"type": "str", "enum": ["published", "draft"]},
}


# 1. CREATE a room ("Publish room" -> status=published, "Save draft" -> status=draft)
@app.route("/api/rooms", methods=["POST"])
def create_room():
    clean, errors = validate(request.get_json(silent=True), ROOM_RULES)
    if errors:
        return error("Validation failed", 400, details=errors)
    room = {
        "hotelId": "hotel-001", "amenities": [], "description": "", "imageUrl": "", "status": "draft",
        **clean, "createdAt": now(), "updatedAt": now(),
    }
    room["_id"] = rooms_col.insert_one(room).inserted_id
    return jsonify({"message": "Room created successfully", "room": serialize(room)}), 201


# 2. READ all rooms with search / type / status filters
#    GET /api/rooms?search=deluxe&type=Suite&status=published
@app.route("/api/rooms", methods=["GET"])
def list_rooms():
    search = request.args.get("search")
    room_type = request.args.get("type")
    status = request.args.get("status")
    hotel_id = request.args.get("hotelId")

    query = {}
    if hotel_id:
        query["hotelId"] = hotel_id
    if room_type and room_type != "all":
        query["roomType"] = room_type
    if status and status != "all":
        query["status"] = status
    if search:
        rx = {"$regex": re.escape(search), "$options": "i"}
        query["$or"] = [{"roomName": rx}, {"roomType": rx}, {"amenities": rx}]

    rooms = [serialize(r) for r in rooms_col.find(query).sort("createdAt", -1)]
    return jsonify({"count": len(rooms), "rooms": rooms})


# 3. READ tab counts: All rooms / Published / Drafts
@app.route("/api/rooms/stats/summary", methods=["GET"])
def room_stats():
    return jsonify({
        "all": rooms_col.count_documents({}),
        "published": rooms_col.count_documents({"status": "published"}),
        "drafts": rooms_col.count_documents({"status": "draft"}),
    })


# 4. READ one room
@app.route("/api/rooms/<room_id>", methods=["GET"])
def get_room(room_id):
    oid = to_oid(room_id)
    if not oid:
        return error("Invalid room id")
    room = rooms_col.find_one({"_id": oid})
    if not room:
        return error("Room not found", 404)
    return jsonify(serialize(room))


# 5. UPDATE a room (Edit button)
@app.route("/api/rooms/<room_id>", methods=["PUT"])
def update_room(room_id):
    oid = to_oid(room_id)
    if not oid:
        return error("Invalid room id")
    clean, errors = validate(request.get_json(silent=True), ROOM_RULES, partial=True)
    if errors:
        return error("Validation failed", 400, details=errors)
    if not clean:
        return error("No valid fields to update")
    clean["updatedAt"] = now()
    room = rooms_col.find_one_and_update({"_id": oid}, {"$set": clean}, return_document=True)
    if not room:
        return error("Room not found", 404)
    return jsonify({"message": "Room updated successfully", "room": serialize(room)})


# 6. PATCH status (publish / move back to draft)
@app.route("/api/rooms/<room_id>/status", methods=["PATCH"])
def change_room_status(room_id):
    oid = to_oid(room_id)
    if not oid:
        return error("Invalid room id")
    body = request.get_json(silent=True) or {}
    status = body.get("status")
    if status not in ("published", "draft"):
        return error("status must be 'published' or 'draft'")
    room = rooms_col.find_one_and_update(
        {"_id": oid}, {"$set": {"status": status, "updatedAt": now()}}, return_document=True
    )
    if not room:
        return error("Room not found", 404)
    return jsonify({"message": f"Room is now {status}", "room": serialize(room)})


# 7. DELETE a room (Delete button)
@app.route("/api/rooms/<room_id>", methods=["DELETE"])
def delete_room(room_id):
    oid = to_oid(room_id)
    if not oid:
        return error("Invalid room id")
    result = rooms_col.delete_one({"_id": oid})
    if result.deleted_count == 0:
        return error("Room not found", 404)
    return jsonify({"message": "Room deleted successfully", "id": room_id})


# ================================================================== #
# FEATURE 2 : LOCAL SOUVENIR STOREFRONT                               #
# ================================================================== #
CATEGORIES = ["Pottery", "Weaving", "Textiles", "Crafts"]
SOUVENIR_RULES = {
    "merchantId": {"type": "str"},
    "name": {"type": "str", "required": True},
    "category": {"type": "str", "required": True, "enum": CATEGORIES},
    "district": {"type": "str", "required": True},
    "price": {"type": "number", "required": True, "min": 0.01},
    "stock": {"type": "int", "min": 0},
    "tag": {"type": "str"},
    "description": {"type": "str"},
    "imageUrl": {"type": "str"},
    "isFeatured": {"type": "bool"},
}


def build_cart_response(user_id):
    """Builds the 'Your bag' payload: items, item count and subtotal."""
    cart = carts_col.find_one({"userId": user_id})
    items = []
    for entry in (cart or {}).get("items", []):
        product = souvenirs_col.find_one({"_id": entry["productId"]})
        if not product:  # product was deleted
            continue
        items.append({
            "productId": str(product["_id"]),
            "name": product["name"],
            "price": product["price"],
            "imageUrl": product.get("imageUrl", ""),
            "quantity": entry["quantity"],
            "lineTotal": round(product["price"] * entry["quantity"], 2),
        })
    return {
        "userId": user_id,
        "items": items,
        "itemCount": sum(i["quantity"] for i in items),
        "subtotal": round(sum(i["lineTotal"] for i in items), 2),
    }


# 8. CREATE a souvenir product
@app.route("/api/souvenirs", methods=["POST"])
def create_souvenir():
    clean, errors = validate(request.get_json(silent=True), SOUVENIR_RULES)
    if errors:
        return error("Validation failed", 400, details=errors)
    product = {
        "merchantId": "merchant-001", "stock": 0, "tag": "", "description": "", "imageUrl": "",
        "isFeatured": False, **clean, "createdAt": now(), "updatedAt": now(),
    }
    product["_id"] = souvenirs_col.insert_one(product).inserted_id
    return jsonify({"message": "Souvenir created successfully", "product": serialize(product)}), 201


# 9. READ all souvenirs with search / district / category / sort
#    GET /api/souvenirs?search=jute&district=Dhaka&category=Weaving&sort=price_asc
@app.route("/api/souvenirs", methods=["GET"])
def list_souvenirs():
    search = request.args.get("search")
    district = request.args.get("district")
    category = request.args.get("category")
    sort = request.args.get("sort", "featured")

    query = {}
    if district and district != "all":
        query["district"] = {"$regex": f"^{re.escape(district)}$", "$options": "i"}
    if category and category != "all":
        query["category"] = category
    if search:
        rx = {"$regex": re.escape(search), "$options": "i"}
        query["$or"] = [{"name": rx}, {"district": rx}, {"tag": rx}, {"category": rx}]

    sort_map = {
        "featured": [("isFeatured", -1), ("createdAt", -1)],
        "price_asc": [("price", 1)],
        "price_desc": [("price", -1)],
        "newest": [("createdAt", -1)],
    }
    cursor = souvenirs_col.find(query).sort(sort_map.get(sort, sort_map["featured"]))
    products = [serialize(p) for p in cursor]
    return jsonify({"count": len(products), "products": products})


# 10. READ one souvenir
@app.route("/api/souvenirs/<product_id>", methods=["GET"])
def get_souvenir(product_id):
    oid = to_oid(product_id)
    if not oid:
        return error("Invalid product id")
    product = souvenirs_col.find_one({"_id": oid})
    if not product:
        return error("Souvenir not found", 404)
    return jsonify(serialize(product))


# 11. UPDATE a souvenir
@app.route("/api/souvenirs/<product_id>", methods=["PUT"])
def update_souvenir(product_id):
    oid = to_oid(product_id)
    if not oid:
        return error("Invalid product id")
    clean, errors = validate(request.get_json(silent=True), SOUVENIR_RULES, partial=True)
    if errors:
        return error("Validation failed", 400, details=errors)
    if not clean:
        return error("No valid fields to update")
    clean["updatedAt"] = now()
    product = souvenirs_col.find_one_and_update({"_id": oid}, {"$set": clean}, return_document=True)
    if not product:
        return error("Souvenir not found", 404)
    return jsonify({"message": "Souvenir updated successfully", "product": serialize(product)})


# 12. DELETE a souvenir (also removes it from every bag)
@app.route("/api/souvenirs/<product_id>", methods=["DELETE"])
def delete_souvenir(product_id):
    oid = to_oid(product_id)
    if not oid:
        return error("Invalid product id")
    result = souvenirs_col.delete_one({"_id": oid})
    if result.deleted_count == 0:
        return error("Souvenir not found", 404)
    carts_col.update_many({}, {"$pull": {"items": {"productId": oid}}})
    return jsonify({"message": "Souvenir deleted successfully", "id": product_id})


# 13. GET the traveler's bag
@app.route("/api/cart/<user_id>", methods=["GET"])
def get_cart(user_id):
    return jsonify(build_cart_response(user_id))


# 14. ADD to bag ("Add to bag" button) - increases quantity if already present
@app.route("/api/cart/<user_id>/items", methods=["POST"])
def add_to_cart(user_id):
    body = request.get_json(silent=True) or {}
    oid = to_oid(body.get("productId"))
    quantity = body.get("quantity", 1)
    if not oid:
        return error("A valid productId is required")
    if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity < 1:
        return error("quantity must be a positive integer")

    product = souvenirs_col.find_one({"_id": oid})
    if not product:
        return error("Souvenir not found", 404)

    cart = carts_col.find_one({"userId": user_id}) or {"userId": user_id, "items": [], "createdAt": now()}
    existing = next((i for i in cart["items"] if i["productId"] == oid), None)
    new_qty = (existing["quantity"] if existing else 0) + quantity
    if new_qty > product.get("stock", 0):
        return error(f"Only {product.get('stock', 0)} in stock", 409)

    if existing:
        existing["quantity"] = new_qty
    else:
        cart["items"].append({"productId": oid, "quantity": quantity})
    cart["updatedAt"] = now()
    carts_col.replace_one({"userId": user_id}, cart, upsert=True)
    return jsonify({"message": "Added to bag", "cart": build_cart_response(user_id)}), 201


# 15. UPDATE quantity (+ / - stepper)
@app.route("/api/cart/<user_id>/items/<product_id>", methods=["PATCH"])
def update_cart_item(user_id, product_id):
    oid = to_oid(product_id)
    if not oid:
        return error("Invalid product id")
    quantity = (request.get_json(silent=True) or {}).get("quantity")
    if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity < 1:
        return error("quantity must be a positive integer")

    cart = carts_col.find_one({"userId": user_id})
    item = next((i for i in (cart or {}).get("items", []) if i["productId"] == oid), None)
    if not item:
        return error("Item not in bag", 404)

    product = souvenirs_col.find_one({"_id": oid})
    if product and quantity > product.get("stock", 0):
        return error(f"Only {product.get('stock', 0)} in stock", 409)

    item["quantity"] = quantity
    carts_col.replace_one({"userId": user_id}, {**cart, "updatedAt": now()})
    return jsonify({"message": "Quantity updated", "cart": build_cart_response(user_id)})


# 16. REMOVE an item from the bag
@app.route("/api/cart/<user_id>/items/<product_id>", methods=["DELETE"])
def remove_cart_item(user_id, product_id):
    oid = to_oid(product_id)
    if not oid:
        return error("Invalid product id")
    result = carts_col.update_one({"userId": user_id}, {"$pull": {"items": {"productId": oid}}})
    if result.modified_count == 0:
        return error("Item not in bag", 404)
    return jsonify({"message": "Item removed from bag", "cart": build_cart_response(user_id)})


# ------------------------------------------------------------------ #
# Health check + error handlers                                        #
# ------------------------------------------------------------------ #
@app.route("/", methods=["GET"])
def health():
    return jsonify({"status": "GhurboDesh API running", "port": PORT})


@app.errorhandler(404)
def not_found(_):
    return error(f"Route {request.method} {request.path} not found", 404)


@app.errorhandler(405)
def method_not_allowed(_):
    return error(f"Method {request.method} not allowed on {request.path}", 405)


@app.errorhandler(ServerSelectionTimeoutError)
def db_down(_):
    return error("Database unavailable", 503)


@app.errorhandler(Exception)
def server_error(e):
    app.logger.exception(e)
    return error("Internal server error", 500)


if __name__ == "__main__":
    try:
        client.admin.command("ping")  # make sure the database is really connected
        print(f"MongoDB connected: {MONGO_URI}/{DB_NAME}")
    except ServerSelectionTimeoutError:
        print("MongoDB connection failed. Is mongod running?")
        sys.exit(1)
    print(f"Server running at http://127.0.0.1:{PORT}")
    app.run(host="127.0.0.1", port=PORT, debug=False)
