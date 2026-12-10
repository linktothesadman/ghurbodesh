from flask import Blueprint, request, jsonify, render_template
import json
import random
import re
from datetime import datetime, timedelta, timezone

from database import BD_TZ, get_db

sadman_bp = Blueprint("sadman", __name__)

ID_TYPES = ("NID", "Passport", "Birth Certificate", "Driving License")
ROOM_STATUSES = ("available", "occupied", "cleaning", "maintenance")
APPROVAL_STATUSES = ("pending", "approved", "rejected")


def http_error(status, message):
    return jsonify({"success": False, "message": message}), status


def make_booking_ref():
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "GD-" + "".join(random.choice(chars) for _ in range(6))


def slugify(text):
    return re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", text.lower()))


def day_range(date_str=None):
    if date_str:
        try:
            d = datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            return None, None
    else:
        d = datetime.now(BD_TZ).date()
    return d.isoformat(), (d + timedelta(days=1)).isoformat()


def find_hotel(db, id_or_slug):
    if str(id_or_slug).isdigit():
        row = db.execute("SELECT * FROM hotels WHERE id = ?", (int(id_or_slug),)).fetchone()
    else:
        row = db.execute("SELECT * FROM hotels WHERE slug = ?", (str(id_or_slug).lower(),)).fetchone()
    return row


def get_hotel_room_types(db, hotel_id):
    rows = db.execute(
        """SELECT category AS type, MIN(price_per_night) AS pricePerNight, MAX(capacity) AS capacity
           FROM rooms
           WHERE hotel_id = ?
           GROUP BY category""",
        (hotel_id,),
    ).fetchall()
    return [dict(r) for r in rows]


def serialize_hotel(db, h):
    room_types = get_hotel_room_types(db, h["id"])
    starting_price = min((r["pricePerNight"] for r in room_types), default=None)
    return {
        "_id": h["id"],
        "id": h["id"],
        "name": h["name"],
        "slug": h["slug"],
        "district": h["district"],
        "address": h["address"],
        "starRating": h["star_rating"],
        "guestRating": h["guest_rating"],
        "reviewCount": h["review_count"],
        "amenities": json.loads(h["amenities"] or "[]"),
        "roomTypes": room_types,
        "startingPrice": starting_price,
        "distanceFromCenterKm": h["distance_from_center_km"],
        "checkInTime": h["check_in_time"],
        "checkOutTime": h["check_out_time"],
        "approvalStatus": h["approval_status"],
    }


def serialize_booking(db, b, include_hotel=False):
    room = None
    if b["room_id"]:
        r = db.execute("SELECT id, room_number, category, floor, status FROM rooms WHERE id = ?", (b["room_id"],)).fetchone()
        if r:
            room = {
                "_id": r["id"],
                "roomNumber": r["room_number"],
                "type": r["category"],
                "floor": r["floor"],
                "status": r["status"],
            }

    data = {
        "_id": b["id"],
        "bookingRef": b["booking_ref"],
        "guestName": b["guest_name"],
        "phone": b["phone"],
        "roomType": b["room_type"],
        "guests": b["guests"],
        "checkInDate": b["check_in"],
        "checkOutDate": b["check_out"],
        "source": b["source"],
        "status": b["status"],
        "idDocument": {
            "idType": b["id_type"],
            "idNumber": b["id_number"],
            "verified": bool(b["id_verified"]),
        } if b["id_type"] else {"verified": False},
        "room": room,
        "checkedInAt": b["checked_in_at"],
        "checkedOutAt": b["checked_out_at"],
        "totalAmount": b["total_amount"],
    }

    if include_hotel and b["hotel_id"]:
        h = db.execute("SELECT id, name, slug, district, check_in_time FROM hotels WHERE id = ?", (b["hotel_id"],)).fetchone()
        if h:
            data["hotel"] = {
                "_id": h["id"],
                "name": h["name"],
                "slug": h["slug"],
                "district": h["district"],
                "checkInTime": h["check_in_time"],
            }
    return data


