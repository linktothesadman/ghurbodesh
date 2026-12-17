"""Verified Guest Review System: only guests whose stay is complete (checked out) can review, once per booking.

    GET  /api/hotels/:idOrSlug/reviews?page=1&limit=3
    GET  /api/hotels/:idOrSlug/rating-summary
    GET  /api/bookings/:bookingId/review-eligibility
    POST /api/reviews   { bookingId, rating: 1-5, comment }
"""
import math

from bson import ObjectId
from flask import Blueprint, g
from pymongo import DESCENDING

from auth import require_user
from database import BOOKINGS, REVIEWS, USERS, db, now, populate
from errors import ApiError
from helpers import arg, body, find_hotel, find_own_booking, reply
from models.review import refresh_hotel_rating, round_half_up

bp = Blueprint("reviews", __name__)


def eligibility(booking, already_reviewed):
    if booking["status"] != "checked_out":
        return {"eligible": False, "reason": "Only guests with a completed stay can review"}
    if already_reviewed:
        return {"eligible": False, "reason": "You have already reviewed this stay"}
    return {"eligible": True, "reason": "Checked out – review pending"}


def _whole(text):
    """A whole number from the query string, or None."""
    try:
        n = float(text)
    except ValueError:
        return None
    return int(n) if n.is_integer() else None


def list_reviews(id_or_slug):
    hotel = find_hotel(id_or_slug)

    if hotel.get("approvalStatus") != "approved":
        raise ApiError(404, "Hotel not found")
    page = _whole(arg("page") or "1")
    limit = _whole(arg("limit") or arg("per_page") or "3")
    if page is None or page < 1 or limit is None or limit < 1 or limit > 50:
        raise ApiError(400, "page must be 1 or more and limit between 1 and 50")
    total = db[REVIEWS].count_documents({"hotel": hotel["_id"]})
    reviews = list(db[REVIEWS].find({"hotel": hotel["_id"]}).sort([("createdAt", DESCENDING), ("_id", DESCENDING)]).skip((page - 1) * limit).limit(limit))
    populate(reviews, "user", USERS, ["name"])
    populate(reviews, "booking", BOOKINGS, ["roomType", "checkInDate", "checkOutDate"])
    pages = max(1, math.ceil(total / limit))
    return reply(
        hotel={"_id": hotel["_id"], "name": hotel["name"], "slug": hotel["slug"]},
        reviews=[{
            "_id": r["_id"],
            "guestName": (r.get("user") or {}).get("name") or "Guest",
            "rating": r["rating"],
            "comment": r["comment"],
            "roomType": (r.get("booking") or {}).get("roomType"),
            "stayedOn": (r.get("booking") or {}).get("checkInDate"),
            "createdAt": r.get("createdAt"),
        } for r in reviews],
        pagination={"page": page, "limit": limit, "total": total, "pages": pages, "hasPrev": page > 1, "hasNext": page < pages},
    )


def rating_summary(id_or_slug):
    hotel = find_hotel(id_or_slug)

    if hotel.get("approvalStatus") != "approved":
        raise ApiError(404, "Hotel not found")
    counts = db[REVIEWS].aggregate([{"$match": {"hotel": hotel["_id"]}}, {"$group": {"_id": "$rating", "count": {"$sum": 1}}}])
    distribution = {str(stars): 0 for stars in range(1, 6)}
    for c in counts:
        distribution[str(int(c["_id"]))] = c["count"]
    total = sum(distribution.values())
    average = round_half_up(sum(int(stars) * n for stars, n in distribution.items()) / total, 1) if total else 0
    return reply(hotel={"_id": hotel["_id"], "name": hotel["name"], "slug": hotel["slug"], "district": hotel["district"]},
                 averageRating=average, totalReviews=total, distribution=distribution)


@require_user
def review_eligibility(booking_id):
    booking = find_own_booking(booking_id, g.user)
    already = db[REVIEWS].find_one({"booking": booking["_id"]}, {"_id": 1}) is not None
    hotel = booking.get("hotel") or {}
    return reply(**eligibility(booking, already), booking={
        "_id": booking["_id"], "bookingRef": booking["bookingRef"],
        "hotel": {"_id": hotel.get("_id"), "name": hotel.get("name"), "slug": hotel.get("slug")},
        "roomType": booking["roomType"], "checkInDate": booking["checkInDate"], "checkOutDate": booking["checkOutDate"], "status": booking["status"],
    })


@bp.post("")
@require_user
def create_review():
    data = body()
    rating, comment = data.get("rating"), data.get("comment")
    if isinstance(rating, bool) or not isinstance(rating, (int, float)) or rating != int(rating) or not 1 <= rating <= 5:
        raise ApiError(400, "rating must be a whole number from 1 to 5")
    if not isinstance(comment, str) or not comment.strip():
        raise ApiError(400, "comment is required")
    if len(comment.strip()) > 1000:
        raise ApiError(400, "comment must be 1000 characters or fewer")

    booking_id = data.get("bookingId") if data.get("bookingId") is not None else data.get("booking_id")
    booking = find_own_booking(booking_id, g.user)
    if booking["status"] != "checked_out":
        raise ApiError(403, "Only guests with a completed stay (checked out) can review")
    if db[REVIEWS].find_one({"booking": booking["_id"]}, {"_id": 1}):
        raise ApiError(409, "You have already reviewed this stay")

    t = now()
    review = {"_id": ObjectId(), "booking": booking["_id"], "hotel": booking["hotel"]["_id"], "user": g.user["_id"],
              "rating": int(rating), "comment": comment.strip(), "createdAt": t, "updatedAt": t}
    db[REVIEWS].insert_one(review)
    hotel_rating = refresh_hotel_rating(booking["hotel"]["_id"])
    return reply(201, message="Thank you for your review", review=review, hotelRating=hotel_rating)
