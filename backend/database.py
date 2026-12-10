"""Creates (and safely migrates) the SQLite database and inserts demo data.

Run `python database.py` any time - it is idempotent and never wipes your data.
`app.py` also calls init_db() on startup, so running this file is optional.
"""
import json
import os
import sqlite3

from werkzeug.security import generate_password_hash

DB_PATH = os.environ.get("DB_PATH") or os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "hotel_portal.db"
)

# Columns added on top of the original (id, hotel_name, owner_name, location, status, reject_reason)
EXTRA_HOTEL_COLUMNS = {
    "submitted_on": "TEXT",
    "address": "TEXT",
    "phone": "TEXT",
    "email": "TEXT",
    "license_no": "TEXT",
    "license_valid_until": "TEXT",
    "license_file": "TEXT",
    "images": "TEXT",  # JSON list of image URLs
    "price_from": "INTEGER",
    "rating": "REAL",
    "decided_on": "TEXT",
}


def _hotel(id_, name, owner, location, status, reason, submitted, address, phone, email,
           price=None, rating=None, images=None):
    return {
        "id": id_, "hotel_name": name, "owner_name": owner, "location": location,
        "status": status, "reject_reason": reason, "submitted_on": submitted,
        "address": address, "phone": phone, "email": email,
        "license_no": f"TL-2026-{id_[-4:]}", "license_valid_until": "2027-06-30",
        "license_file": "trade-license.pdf", "images": json.dumps(images or []),
        "price_from": price, "rating": rating,
    }


HOTELS = [
    _hotel("GD-0121", "Hotel Shanti Nibash", "Rahim Uddin", "Cox's Bazar", "Pending", None,
           "2026-11-10", "24, Marine Drive Road, Cox's Bazar, Bangladesh", "+880 1711-234567",
           "rahim.uddin@example.com",
           images=["/images/shanti-exterior.jpg", "/images/shanti-room.jpg"]),
    _hotel("GD-0120", "Meghna Riverside Hotel", "Farhana Islam", "Chandpur", "Pending", None,
           "2026-11-09", "Launch Ghat Road, Chandpur Sadar, Chandpur", "+880 1712-345678",
           "farhana.islam@example.com"),
    _hotel("GD-0119", "Paharika Hill Retreat", "Tanvir Ahmed", "Bandarban", "Pending", None,
           "2026-11-09", "Meghla Road, Bandarban Sadar, Bandarban", "+880 1713-456789",
           "tanvir.ahmed@example.com"),
    _hotel("GD-0118", "Surma Garden Hotel", "Nadia Akter", "Sylhet", "Verified", None,
           "2026-11-05", "Zindabazar, Sylhet Sadar, Sylhet", "+880 1714-567890",
           "nadia.akter@example.com", 4500, 4.5),
    _hotel("GD-0117", "Bay Breeze Inn", "Kamal Hossain", "Chattogram", "Pending", None,
           "2026-11-08", "Patenga Sea Beach Road, Chattogram", "+880 1715-678901",
           "kamal.hossain@example.com"),
    _hotel("GD-0116", "Padma View Hotel", "Shahidul Alam", "Rajshahi", "Rejected",
           "Trade license is unclear. Please upload a readable copy.",
           "2026-11-04", "Padma Garden Road, Rajshahi", "+880 1716-789012",
           "shahidul.alam@example.com"),
    _hotel("GD-0115", "Tea Valley Lodge", "Sadia Rahman", "Sreemangal", "Pending", None,
           "2026-11-07", "Lawachara Road, Sreemangal, Moulvibazar", "+880 1717-890123",
           "sadia.rahman@example.com"),
    _hotel("GD-0114", "Green Bengal Suites", "Imran Hasan", "Dhaka", "Pending", None,
           "2026-11-06", "House 12, Road 5, Dhanmondi, Dhaka", "+880 1718-901234",
           "imran.hasan@example.com"),
    # Already verified partners (these show up for travelers on the Explore page)
    _hotel("GD-0113", "Hill View Resort", "Rafiq Chowdhury", "Bandarban", "Verified", None,
           "2026-10-20", "Nilgiri Road, Bandarban", "+880 1719-012345",
           "rafiq.chowdhury@example.com", 6100, 4.7),
    _hotel("GD-0112", "Ratargul Retreat", "Mizanur Rahman", "Sylhet", "Verified", None,
           "2026-10-18", "Gowainghat, Sylhet", "+880 1720-123456",
           "mizanur.rahman@example.com", 3900, 4.1),
    _hotel("GD-0111", "Sundarban Eco Lodge", "Anwar Hossain", "Khulna", "Verified", None,
           "2026-10-15", "Mongla Port Road, Bagerhat", "+880 1721-234567",
           "anwar.hossain@example.com", 5200, 4.3),
    _hotel("GD-0110", "Sea Pearl Resort", "Shirin Akter", "Cox's Bazar", "Verified", None,
           "2026-10-10", "Kolatoli Beach Road, Cox's Bazar", "+880 1722-345678",
           "shirin.akter@example.com", 7800, 4.6),
]