# ===========================================================================
# FEATURE 01: FRONT-DESK CHECK-IN (/api/frontdesk)
# ===========================================================================

# API 1.1 GET /api/frontdesk/hotels/:hotelId/arrivals?date=YYYY-MM-DD
@sadman_bp.route("/api/frontdesk/hotels/<hotel_id>/arrivals", methods=["GET"])
def get_arrivals(hotel_id):
    db = get_db()
    hotel = find_hotel(db, hotel_id)
    if not hotel:
        return http_error(404, f"Hotel not found: {hotel_id}")

    start, end = day_range(request.args.get("date"))
    if not start:
        return http_error(400, "date must be in YYYY-MM-DD format")

    query = "SELECT * FROM bookings WHERE hotel_id = ? AND check_in >= ? AND check_in < ?"
    params = [hotel["id"], start, end]
    if request.args.get("status"):
        query += " AND status = ?"
        params.append(request.args.get("status"))
    query += " ORDER BY status ASC, guest_name ASC"

    rows = db.execute(query, params).fetchall()
    arrivals = [serialize_booking(db, b, include_hotel=False) for b in rows]

    summary = {
        "expected": len(arrivals),
        "checkedIn": sum(1 for a in arrivals if a["status"] == "checked_in"),
        "pending": sum(1 for a in arrivals if a["status"] == "confirmed"),
    }
    return jsonify({
        "success": True,
        "hotel": hotel["name"],
        "date": start,
        "summary": summary,
        "arrivals": arrivals,
    })


# API 1.2 GET /api/frontdesk/bookings/search?ref=GD-XXXXXX or ?phone=01XXXXXXXXX
@sadman_bp.route("/api/frontdesk/bookings/search", methods=["GET"])
def search_booking():
    ref = request.args.get("ref")
    phone = request.args.get("phone")
    if not ref and not phone:
        return http_error(400, "Provide a booking ref or phone number")

    db = get_db()
    if ref:
        rows = db.execute(
            "SELECT * FROM bookings WHERE booking_ref = ? ORDER BY check_in DESC",
            (ref.strip().upper(),),
        ).fetchall()
    else:
        rows = db.execute(
            "SELECT * FROM bookings WHERE phone = ? ORDER BY check_in DESC",
            (phone.strip(),),
        ).fetchall()

    if not rows:
        return http_error(404, "No booking found")

    bookings = [serialize_booking(db, b, include_hotel=True) for b in rows]
    return jsonify({"success": True, "count": len(bookings), "bookings": bookings})


# API 1.3 GET /api/frontdesk/hotels/:hotelId/rooms?type=Deluxe&status=available
@sadman_bp.route("/api/frontdesk/hotels/<hotel_id>/rooms", methods=["GET"])
def get_rooms(hotel_id):
    db = get_db()
    hotel = find_hotel(db, hotel_id)
    if not hotel:
        return http_error(404, f"Hotel not found: {hotel_id}")

    status = request.args.get("status", "available")
    room_type = request.args.get("type")

    query = "SELECT id, room_number, category, floor, status FROM rooms WHERE hotel_id = ? AND status = ?"
    params = [hotel["id"], status]
    if room_type:
        query += " AND LOWER(category) = LOWER(?)"
        params.append(room_type)
    query += " ORDER BY room_number ASC"

    rows = db.execute(query, params).fetchall()
    rooms = [{
        "_id": r["id"],
        "roomNumber": r["room_number"],
        "type": r["category"],
        "floor": r["floor"],
        "status": r["status"],
    } for r in rows]

    return jsonify({"success": True, "hotel": hotel["name"], "count": len(rooms), "rooms": rooms})


