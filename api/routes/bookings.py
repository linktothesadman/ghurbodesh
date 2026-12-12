"""A traveller's own bookings.   /api/bookings (signed in)"""
from flask import Blueprint, g

from database import BOOKINGS, HOTELS, PAYMENTS, REVIEWS, ROOMS, UNSET, db, populate
from models import booking as booking_model
from models.booking import DONE
from helpers import reply
from routes.reviews import review_eligibility

bp = Blueprint("bookings", __name__)


@bp.get("/mine")
def my_bookings():
    """GET /api/bookings/mine   The signed-in traveller's trips, with what they can do next (pay, review)."""
    user = g.user
    every = list(db[BOOKINGS].find({"user": user["_id"]}).sort("checkInDate", 1))
    populate(every, "hotel", HOTELS, ["name", "slug", "district", "address"])
    populate(every, "room", ROOMS, ["roomNumber"])
    # upcoming and current stays first (soonest first), then past ones (most recent first)
    bookings = [b for b in every if b["status"] not in DONE] + [b for b in reversed(every) if b["status"] in DONE]
    ids = [b["_id"] for b in bookings]
    paid = {str(p["booking"]): p for p in db[PAYMENTS].find({"booking": {"$in": ids}, "status": "success"}, {"booking": 1, "transactionId": 1, "invoiceNo": 1})}
    reviewed = {str(r["booking"]): r for r in db[REVIEWS].find({"booking": {"$in": ids}}, {"booking": 1, "rating": 1})}

    trips = []
    for b in bookings:
        key = str(b["_id"])
        payment = paid.get(key) or {}
        trips.append({
            **booking_model.to_json(b),
            "transactionId": payment.get("transactionId", UNSET),
            "invoiceNo": payment.get("invoiceNo", UNSET),
            "review": reviewed.get(key),
            "canPay": b.get("paymentStatus") == "unpaid" and b["status"] != "cancelled",
            "canReview": b["status"] == "checked_out" and key not in reviewed,
        })
    return reply(user={"_id": user["_id"], "name": user["name"], "email": user["email"]}, bookings=trips)


# GET /api/bookings/:bookingId/review-eligibility
bp.get("/<booking_id>/review-eligibility")(review_eligibility)
