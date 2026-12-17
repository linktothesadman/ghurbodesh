"""Persistent hotel cancellation and refund processing."""

from database import BOOKINGS, PAYMENTS, HOTELS, db, now
from errors import ApiError
from services.cancellation import cancellation_quote
from services.stripe_refund import refund_booking_payment


def prepare_cancellation(booking_id, user_id):

    booking = db[BOOKINGS].find_one({
        "_id": booking_id,
        "user": user_id
    })

    if not booking:
        raise ApiError(404, "Booking not found")

    if booking.get("paidAtDesk"):
        raise ApiError(409, "This booking was paid at the hotel. Ask the hotel's front desk to cancel it.")

    if booking.get("cancellationPending"):
        raise ApiError(
            409,
            "Cancellation requires verification. Contact support."
        )

    hotel = db[HOTELS].find_one({
        "_id": booking["hotel"]
    })

    if not hotel:
        raise ApiError(409, "Hotel information unavailable")

    payment = db[PAYMENTS].find_one({
        "booking": booking_id,
        "status": "success"
    })

    quote = cancellation_quote(
        {**booking, "hotel": hotel},
        payment
    )

    return booking, payment, quote


def process_cancellation(booking_id, user_id, expected_refund):

    booking, payment, quote = prepare_cancellation(
        booking_id, user_id
    )

    if (
        type(expected_refund) is not int
        or expected_refund != quote["refundMinor"]
    ):
        raise ApiError(
            409,
            "Refund quote changed. Review the cancellation again."
        )

    condition = {
        "_id": booking_id,
        "user": user_id,
        "status": "confirmed",
        "paymentStatus": booking["paymentStatus"],
        "cancellationPending": {"$ne": True},
        "cancellation": {"$exists": False},
        "room": None
    }

    if booking["paymentStatus"] == "unpaid":
        condition["stripeLock"] = {"$exists": False}

    record = {
        **quote,
        "state": "processing",
        "requestedAt": now(),
        "paymentId": payment["_id"] if payment else None
    }

    claimed = db[BOOKINGS].update_one(
        condition,
        {
            "$set": {
                "cancellationPending": True,
                "cancellation": record,
                "updatedAt": now()
            },
            "$unset": {"otpExpiresAt": 1}
        }
    )

    if claimed.modified_count != 1:
        raise ApiError(
            409,
            "Booking changed. Reload and try again."
        )

    try:
        if quote["refundMinor"] > 0:
            refund = refund_booking_payment(
                payment,
                booking_id,
                quote["refundMinor"]
            )
        else:
            refund = {
                "refundStatus": "not_required",
                "refundAmount": 0,
                "stripeRefundId": None
            }

        record.update(refund)

        if refund["refundStatus"] not in (
            "succeeded", "not_required"
        ):
            raise ApiError(
                409,
                "Refund is awaiting verification"
            )

        record["state"] = "completed"
        record["completedAt"] = now()

        if payment:
            updated = db[PAYMENTS].update_one(
                {
                    "_id": payment["_id"],
                    "booking": booking_id,
                    "status": "success"
                },
                {"$set": {
                    "refund": record,
                    "updatedAt": now()
                }}
            )

            if updated.matched_count != 1:
                raise ApiError(
                    409,
                    "Payment record requires reconciliation"
                )

        finished = db[BOOKINGS].update_one(
            {
                "_id": booking_id,
                "status": "confirmed",
                "cancellationPending": True
            },
            {
                "$set": {
                    "status": "cancelled",
                    "cancelledAt": now(),
                    "updatedAt": now(),
                    "cancellationPending": False,
                    "cancellation": record
                },
                "$unset": {"otpExpiresAt": 1}
            }
        )

        if finished.modified_count != 1:
            raise ApiError(
                409,
                "Cancellation requires reconciliation"
            )

    except Exception:
        record["state"] = "needs_review"

        db[BOOKINGS].update_one(
            {
                "_id": booking_id,
                "cancellationPending": True
            },
            {"$set": {
                "cancellation": record,
                "updatedAt": now()
            }}
        )

        raise ApiError(
            409,
            "Cancellation requires verification. "
            "Do not repeat the refund. Contact support."
        )

    return record