# API 1.4 POST /api/frontdesk/bookings (Create Walk-in Booking)
@sadman_bp.route("/api/frontdesk/bookings", methods=["POST"])
def create_walk_in():
    data = request.get_json(silent=True) or {}
    hotel_key = data.get("hotel")
    guest_name = str(data.get("guestName", "")).strip()
    phone = str(data.get("phone", "")).strip()
    room_type = str(data.get("roomType", "")).strip()
    guests = data.get("guests", 1)
    nights = data.get("nights", 1)

    if not hotel_key or not guest_name or not phone or not room_type:
        return http_error(400, "hotel, guestName, phone and roomType are required")
    if not re.fullmatch(r"01[3-9]\d{8}", phone):
        return http_error(400, "phone must be a valid Bangladeshi mobile number (01XXXXXXXXX)")
    if not isinstance(nights, int) or isinstance(nights, bool) or nights < 1:
        return http_error(400, "nights must be a whole number of at least 1")

    db = get_db()
    hotel = find_hotel(db, hotel_key)
    if not hotel:
        return http_error(404, f"Hotel not found: {hotel_key}")

    room_types = get_hotel_room_types(db, hotel["id"])
    rt = next((r for r in room_types if r["type"].lower() == room_type.lower()), None)
    if not rt:
        return http_error(400, f'{hotel["name"]} has no room type "{room_type}"')
    if guests > rt["capacity"]:
        return http_error(400, f'{rt["type"]} rooms hold at most {rt["capacity"]} guests')

    start_str, _ = day_range()
    check_out_str = (datetime.strptime(start_str, "%Y-%m-%d").date() + timedelta(days=nights)).isoformat()
    ref = make_booking_ref()
    total_amount = rt["pricePerNight"] * nights

    cur = db.execute(
        """INSERT INTO bookings (booking_ref, hotel_id, guest_name, phone, room_type, guests,
                                 check_in, check_out, nights, room_total, total_amount,
                                 confirmation_code, source, status, payment_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'walk-in', 'confirmed', 'unpaid')""",
        (ref, hotel["id"], guest_name, phone, rt["type"], guests,
         start_str, check_out_str, nights, total_amount, total_amount, ref.replace("GD-", "")),
    )
    db.commit()

    created = db.execute("SELECT * FROM bookings WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({
        "success": True,
        "message": "Walk-in booking created",
        "booking": serialize_booking(db, created),
    }), 201


# API 1.5 PUT /api/frontdesk/bookings/:ref/check-in
@sadman_bp.route("/api/frontdesk/bookings/<ref>/check-in", methods=["PUT"])
def check_in(ref):
    data = request.get_json(silent=True) or {}
    id_type = data.get("idType")
    id_number = str(data.get("idNumber", "")).strip()
    room_number = str(data.get("roomNumber", "")).strip()

    if id_type not in ID_TYPES:
        return http_error(400, f"idType must be one of: {', '.join(ID_TYPES)}")
    if len(id_number) < 6:
        return http_error(400, "A valid idNumber is required")
    if not room_number:
        return http_error(400, "roomNumber is required")

    db = get_db()
    booking = db.execute("SELECT * FROM bookings WHERE booking_ref = ?", (ref.upper(),)).fetchone()
    if not booking:
        return http_error(404, "Booking not found")
    if booking["status"] != "confirmed":
        return http_error(409, f"Cannot check in: booking is {booking['status']}")

    _, end_of_today = day_range()
    if booking["check_in"] >= end_of_today:
        return http_error(409, "Too early: check-in date is in the future")

    room = db.execute(
        """SELECT * FROM rooms
           WHERE hotel_id = ? AND room_number = ? AND LOWER(category) = LOWER(?) AND status = 'available'""",
        (booking["hotel_id"], room_number, booking["room_type"]),
    ).fetchone()
    if not room:
        return http_error(409, f"Room {room_number} is not an available {booking['room_type']} room")

    now = datetime.now(timezone.utc).isoformat()
    db.execute("UPDATE rooms SET status = 'occupied' WHERE id = ?", (room["id"],))
    db.execute(
        """UPDATE bookings
           SET id_type = ?, id_number = ?, id_verified = 1, room_id = ?,
               status = 'checked_in', checked_in_at = ?
           WHERE id = ?""",
        (id_type, id_number, room["id"], now, booking["id"]),
    )
    db.commit()

    updated = db.execute("SELECT * FROM bookings WHERE id = ?", (booking["id"],)).fetchone()
    return jsonify({
        "success": True,
        "message": f"{updated['guest_name']} checked in to room {room['room_number']}",
        "booking": serialize_booking(db, updated),
    })


