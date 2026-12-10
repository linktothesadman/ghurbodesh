import json
import re
from datetime import datetime, timezone
from flask import Blueprint, jsonify, render_template, request
from database import get_db

farzad_bp = Blueprint("farzad", __name__)


def _now():
    return datetime.now(timezone.utc).isoformat()


def _init_farzad_tables():
    """Create Farzad's SQLite tables and seed demo items from his Figma screens."""
    db = get_db()
    db.executescript("""
        CREATE TABLE IF NOT EXISTS farzad_rooms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hotel_id TEXT NOT NULL DEFAULT 'hotel-001',
            room_name TEXT NOT NULL,
            room_type TEXT NOT NULL,
            base_rate REAL NOT NULL,
            guest_capacity INTEGER NOT NULL DEFAULT 2,
            amenities TEXT NOT NULL DEFAULT '[]',
            description TEXT NOT NULL DEFAULT '',
            image_url TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS farzad_souvenirs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            merchant_id TEXT NOT NULL DEFAULT 'merchant-001',
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            district TEXT NOT NULL,
            price REAL NOT NULL,
            stock INTEGER NOT NULL DEFAULT 0,
            tag TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            image_url TEXT NOT NULL DEFAULT '',
            is_featured INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS farzad_carts (
            user_id TEXT NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (user_id, product_id),
            FOREIGN KEY (product_id) REFERENCES farzad_souvenirs(id) ON DELETE CASCADE
        );
    """)

    if db.execute("SELECT COUNT(*) FROM farzad_rooms").fetchone()[0] == 0:
        ts = _now()
        sample_rooms = [
            ("hotel-001", "Deluxe Riverside Suite", "Suite", 8500, 3,
             json.dumps(["Wi-Fi", "Air conditioning", "Breakfast"]),
             "Spacious riverside suite with private balcony and morning breakfast.",
             "https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=600&q=80",
             "published", ts, ts),
            ("hotel-001", "Heritage Double Room", "Double", 5200, 2,
             json.dumps(["Wi-Fi", "Air conditioning", "Balcony"]),
             "Classic heritage double room with courtyard views.",
             "https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=600&q=80",
             "published", ts, ts),
            ("hotel-001", "Family Courtyard Room", "Family", 9800, 5,
             json.dumps(["Wi-Fi", "Air conditioning", "Kitchenette", "Parking"]),
             "Expansive family suite with kitchenette and dedicated parking.",
             "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=600&q=80",
             "draft", ts, ts),
            ("hotel-001", "Standard Single Room", "Single", 3000, 1,
             json.dumps(["Wi-Fi", "Air conditioning"]),
             "Cozy solo traveler room with high-speed Wi-Fi.",
             "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=600&q=80",
             "published", ts, ts),
            ("hotel-001", "Garden View Twin Room", "Twin", 4600, 2,
             json.dumps(["Wi-Fi", "Air conditioning"]),
             "Twin beds overlooking the tropical tea garden.",
             "https://images.unsplash.com/photo-1595576508898-0ad5c879a061?auto=format&fit=crop&w=600&q=80",
             "published", ts, ts),
            ("hotel-001", "Executive Corner Suite", "Suite", 12000, 4,
             json.dumps(["Wi-Fi", "Air conditioning", "Breakfast"]),
             "Panoramic corner suite with dedicated workspace and breakfast.",
             "https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=600&q=80",
             "draft", ts, ts),
        ]
        db.executemany(
            """INSERT INTO farzad_rooms
               (hotel_id, room_name, room_type, base_rate, guest_capacity, amenities, description, image_url, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            sample_rooms,
        )

    if db.execute("SELECT COUNT(*) FROM farzad_souvenirs").fetchone()[0] == 0:
        ts = _now()
        sample_souvenirs = [
            ("merchant-001", "Terracotta elephant", "Pottery", "Dhaka", 28.00, 20, "Clay",
             "Hand-moulded terracotta elephant crafted by Dhamrai artisans.",
             "https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=600&q=80",
             1, ts, ts),
            ("merchant-001", "Handwoven jute basket", "Weaving", "Tangail", 36.00, 15, "Jute",
             "Natural golden jute storage basket woven by rural cooperatives.",
             "https://images.unsplash.com/photo-1595408076683-5d11691724c7?auto=format&fit=crop&w=600&q=80",
             1, ts, ts),
            ("merchant-001", "Nakshi kantha quilt", "Textiles", "Jashore", 24.00, 12, "Embroidery",
             "Traditional hand-stitched cotton quilt with floral folk motifs.",
             "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=600&q=80",
             1, ts, ts),
            ("merchant-001", "Jamdani woven scarf", "Textiles", "Narayanganj", 42.00, 10, "Muslin",
             "Fine handloom Jamdani cotton-silk scarf from Sonargaon.",
             "https://images.unsplash.com/photo-1606760227091-3dd870d97f1d?auto=format&fit=crop&w=600&q=80",
             0, ts, ts),
            ("merchant-001", "Brass rickshaw miniature", "Crafts", "Dhaka", 32.00, 18, "Metalwork",
             "Intricate hand-assembled brass rickshaw keepsake.",
             "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80",
             0, ts, ts),
            ("merchant-001", "Shital Pati woven mat", "Weaving", "Sylhet", 30.00, 14, "Cane",
             "Cool natural murta-cane floor mat woven in Sylhet.",
             "https://images.unsplash.com/photo-1540932239986-30128078f3c5?auto=format&fit=crop&w=600&q=80",
             0, ts, ts),
        ]
        db.executemany(
            """INSERT INTO farzad_souvenirs
               (merchant_id, name, category, district, price, stock, tag, description, image_url, is_featured, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            sample_souvenirs,
        )
        # Pre-seed traveler-001 bag with 1 Terracotta elephant & 1 Handwoven jute basket (matching Figma)
        db.executemany(
            "INSERT OR IGNORE INTO farzad_carts (user_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)",
            [("traveler-001", 1, 1, ts), ("traveler-001", 2, 1, ts)],
        )

    db.commit()


@farzad_bp.before_app_request
def ensure_farzad_tables():
    _init_farzad_tables()


def _serialize_room(row):
    if not row:
        return None
    rid = str(row["id"])
    return {
        "_id": rid,
        "id": row["id"],
        "hotelId": row["hotel_id"],
        "roomName": row["room_name"],
        "roomType": row["room_type"],
        "baseRate": row["base_rate"],
        "guestCapacity": row["guest_capacity"],
        "amenities": json.loads(row["amenities"] or "[]"),
        "description": row["description"],
        "imageUrl": row["image_url"],
        "status": row["status"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _serialize_souvenir(row):
    if not row:
        return None
    pid = str(row["id"])
    return {
        "_id": pid,
        "id": row["id"],
        "merchantId": row["merchant_id"],
        "name": row["name"],
        "category": row["category"],
        "district": row["district"],
        "price": row["price"],
        "stock": row["stock"],
        "tag": row["tag"],
        "description": row["description"],
        "imageUrl": row["image_url"],
        "isFeatured": bool(row["is_featured"]),
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


def _error(message, status=400, **extra):
    return jsonify({"error": message, **extra}), status


def _validate(data, rules, partial=False):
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


def _parse_id(val):
    try:
        iv = int(str(val))
        return iv if iv > 0 else None
    except (ValueError, TypeError):
        return None


# ================================================================== #
# UI PAGES (FIGMA SCREENS)                                           #
# ================================================================== #
@farzad_bp.route("/properties/rooms")
def rooms_page():
    return render_template("farzad_rooms.html")


@farzad_bp.route("/souvenirs")
def souvenirs_page():
    return render_template("farzad_souvenirs.html")


# ================================================================== #
# FEATURE 1 : PROPERTY & ROOM LISTING CRUD (/api/rooms)              #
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


@farzad_bp.route("/api/rooms", methods=["POST"])
def create_room():
    clean, errors = _validate(request.get_json(silent=True), ROOM_RULES)
    if errors:
        return _error("Validation failed", 400, details=errors)
    db = get_db()
    ts = _now()
    cur = db.execute(
        """INSERT INTO farzad_rooms
           (hotel_id, room_name, room_type, base_rate, guest_capacity, amenities, description, image_url, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            clean.get("hotelId", "hotel-001"),
            clean["roomName"],
            clean["roomType"],
            clean["baseRate"],
            clean["guestCapacity"],
            json.dumps(clean.get("amenities", [])),
            clean.get("description", ""),
            clean.get("imageUrl", ""),
            clean.get("status", "draft"),
            ts,
            ts,
        ),
    )
    db.commit()
    row = db.execute("SELECT * FROM farzad_rooms WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"message": "Room created successfully", "room": _serialize_room(row)}), 201


@farzad_bp.route("/api/rooms", methods=["GET"])
def list_rooms():
    search = (request.args.get("search") or "").strip().lower()
    room_type = request.args.get("type")
    status = request.args.get("status")
    hotel_id = request.args.get("hotelId")

    clauses, params = [], []
    if hotel_id:
        clauses.append("hotel_id = ?")
        params.append(hotel_id)
    if room_type and room_type != "all":
        clauses.append("room_type = ?")
        params.append(room_type)
    if status and status != "all":
        clauses.append("status = ?")
        params.append(status)
    if search:
        clauses.append("(LOWER(room_name) LIKE ? OR LOWER(room_type) LIKE ? OR LOWER(amenities) LIKE ?)")
        like = f"%{search}%"
        params.extend([like, like, like])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = get_db().execute(f"SELECT * FROM farzad_rooms {where} ORDER BY id DESC", params).fetchall()
    rooms = [_serialize_room(r) for r in rows]
    return jsonify({"count": len(rooms), "rooms": rooms})


@farzad_bp.route("/api/rooms/stats/summary", methods=["GET"])
def room_stats():
    db = get_db()
    return jsonify({
        "all": db.execute("SELECT COUNT(*) FROM farzad_rooms").fetchone()[0],
        "published": db.execute("SELECT COUNT(*) FROM farzad_rooms WHERE status = 'published'").fetchone()[0],
        "drafts": db.execute("SELECT COUNT(*) FROM farzad_rooms WHERE status = 'draft'").fetchone()[0],
    })


@farzad_bp.route("/api/rooms/<room_id>", methods=["GET"])
def get_room(room_id):
    rid = _parse_id(room_id)
    if not rid:
        return _error("Invalid room id")
    row = get_db().execute("SELECT * FROM farzad_rooms WHERE id = ?", (rid,)).fetchone()
    if not row:
        return _error("Room not found", 404)
    return jsonify(_serialize_room(row))


@farzad_bp.route("/api/rooms/<room_id>", methods=["PUT"])
def update_room(room_id):
    rid = _parse_id(room_id)
    if not rid:
        return _error("Invalid room id")
    clean, errors = _validate(request.get_json(silent=True), ROOM_RULES, partial=True)
    if errors:
        return _error("Validation failed", 400, details=errors)
    if not clean:
        return _error("No valid fields to update")

    col_map = {
        "hotelId": "hotel_id",
        "roomName": "room_name",
        "roomType": "room_type",
        "baseRate": "base_rate",
        "guestCapacity": "guest_capacity",
        "amenities": "amenities",
        "description": "description",
        "imageUrl": "image_url",
        "status": "status",
    }
    sets, params = [], []
    for k, v in clean.items():
        sets.append(f"{col_map[k]} = ?")
        params.append(json.dumps(v) if k == "amenities" else v)
    sets.append("updated_at = ?")
    params.extend([_now(), rid])

    db = get_db()
    cur = db.execute(f"UPDATE farzad_rooms SET {', '.join(sets)} WHERE id = ?", params)
    db.commit()
    if cur.rowcount == 0:
        return _error("Room not found", 404)
    row = db.execute("SELECT * FROM farzad_rooms WHERE id = ?", (rid,)).fetchone()
    return jsonify({"message": "Room updated successfully", "room": _serialize_room(row)})


@farzad_bp.route("/api/rooms/<room_id>/status", methods=["PATCH"])
def change_room_status(room_id):
    rid = _parse_id(room_id)
    if not rid:
        return _error("Invalid room id")
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in ("published", "draft"):
        return _error("status must be 'published' or 'draft'")
    db = get_db()
    cur = db.execute("UPDATE farzad_rooms SET status = ?, updated_at = ? WHERE id = ?", (status, _now(), rid))
    db.commit()
    if cur.rowcount == 0:
        return _error("Room not found", 404)
    row = db.execute("SELECT * FROM farzad_rooms WHERE id = ?", (rid,)).fetchone()
    return jsonify({"message": f"Room is now {status}", "room": _serialize_room(row)})


@farzad_bp.route("/api/rooms/<room_id>", methods=["DELETE"])
def delete_room(room_id):
    rid = _parse_id(room_id)
    if not rid:
        return _error("Invalid room id")
    db = get_db()
    cur = db.execute("DELETE FROM farzad_rooms WHERE id = ?", (rid,))
    db.commit()
    if cur.rowcount == 0:
        return _error("Room not found", 404)
    return jsonify({"message": "Room deleted successfully", "id": room_id})


# ================================================================== #
# FEATURE 2 : LOCAL SOUVENIR STOREFRONT (/api/souvenirs & /api/cart)  #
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


def _build_cart_response(user_id):
    rows = get_db().execute(
        """SELECT c.quantity, s.id, s.name, s.price, s.image_url
           FROM farzad_carts c
           JOIN farzad_souvenirs s ON s.id = c.product_id
           WHERE c.user_id = ?
           ORDER BY c.rowid ASC""",
        (user_id,),
    ).fetchall()
    items = []
    for r in rows:
        line_total = round(r["price"] * r["quantity"], 2)
        items.append({
            "productId": str(r["id"]),
            "name": r["name"],
            "price": r["price"],
            "imageUrl": r["image_url"] or "",
            "quantity": r["quantity"],
            "lineTotal": line_total,
        })
    return {
        "userId": user_id,
        "items": items,
        "itemCount": sum(i["quantity"] for i in items),
        "subtotal": round(sum(i["lineTotal"] for i in items), 2),
    }


@farzad_bp.route("/api/souvenirs", methods=["POST"])
def create_souvenir():
    clean, errors = _validate(request.get_json(silent=True), SOUVENIR_RULES)
    if errors:
        return _error("Validation failed", 400, details=errors)
    db = get_db()
    ts = _now()
    cur = db.execute(
        """INSERT INTO farzad_souvenirs
           (merchant_id, name, category, district, price, stock, tag, description, image_url, is_featured, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            clean.get("merchantId", "merchant-001"),
            clean["name"],
            clean["category"],
            clean["district"],
            clean["price"],
            clean.get("stock", 0),
            clean.get("tag", ""),
            clean.get("description", ""),
            clean.get("imageUrl", ""),
            1 if clean.get("isFeatured") else 0,
            ts,
            ts,
        ),
    )
    db.commit()
    row = db.execute("SELECT * FROM farzad_souvenirs WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"message": "Souvenir created successfully", "product": _serialize_souvenir(row)}), 201


@farzad_bp.route("/api/souvenirs", methods=["GET"])
def list_souvenirs():
    search = (request.args.get("search") or "").strip().lower()
    district = (request.args.get("district") or "").strip()
    category = request.args.get("category")
    sort = request.args.get("sort", "featured")

    clauses, params = [], []
    if district and district.lower() != "all":
        clauses.append("LOWER(district) = LOWER(?)")
        params.append(district)
    if category and category != "all":
        clauses.append("category = ?")
        params.append(category)
    if search:
        clauses.append("(LOWER(name) LIKE ? OR LOWER(district) LIKE ? OR LOWER(tag) LIKE ? OR LOWER(category) LIKE ?)")
        like = f"%{search}%"
        params.extend([like, like, like, like])

    order_map = {
        "featured": "is_featured DESC, id ASC",
        "price_asc": "price ASC",
        "price_desc": "price DESC",
        "newest": "id DESC",
    }
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    order_by = order_map.get(sort, order_map["featured"])
    rows = get_db().execute(f"SELECT * FROM farzad_souvenirs {where} ORDER BY {order_by}", params).fetchall()
    products = [_serialize_souvenir(r) for r in rows]
    return jsonify({"count": len(products), "products": products})


@farzad_bp.route("/api/souvenirs/<product_id>", methods=["GET"])
def get_souvenir(product_id):
    pid = _parse_id(product_id)
    if not pid:
        return _error("Invalid product id")
    row = get_db().execute("SELECT * FROM farzad_souvenirs WHERE id = ?", (pid,)).fetchone()
    if not row:
        return _error("Souvenir not found", 404)
    return jsonify(_serialize_souvenir(row))


@farzad_bp.route("/api/souvenirs/<product_id>", methods=["PUT"])
def update_souvenir(product_id):
    pid = _parse_id(product_id)
    if not pid:
        return _error("Invalid product id")
    clean, errors = _validate(request.get_json(silent=True), SOUVENIR_RULES, partial=True)
    if errors:
        return _error("Validation failed", 400, details=errors)
    if not clean:
        return _error("No valid fields to update")

    col_map = {
        "merchantId": "merchant_id",
        "name": "name",
        "category": "category",
        "district": "district",
        "price": "price",
        "stock": "stock",
        "tag": "tag",
        "description": "description",
        "imageUrl": "image_url",
        "isFeatured": "is_featured",
    }
    sets, params = [], []
    for k, v in clean.items():
        sets.append(f"{col_map[k]} = ?")
        params.append((1 if v else 0) if k == "isFeatured" else v)
    sets.append("updated_at = ?")
    params.extend([_now(), pid])

    db = get_db()
    cur = db.execute(f"UPDATE farzad_souvenirs SET {', '.join(sets)} WHERE id = ?", params)
    db.commit()
    if cur.rowcount == 0:
        return _error("Souvenir not found", 404)
    row = db.execute("SELECT * FROM farzad_souvenirs WHERE id = ?", (pid,)).fetchone()
    return jsonify({"message": "Souvenir updated successfully", "product": _serialize_souvenir(row)})


@farzad_bp.route("/api/souvenirs/<product_id>", methods=["DELETE"])
def delete_souvenir(product_id):
    pid = _parse_id(product_id)
    if not pid:
        return _error("Invalid product id")
    db = get_db()
    cur = db.execute("DELETE FROM farzad_souvenirs WHERE id = ?", (pid,))
    db.commit()
    if cur.rowcount == 0:
        return _error("Souvenir not found", 404)
    return jsonify({"message": "Souvenir deleted successfully", "id": product_id})


@farzad_bp.route("/api/cart/<user_id>", methods=["GET"])
def get_cart(user_id):
    return jsonify(_build_cart_response(user_id))


@farzad_bp.route("/api/cart/<user_id>/items", methods=["POST"])
def add_to_cart(user_id):
    body = request.get_json(silent=True) or {}
    pid = _parse_id(body.get("productId"))
    quantity = body.get("quantity", 1)
    if not pid:
        return _error("A valid productId is required")
    if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity < 1:
        return _error("quantity must be a positive integer")

    db = get_db()
    product = db.execute("SELECT * FROM farzad_souvenirs WHERE id = ?", (pid,)).fetchone()
    if not product:
        return _error("Souvenir not found", 404)

    existing = db.execute(
        "SELECT quantity FROM farzad_carts WHERE user_id = ? AND product_id = ?", (user_id, pid)
    ).fetchone()
    new_qty = (existing["quantity"] if existing else 0) + quantity
    if new_qty > product["stock"]:
        return _error(f"Only {product['stock']} in stock", 409)

    ts = _now()
    if existing:
        db.execute(
            "UPDATE farzad_carts SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?",
            (new_qty, ts, user_id, pid),
        )
    else:
        db.execute(
            "INSERT INTO farzad_carts (user_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)",
            (user_id, pid, quantity, ts),
        )
    db.commit()
    return jsonify({"message": "Added to bag", "cart": _build_cart_response(user_id)}), 201


@farzad_bp.route("/api/cart/<user_id>/items/<product_id>", methods=["PATCH"])
def update_cart_item(user_id, product_id):
    pid = _parse_id(product_id)
    if not pid:
        return _error("Invalid product id")
    quantity = (request.get_json(silent=True) or {}).get("quantity")
    if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity < 1:
        return _error("quantity must be a positive integer")

    db = get_db()
    existing = db.execute(
        "SELECT quantity FROM farzad_carts WHERE user_id = ? AND product_id = ?", (user_id, pid)
    ).fetchone()
    if not existing:
        return _error("Item not in bag", 404)

    product = db.execute("SELECT stock FROM farzad_souvenirs WHERE id = ?", (pid,)).fetchone()
    if product and quantity > product["stock"]:
        return _error(f"Only {product['stock']} in stock", 409)

    db.execute(
        "UPDATE farzad_carts SET quantity = ?, updated_at = ? WHERE user_id = ? AND product_id = ?",
        (quantity, _now(), user_id, pid),
    )
    db.commit()
    return jsonify({"message": "Quantity updated", "cart": _build_cart_response(user_id)})


@farzad_bp.route("/api/cart/<user_id>/items/<product_id>", methods=["DELETE"])
def remove_cart_item(user_id, product_id):
    pid = _parse_id(product_id)
    if not pid:
        return _error("Invalid product id")
    db = get_db()
    cur = db.execute("DELETE FROM farzad_carts WHERE user_id = ? AND product_id = ?", (user_id, pid))
    db.commit()
    if cur.rowcount == 0:
        return _error("Item not in bag", 404)
    return jsonify({"message": "Item removed from bag", "cart": _build_cart_response(user_id)})