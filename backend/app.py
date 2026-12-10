import json
import os
import smtplib
import sqlite3
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from functools import wraps

import jwt
from flask import Flask, g, jsonify, request
from flask_cors import CORS
from werkzeug.security import check_password_hash

from database import DB_PATH, init_db

app = Flask(__name__)
CORS(app)

JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-me")
STATUSES = {"pending": "Pending", "verified": "Verified", "rejected": "Rejected"}


# ------------------------------------------------------------------ helpers
def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def hotel_dict(row):
    d = dict(row)
    try:
        d["images"] = json.loads(d.get("images") or "[]")
    except ValueError:
        d["images"] = []
    return d


def error(message, code=400):
    return jsonify({"error": message}), code


def auth_required(*roles):
    """JWT check + optional role check (the 'Express authorization middleware' from the doc)."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            if not header.startswith("Bearer "):
                return error("Authentication required", 401)
            try:
                data = jwt.decode(header[7:], JWT_SECRET, algorithms=["HS256"])
            except jwt.PyJWTError:
                return error("Invalid or expired token", 401)
            if roles and data.get("role") not in roles:
                return error("You do not have permission to do this", 403)
            g.user = {"id": int(data["sub"]), "name": data["name"], "role": data["role"]}
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def page_args(default_size=6):
    try:
        page = max(int(request.args.get("page", 1)), 1)
        size = min(max(int(request.args.get("page_size", default_size)), 1), 50)
    except ValueError:
        page, size = 1, default_size
    return page, size


def send_status_email(hotel, approved, reason=None):
    """Sends via SMTP (e.g. Ethereal) when SMTP_HOST is set. Always keeps a copy in email_outbox."""
    if approved:
        subject = f"Your hotel '{hotel['hotel_name']}' has been approved"
        body = (f"Hello {hotel['owner_name']},\n\nGood news! Your hotel application "
                f"({hotel['id']}) was verified by the Tourism Board and is now visible to "
                f"travelers on GhurboDesh.\n\n- GhurboDesh Team")
    else:
        subject = f"Your hotel application '{hotel['hotel_name']}' was not approved"
        body = (f"Hello {hotel['owner_name']},\n\nUnfortunately your hotel application "
                f"({hotel['id']}) was not approved.\n\nReason: {reason}\n\n"
                f"Please fix the issue and submit again.\n\n- GhurboDesh Team")

    status = "logged"
    host = os.environ.get("SMTP_HOST")
    if host and hotel["email"]:
        try:
            msg = EmailMessage()
            msg["Subject"], msg["To"] = subject, hotel["email"]
            msg["From"] = os.environ.get("MAIL_FROM", "GhurboDesh <no-reply@ghurbodesh.test>")
            msg.set_content(body)
            with smtplib.SMTP(host, int(os.environ.get("SMTP_PORT", "587")), timeout=8) as smtp:
                smtp.starttls()
                if os.environ.get("SMTP_USER"):
                    smtp.login(os.environ["SMTP_USER"], os.environ.get("SMTP_PASS", ""))
                smtp.send_message(msg)
            status = "sent"
        except Exception as exc:  # never block the approval because email failed
            print("Email error:", exc)
            status = "failed"

    db = get_db()
    db.execute("INSERT INTO email_outbox (to_email, subject, body, status) VALUES (?,?,?,?)",
               (hotel["email"], subject, body, status))
    db.commit()
    print(f"[email:{status}] to={hotel['email']} subject={subject}")
    return status


@app.route("/api/health")
def health():
    return jsonify({"status": "ok"})


# --------------------------------------------------------------------- auth
@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = get_db().execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    if not user or not check_password_hash(user["password_hash"], password):
        return error("Invalid email or password", 401)
    token = jwt.encode(
        {"sub": str(user["id"]), "name": user["name"], "role": user["role"],
         "exp": datetime.now(timezone.utc) + timedelta(hours=8)},
        JWT_SECRET, algorithm="HS256")
    return jsonify({"token": token,
                    "user": {"id": user["id"], "name": user["name"], "email": user["email"],
                             "role": user["role"]}})


@app.route("/api/auth/me")
@auth_required()
def me():
    return jsonify(g.user)


# ======================================================================
# Feature 1: Dashboard & View Applications  (admin only)
# ======================================================================
@app.route("/api/dashboard/stats", methods=["GET"])
@auth_required("admin")
def get_stats():
    db = get_db()

    def count(status=None):
        if status:
            return db.execute("SELECT COUNT(*) FROM hotels WHERE status=?", (status,)).fetchone()[0]
        return db.execute("SELECT COUNT(*) FROM hotels").fetchone()[0]

    return jsonify({"total_hotels": count(), "pending": count("Pending"),
                    "verified": count("Verified"), "rejected": count("Rejected")})


def query_hotels(status=None):
    q = (request.args.get("q") or "").strip()
    page, size = page_args()
    where, params = [], []
    if status:
        where.append("status=?")
        params.append(status)
    if q:
        like = f"%{q}%"
        where.append("(hotel_name LIKE ? OR owner_name LIKE ? OR location LIKE ? OR id LIKE ?)")
        params += [like] * 4
    clause = ("WHERE " + " AND ".join(where)) if where else ""
    db = get_db()
    total = db.execute(f"SELECT COUNT(*) FROM hotels {clause}", params).fetchone()[0]
    rows = db.execute(
        f"SELECT * FROM hotels {clause} ORDER BY submitted_on DESC, id DESC LIMIT ? OFFSET ?",
        params + [size, (page - 1) * size]).fetchall()
    return jsonify({"items": [hotel_dict(r) for r in rows], "total": total,
                    "page": page, "page_size": size,
                    "pages": max((total + size - 1) // size, 1)})


@app.route("/api/hotels", methods=["GET"])
@auth_required("admin")
def get_hotels():
    raw = request.args.get("status")
    status = None
    if raw:
        status = STATUSES.get(raw.strip().lower())
        if not status:
            return error("status must be Pending, Verified or Rejected")
    return query_hotels(status)


@app.route("/api/admin/pending-hotels", methods=["GET"])
@auth_required("admin")
def pending_hotels():
    return query_hotels("Pending")


@app.route("/api/hotels/<string:hotel_id>", methods=["GET"])
@auth_required("admin")
def get_hotel_details(hotel_id):
    hotel = get_db().execute("SELECT * FROM hotels WHERE id=?", (hotel_id,)).fetchone()
    if not hotel:
        return error("Hotel not found", 404)
    return jsonify(hotel_dict(hotel))


# ======================================================================
# Feature 2: Approve & Reject Applications  (admin only)
# ======================================================================
def decide(hotel_id, approved, reason=None):
    db = get_db()
    hotel = db.execute("SELECT * FROM hotels WHERE id=?", (hotel_id,)).fetchone()
    if not hotel:
        return error("Hotel not found", 404)
    if hotel["status"] != "Pending":
        return error(f"Hotel is already {hotel['status']}")

    new_status = "Verified" if approved else "Rejected"
    db.execute("UPDATE hotels SET status=?, reject_reason=?, decided_on=? WHERE id=?",
               (new_status, None if approved else reason,
                datetime.now(timezone.utc).strftime("%Y-%m-%d"), hotel_id))
    db.execute("INSERT INTO audit_log (hotel_id, action, admin_name, reason) VALUES (?,?,?,?)",
               (hotel_id, "approved" if approved else "rejected", g.user["name"], reason))
    db.commit()
    email_status = send_status_email(hotel, approved, reason)
    return jsonify({"message": f"Hotel {hotel_id} {'approved' if approved else 'rejected'} successfully!",
                    "status": new_status, "reason": reason, "email": email_status})


@app.route("/api/hotels/<string:hotel_id>/approve", methods=["PUT", "PATCH"])
@auth_required("admin")
def approve_hotel(hotel_id):
    return decide(hotel_id, True)


@app.route("/api/hotels/<string:hotel_id>/reject", methods=["PUT", "PATCH"])
@auth_required("admin")
def reject_hotel(hotel_id):
    data = request.get_json(silent=True) or {}
    reason = (data.get("reason") or "").strip()
    if not reason:
        return error("Rejection reason is required")
    if len(reason) > 500:
        return error("Reason must be 500 characters or fewer")
    return decide(hotel_id, False, reason)


@app.route("/api/audit-log", methods=["GET"])
@auth_required("admin")
def audit_log():
    rows = get_db().execute("SELECT * FROM audit_log ORDER BY id DESC LIMIT 100").fetchall()
    return jsonify([dict(r) for r in rows])


# ======================================================================
# Feature 3: Wishlist & Destination Planner  (traveler)
# ======================================================================
@app.route("/api/explore/hotels", methods=["GET"])
@auth_required("traveler")
def explore_hotels():
    # Only verified hotels are ever public (admin approval workflow).
    q = (request.args.get("q") or "").strip()
    sql = "SELECT * FROM hotels WHERE status='Verified'"
    params = []
    if q:
        sql += " AND (hotel_name LIKE ? OR location LIKE ?)"
        params += [f"%{q}%"] * 2
    rows = get_db().execute(sql + " ORDER BY rating DESC, hotel_name", params).fetchall()
    fields = ("id", "hotel_name", "location", "price_from", "rating", "images")
    return jsonify([{k: hotel_dict(r)[k] for k in fields} for r in rows])


@app.route("/api/explore/sites", methods=["GET"])
@auth_required("traveler")
def explore_sites():
    q = (request.args.get("q") or "").strip()
    sql, params = "SELECT * FROM heritage_sites", []
    if q:
        sql += " WHERE name LIKE ? OR district LIKE ?"
        params = [f"%{q}%"] * 2
    rows = get_db().execute(sql + " ORDER BY name", params).fetchall()
    return jsonify([dict(r) for r in rows])


@app.route("/api/wishlist", methods=["GET"])
@auth_required("traveler")
def get_wishlist():
    db = get_db()
    uid = g.user["id"]
    hotels = db.execute(
        """SELECT w.item_type, w.item_id, w.created_at AS saved_at, h.hotel_name AS name,
                  h.location AS district, h.price_from, h.rating, h.images
           FROM wishlist w JOIN hotels h
             ON w.item_type='hotel' AND h.id=w.item_id AND h.status='Verified'
           WHERE w.user_id=?""", (uid,)).fetchall()
    sites = db.execute(
        """SELECT w.item_type, w.item_id, w.created_at AS saved_at, s.name,
                  s.district, s.category, s.description
           FROM wishlist w JOIN heritage_sites s ON w.item_type='site' AND s.id=w.item_id
           WHERE w.user_id=?""", (uid,)).fetchall()
    items = []
    for r in hotels:
        d = dict(r)
        d["images"] = json.loads(d["images"] or "[]")
        items.append(d)
    items += [dict(r) for r in sites]
    items.sort(key=lambda i: (i["saved_at"], i["item_id"]), reverse=True)
    return jsonify({"items": items, "count": len(items)})


@app.route("/api/wishlist", methods=["POST"])
@auth_required("traveler")
def add_to_wishlist():
    data = request.get_json(silent=True) or {}
    item_type, item_id = data.get("item_type"), data.get("item_id")
    if item_type not in ("hotel", "site") or not item_id:
        return error("item_type ('hotel' or 'site') and item_id are required")
    db = get_db()
    if item_type == "hotel":
        found = db.execute("SELECT 1 FROM hotels WHERE id=? AND status='Verified'", (item_id,)).fetchone()
    else:
        found = db.execute("SELECT 1 FROM heritage_sites WHERE id=?", (item_id,)).fetchone()
    if not found:
        return error("Item not found", 404)
    db.execute("INSERT OR IGNORE INTO wishlist (user_id, item_type, item_id) VALUES (?,?,?)",
               (g.user["id"], item_type, item_id))
    db.commit()
    return jsonify({"message": "Saved to wishlist"}), 201


@app.route("/api/wishlist/<string:item_type>/<string:item_id>", methods=["DELETE"])
@auth_required("traveler")
def remove_from_wishlist(item_type, item_id):
    db = get_db()
    db.execute("DELETE FROM wishlist WHERE user_id=? AND item_type=? AND item_id=?",
               (g.user["id"], item_type, item_id))
    db.commit()
    return jsonify({"message": "Removed from wishlist"})


init_db()

if __name__ == "__main__":
    app.run(port=1391, debug=True)