# API 1.6 PUT /api/frontdesk/bookings/:ref/check-out
@sadman_bp.route("/api/frontdesk/bookings/<ref>/check-out", methods=["PUT"])
def check_out(ref):
    db = get_db()
    booking = db.execute("SELECT * FROM bookings WHERE booking_ref = ?", (ref.upper(),)).fetchone()
    if not booking:
        return http_error(404, "Booking not found")
    if booking["status"] != "checked_in":
        return http_error(409, f"Cannot check out: booking is {booking['status']}")

    now = datetime.now(timezone.utc).isoformat()
    if booking["room_id"]:
        db.execute("UPDATE rooms SET status = 'cleaning' WHERE id = ?", (booking["room_id"],))
    db.execute(
        "UPDATE bookings SET status = 'checked_out', checked_out_at = ? WHERE id = ?",
        (now, booking["id"]),
    )
    db.commit()

    updated = db.execute("SELECT * FROM bookings WHERE id = ?", (booking["id"],)).fetchone()
    return jsonify({
        "success": True,
        "message": f"{updated['guest_name']} checked out; room sent for cleaning",
        "booking": serialize_booking(db, updated),
    })


# ===========================================================================
# FEATURE 02: SIDE-BY-SIDE HOTEL COMPARISON & APPROVAL (/api/hotels)
# ===========================================================================

# API 2.1 GET /api/hotels?district=&minStars=&maxPrice=&amenity=&sort=price|rating|stars|distance
@sadman_bp.route("/api/hotels", methods=["GET"])
def list_hotels():
    district = request.args.get("district")
    min_stars = request.args.get("minStars")
    max_price = request.args.get("maxPrice")
    amenity = request.args.get("amenity")
    sort = request.args.get("sort")
    status = request.args.get("status")

    db = get_db()
    query = "SELECT * FROM hotels WHERE 1=1"
    params = []

    if status != "all":
        query += " AND approval_status = ?"
        params.append(status or "approved")
    if district:
        query += " AND LOWER(district) = LOWER(?)"
        params.append(district.strip())
    if min_stars:
        query += " AND star_rating >= ?"
        params.append(int(min_stars))

    rows = db.execute(query, params).fetchall()
    hotels = [serialize_hotel(db, h) for h in rows]

    if max_price:
        mp = float(max_price)
        hotels = [h for h in hotels if h["startingPrice"] is not None and h["startingPrice"] <= mp]

    if amenity:
        req_amenities = [a.strip().lower() for a in amenity.split(",") if a.strip()]
        hotels = [
            h for h in hotels
            if all(req_a in [x.lower() for x in h["amenities"]] for req_a in req_amenities)
        ]

    sorters = {
        "price": lambda h: h["startingPrice"] if h["startingPrice"] is not None else float("inf"),
        "rating": lambda h: -h["guestRating"],
        "stars": lambda h: -h["starRating"],
        "distance": lambda h: h["distanceFromCenterKm"],
    }
    if sort:
        if sort not in sorters:
            return http_error(400, "sort must be one of: price, rating, stars, distance")
        hotels.sort(key=sorters[sort])

    return jsonify({"success": True, "count": len(hotels), "hotels": hotels})


