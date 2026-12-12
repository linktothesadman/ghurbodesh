"""reviews: verified guest reviews, one per completed (checked-out) booking.

Fields: booking, hotel, user, rating (whole number 1-5), comment (up to 1000 characters).
"""
import math

from database import HOTELS, REVIEWS, db


def refresh_hotel_rating(hotel_id):
    """Recalculates the hotel's verified rating after a review is added."""
    result = list(db[REVIEWS].aggregate([
        {"$match": {"hotel": hotel_id}},
        {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ]))
    rating = round_half_up(result[0]["avg"], 1) if result else 0
    count = result[0]["count"] if result else 0
    db[HOTELS].update_one({"_id": hotel_id}, {"$set": {"verifiedRating": rating, "verifiedReviewCount": count}})
    return {"averageRating": rating, "totalReviews": count}


def round_half_up(value, digits=0):
    """Rounds like JavaScript's Math.round (2.25 -> 2.3), not Python's round (2.25 -> 2.2)."""
    factor = 10 ** digits
    result = math.floor(value * factor + 0.5) / factor
    return int(result) if digits == 0 else result