HERITAGE_SITES = [
    ("HS-01", "Lalbagh Fort", "Dhaka", "Mughal fort",
     "17th-century Mughal fort complex in old Dhaka with a mosque, tomb and gardens."),
    ("HS-02", "Ahsan Manzil", "Dhaka", "Palace museum",
     "The pink riverside palace of the Nawabs of Dhaka, now a national museum."),
    ("HS-03", "Sixty Dome Mosque", "Bagerhat", "UNESCO World Heritage",
     "15th-century mosque city of Khan Jahan Ali, a UNESCO World Heritage Site."),
    ("HS-04", "Paharpur Buddhist Vihara", "Naogaon", "UNESCO World Heritage",
     "Ruins of a large 8th-century Buddhist monastery, a UNESCO World Heritage Site."),
    ("HS-05", "Kantajew Temple", "Dinajpur", "Terracotta temple",
     "18th-century Hindu temple famous for its detailed terracotta panels."),
    ("HS-06", "Mainamati Ruins", "Cumilla", "Archaeological site",
     "Buddhist-era monasteries and mounds scattered across the Lalmai hills."),
]


def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    c.execute("""
        CREATE TABLE IF NOT EXISTS hotels (
            id TEXT PRIMARY KEY,
            hotel_name TEXT,
            owner_name TEXT,
            location TEXT,
            status TEXT,
            reject_reason TEXT
        )""")
    existing = {row[1] for row in c.execute("PRAGMA table_info(hotels)")}
    for col, ddl in EXTRA_HOTEL_COLUMNS.items():
        if col not in existing:
            c.execute(f"ALTER TABLE hotels ADD COLUMN {col} {ddl}")

    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL
        )""")
    c.execute("""
        CREATE TABLE IF NOT EXISTS audit_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hotel_id TEXT NOT NULL,
            action TEXT NOT NULL,
            admin_name TEXT,
            reason TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )""")
    c.execute("""
        CREATE TABLE IF NOT EXISTS email_outbox (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            to_email TEXT,
            subject TEXT,
            body TEXT,
            status TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )""")
    c.execute("""
        CREATE TABLE IF NOT EXISTS heritage_sites (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            district TEXT,
            category TEXT,
            description TEXT
        )""")
    c.execute("""
        CREATE TABLE IF NOT EXISTS wishlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            item_type TEXT NOT NULL CHECK (item_type IN ('hotel', 'site')),
            item_id TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (user_id, item_type, item_id)
        )""")

    # ---- demo data (only fills rows that have not been filled before) ----
    for h in HOTELS:
        c.execute("INSERT OR IGNORE INTO hotels (id) VALUES (?)", (h["id"],))
        c.execute(
            """UPDATE hotels SET hotel_name=:hotel_name, owner_name=:owner_name, location=:location,
                   status=:status, reject_reason=:reject_reason, submitted_on=:submitted_on,
                   address=:address, phone=:phone, email=:email, license_no=:license_no,
                   license_valid_until=:license_valid_until, license_file=:license_file,
                   images=:images, price_from=:price_from, rating=:rating
               WHERE id=:id AND submitted_on IS NULL""", h)

    c.executemany("INSERT OR IGNORE INTO heritage_sites VALUES (?,?,?,?,?)", HERITAGE_SITES)

    users = [
        ("Nusrat Jahan", "admin@ghurbodesh.com", "admin123", "admin"),
        ("Demo Traveler", "traveler@ghurbodesh.com", "traveler123", "traveler"),
    ]
    for name, email, pw, role in users:
        c.execute("INSERT OR IGNORE INTO users (name, email, password_hash, role) VALUES (?,?,?,?)",
                  (name, email, generate_password_hash(pw), role))

    conn.commit()
    conn.close()


if __name__ == "__main__":
    init_db()
    print(f"Success: database ready at {DB_PATH}")
    print("Admin login    : admin@ghurbodesh.com / admin123")
    print("Traveler login : traveler@ghurbodesh.com / traveler123")