# API 2.2 GET /api/hotels/compare?hotels=slug1,slug2[,slug3,slug4]
@sadman_bp.route("/api/hotels/compare", methods=["GET"])
def compare_hotels():
    keys = [s.strip() for s in request.args.get("hotels", "").split(",") if s.strip()]
    unique = list(dict.fromkeys(keys))
    if len(unique) < 2 or len(unique) > 4:
        return http_error(400, "Provide 2 to 4 different hotels, e.g. ?hotels=a,b,c")

    db = get_db()
    hotels = []
    for k in unique:
        h = find_hotel(db, k)
        if not h:
            return http_error(404, f"Hotel not found: {k}")
        hotels.append(serialize_hotel(db, h))

    rows = [{
        "_id": h["_id"],
        "name": h["name"],
        "slug": h["slug"],
        "district": h["district"],
        "starRating": h["starRating"],
        "guestRating": h["guestRating"],
        "reviewCount": h["reviewCount"],
        "startingPrice": h["startingPrice"] or 0,
        "roomTypes": h["roomTypes"],
        "distanceFromCenterKm": h["distanceFromCenterKm"],
        "checkInTime": h["checkInTime"],
        "checkOutTime": h["checkOutTime"],
        "amenityCount": len(h["amenities"]),
    } for h in hotels]

    highlights = {
        "lowestPrice": min(rows, key=lambda r: r["startingPrice"])["slug"],
        "highestGuestRating": max(rows, key=lambda r: r["guestRating"])["slug"],
        "mostStars": max(rows, key=lambda r: r["starRating"])["slug"],
        "closestToCenter": min(rows, key=lambda r: r["distanceFromCenterKm"])["slug"],
        "mostAmenities": max(rows, key=lambda r: r["amenityCount"])["slug"],
    }

    all_amenities = sorted({a for h in hotels for a in h["amenities"]})
    amenity_matrix = {
        a: {h["slug"]: (a in h["amenities"]) for h in hotels}
        for a in all_amenities
    }
    common_amenities = [a for a in all_amenities if all(a in h["amenities"] for h in hotels)]

    return jsonify({
        "success": True,
        "compared": len(rows),
        "hotels": rows,
        "highlights": highlights,
        "commonAmenities": common_amenities,
        "amenityMatrix": amenity_matrix,
    })


# API 2.3 GET /api/hotels/:idOrSlug
@sadman_bp.route("/api/hotels/<id_or_slug>", methods=["GET"])
def get_hotel(id_or_slug):
    db = get_db()
    hotel = find_hotel(db, id_or_slug)
    if not hotel:
        return http_error(404, f"Hotel not found: {id_or_slug}")

    serialized = serialize_hotel(db, hotel)
    counts = db.execute(
        "SELECT category, COUNT(*) AS available FROM rooms WHERE hotel_id = ? AND status = 'available' GROUP BY category",
        (hotel["id"],),
    ).fetchall()

    availability = {r["type"]: 0 for r in serialized["roomTypes"]}
    for c in counts:
        availability[c["category"]] = c["available"]

    return jsonify({"success": True, "hotel": serialized, "availability": availability})


