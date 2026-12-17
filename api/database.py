"""The MongoDB connection, plus small helpers for ids, dates and turning documents into JSON."""
import math
import re
from datetime import datetime, timedelta, timezone

from bson import ObjectId
from pymongo import ASCENDING, MongoClient

# Collection names (the same names the database has always used)
HOTELS, ROOMS, BOOKINGS, AUDIT_LOGS, USERS = "hotels", "rooms", "bookings", "auditlogs", "users"
PAYMENTS, REVIEWS, ROOM_LISTINGS, SOUVENIRS = "payments", "reviews", "roomlistings", "souvenirs"
CARTS, HERITAGE_SITES, WISHLISTS, EMAILS = "carts", "heritagesites", "wishlists", "emails"

_client = None
_database = None


class _Db:
    """`db.hotels`, `db.bookings`, ... once connect() has run."""

    def __getattr__(self, name):
        if _database is None:
            raise RuntimeError("The database is not connected yet")
        return _database[name]

    def __getitem__(self, name):
        return self.__getattr__(name)


db = _Db()


def connect(uri, timeout_ms=10000):
    global _client, _database
    _client = MongoClient(uri, tz_aware=True, serverSelectionTimeoutMS=timeout_ms)
    _client.admin.command("ping")
    _database = _client.get_default_database("ghurbodesh")
    return _database


def ensure_indexes():
    """Unique fields and lookups. Safe to run every start."""
    indexes = [
        (USERS, [("email", ASCENDING)], {"unique": True}),
        (HOTELS, [("slug", ASCENDING)], {"unique": True}),
        (HOTELS, [("applicationId", ASCENDING)], {"unique": True, "sparse": True}),
        (BOOKINGS, [("bookingRef", ASCENDING)], {"unique": True}),
        (BOOKINGS, [("confirmationCode", ASCENDING)], {"unique": True}),
        (BOOKINGS, [("user", ASCENDING)], {}),
        (ROOMS, [("hotel", ASCENDING), ("roomNumber", ASCENDING)], {"unique": True}),
        (PAYMENTS, [("transactionId", ASCENDING)], {"unique": True}),
        (PAYMENTS, [("invoiceNo", ASCENDING)], {"unique": True, "sparse": True}),
        (REVIEWS, [("booking", ASCENDING)], {"unique": True}),
        (REVIEWS, [("hotel", ASCENDING)], {}),
        (ROOM_LISTINGS, [("hotel", ASCENDING)], {}),
        (CARTS, [("user", ASCENDING)], {"unique": True}),
        (HERITAGE_SITES, [("code", ASCENDING)], {"unique": True}),
        (HERITAGE_SITES, [("slug", ASCENDING)], {"unique": True}),
        (WISHLISTS, [("user", ASCENDING)], {"unique": True}),
        (EMAILS, [("to", ASCENDING), ("createdAt", ASCENDING)], {}),
    ]
    # Payment integrity safeguards.
    payment_indexes = [
        (
            PAYMENTS,
            [("booking", ASCENDING)],
            {
                "name": "unique_successful_booking_payment",
                "unique": True,
                "partialFilterExpression": {"status": "success"}
            }
        ),
        (
            PAYMENTS,
            [("stripePaymentIntent", ASCENDING)],
            {
                "name": "unique_hotel_stripe_intent",
                "unique": True,
                "partialFilterExpression": {
                    "stripePaymentIntent": {"$type": "string"}
                }
            }
        ),
        (
            "souvenirorders",
            [("stripePaymentIntent", ASCENDING)],
            {
                "name": "unique_souvenir_stripe_intent",
                "unique": True,
                "partialFilterExpression": {
                    "stripePaymentIntent": {"$type": "string"}
                }
            }
        )
    ]

    payment_indexes.append((
        "souvenirorders",
        [("user", ASCENDING)],
        {
            "name": "unique_active_souvenir_checkout",
            "unique": True,
            "partialFilterExpression": {
                "paymentStatus": {
                    "$in": [
                        "pending",
                        "processing",
                        "paid_needs_attention"
                    ]
                }
            }
        }
    ))

    for collection, keys, options in payment_indexes:
        _database[collection].create_index(keys, **options)

    for collection, keys, options in indexes:
        try:
            _database[collection].create_index(keys, **options)
        except Exception:  # an index with the same keys already exists: keep it
            pass

    db["roomlistings"].create_index(
        [("hotel", 1), ("inventoryType", 1)],
        unique=True,
        partialFilterExpression={
            "inventoryType": {"$gt": ""}
        },
        name="unique_hotel_listing_inventory"
    )


# ---- ids ----
def is_object_id(value):
    return isinstance(value, ObjectId) or (isinstance(value, str) and re.fullmatch(r"[0-9a-fA-F]{24}", value) is not None)


def oid(value):
    return value if isinstance(value, ObjectId) else ObjectId(str(value))


# ---- dates (stored in UTC, with millisecond precision like JavaScript) ----
DHAKA = timezone(timedelta(hours=6))  # Bangladesh time, no daylight saving
DAY = timedelta(days=1)


def now():
    t = datetime.now(timezone.utc)
    return t.replace(microsecond=t.microsecond // 1000 * 1000)


def iso(t):
    """2026-12-12T18:00:00.000Z, the format the website expects."""
    t = t.astimezone(timezone.utc)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + f"{t.microsecond // 1000:03d}Z"


def dhaka_date(t):
    """The calendar day in Bangladesh, as YYYY-MM-DD."""
    return t.astimezone(DHAKA).strftime("%Y-%m-%d")


# ---- JSON ----
class _Unset:
    """A value that is left out of the JSON (like `undefined` in JavaScript)."""

    def __repr__(self):
        return "UNSET"


UNSET = _Unset()


def plain(value):
    """Turns documents into JSON-ready values: ids become strings, dates ISO text, 9500.0 becomes 9500."""
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items() if v is not UNSET}
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value if v is not UNSET]
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        return iso(value if value.tzinfo else value.replace(tzinfo=timezone.utc))
    if isinstance(value, float):
        if math.isnan(value) or math.isinf(value):
            return None
        return int(value) if value.is_integer() else value
    return value


def by_id(docs):
    """{ "<id>": doc } for quick lookups."""
    return {str(d["_id"]): d for d in docs}


def populate(docs, field, collection, fields=None):
    """Replaces the id in doc[field] with that document (only `fields` of it), like Mongoose's populate().

    Works on one document or a list. A missing document becomes None.
    """
    many = isinstance(docs, list)
    items = docs if many else [docs]
    ids = list({d[field] for d in items if d and isinstance(d.get(field), ObjectId)})
    if ids:
        projection = {f: 1 for f in fields} if fields else None
        found = by_id(db[collection].find({"_id": {"$in": ids}}, projection))
        for d in items:
            if d and isinstance(d.get(field), ObjectId):
                d[field] = found.get(str(d[field]))
    return docs


def escape_regex(text):
    return re.sub(r"[.*+?^${}()|\[\]\\]", lambda m: "\\" + m.group(0), text)


def contains(text):
    """Case-insensitive "contains" filter."""
    return {"$regex": escape_regex(text), "$options": "i"}


def equals_ignoring_case(text):
    return {"$regex": f"^{escape_regex(text)}$", "$options": "i"}