# API 2.4 POST /api/hotels (Register Hotel)
@sadman_bp.route("/api/hotels", methods=["POST"])
def create_hotel():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    if not name:
        return http_error(400, "name is required")

    district = str(data.get("district", "")).strip()
    address = str(data.get("address", "")).strip()
    star_rating = int(data.get("starRating", 3))
    amenities = json.dumps(data.get("amenities", []))
    distance = float(data.get("distanceFromCenterKm", 0))
    approval_status = data.get("approvalStatus", "pending")
    slug = str(data.get("slug") or slugify(name)).lower()
    room_types = data.get("roomTypes", [])

    if not district or not address:
        return http_error(400, "district and address are required")
    if not room_types:
        return http_error(400, "At least one room type is required")

    db = get_db()
    if db.execute("SELECT id FROM hotels WHERE slug = ?", (slug,)).fetchone():
        return http_error(409, f"Duplicate value for slug: {slug}")

    cur = db.execute(
        """INSERT INTO hotels (name, slug, district, address, star_rating, amenities,
                               distance_from_center_km, approval_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (name, slug, district, address, star_rating, amenities, distance, approval_status),
    )
    hotel_id = cur.lastrowid

    for idx, rt in enumerate(room_types, start=1):
        db.execute(
            """INSERT INTO rooms (hotel_id, room_number, category, price_per_night, capacity, floor, status)
               VALUES (?, ?, ?, ?, ?, 1, 'available')""",
            (hotel_id, f"R{idx:02d}", rt["type"], int(rt["pricePerNight"]), int(rt.get("capacity", 2))),
        )
    db.commit()

    created = db.execute("SELECT * FROM hotels WHERE id = ?", (hotel_id,)).fetchone()
    return jsonify({
        "success": True,
        "message": "Hotel registered",
        "hotel": serialize_hotel(db, created),
    }), 201


# API 2.5 PUT /api/hotels/:idOrSlug (Update / Approve / Reject Hotel)
@sadman_bp.route("/api/hotels/<id_or_slug>", methods=["PUT"])
def update_hotel(id_or_slug):
    db = get_db()
    hotel = find_hotel(db, id_or_slug)
    if not hotel:
        return http_error(404, f"Hotel not found: {id_or_slug}")

    data = request.get_json(silent=True) or {}
    updates = []
    params = []

    field_map = {
        "name": "name",
        "district": "district",
        "address": "address",
        "starRating": "star_rating",
        "guestRating": "guest_rating",
        "distanceFromCenterKm": "distance_from_center_km",
        "checkInTime": "check_in_time",
        "checkOutTime": "check_out_time",
        "approvalStatus": "approval_status",
    }
    for json_key, col in field_map.items():
        if json_key in data:
            if json_key == "approvalStatus" and data[json_key] not in APPROVAL_STATUSES:
                return http_error(400, f"approvalStatus must be one of: {', '.join(APPROVAL_STATUSES)}")
            updates.append(f"{col} = ?")
            params.append(data[json_key])

    if "amenities" in data:
        updates.append("amenities = ?")
        params.append(json.dumps(data["amenities"]))

    if updates:
        params.append(hotel["id"])
        db.execute(f"UPDATE hotels SET {', '.join(updates)} WHERE id = ?", params)
        db.commit()

    updated = db.execute("SELECT * FROM hotels WHERE id = ?", (hotel["id"],)).fetchone()
    return jsonify({
        "success": True,
        "message": "Hotel updated",
        "hotel": serialize_hotel(db, updated),
    })


# API 2.6 DELETE /api/hotels/:idOrSlug
@sadman_bp.route("/api/hotels/<id_or_slug>", methods=["DELETE"])
def delete_hotel(id_or_slug):
    db = get_db()
    hotel = find_hotel(db, id_or_slug)
    if not hotel:
        return http_error(404, f"Hotel not found: {id_or_slug}")

    in_house = db.execute(
        "SELECT COUNT(*) FROM bookings WHERE hotel_id = ? AND status = 'checked_in'",
        (hotel["id"],),
    ).fetchone()[0]
    if in_house > 0:
        return http_error(409, f"Cannot delete: {in_house} guest(s) currently checked in")

    rooms_removed = db.execute("SELECT COUNT(*) FROM rooms WHERE hotel_id = ?", (hotel["id"],)).fetchone()[0]
    db.execute("DELETE FROM rooms WHERE hotel_id = ?", (hotel["id"],))
    db.execute("UPDATE bookings SET status = 'cancelled' WHERE hotel_id = ? AND status = 'confirmed'", (hotel["id"],))
    db.execute("DELETE FROM hotels WHERE id = ?", (hotel["id"],))
    db.commit()

    return jsonify({
        "success": True,
        "message": f"{hotel['name']} deleted",
        "roomsRemoved": rooms_removed,
    })

@sadman_bp.route("/admin/hotel-approval", methods=["GET"])
def hotel_approval_portal():
    return render_template("hotel_approval.html")