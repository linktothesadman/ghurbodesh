"""Cancellation eligibility and refund calculation."""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP

from database import DHAKA, now
from errors import ApiError


def minor_units(amount):
    try:
        value = Decimal(str(amount))

        if not value.is_finite() or value < 0:
            raise ValueError()

        return int(
            (value * 100).quantize(
                Decimal("1"),
                rounding=ROUND_HALF_UP
            )
        )

    except (ValueError, ArithmeticError, TypeError):
        raise ApiError(409, "Invalid payment amount")


def scheduled_check_in(booking):
    date = booking["checkInDate"]

    if date.tzinfo is None:
        date = date.replace(tzinfo=timezone.utc)

    day = date.astimezone(DHAKA).date()

    hotel = booking.get("hotel") or {}

    if not isinstance(hotel, dict):
        raise ApiError(409, "Hotel information is required")

    raw_time = hotel.get("checkInTime") or "14:00"

    try:
        clock = datetime.strptime(
            str(raw_time), "%H:%M"
        ).time()

    except ValueError:
        raise ApiError(409, "Invalid hotel check-in time")

    return datetime.combine(day, clock, tzinfo=DHAKA)


def refund_percentage(hours):
    if hours >= 48:
        return 100

    if hours >= 24:
        return 50

    return 0


def cancellation_quote(booking, payment=None, current_time=None):

    if booking.get("status") != "confirmed":
        raise ApiError(409, "This booking cannot be cancelled")

    if booking.get("room"):
        raise ApiError(409, "Contact the hotel about this assigned room")

    current_time = current_time or now()

    check_in = scheduled_check_in(booking)

    hours = (
        check_in - current_time
    ).total_seconds() / 3600

    if current_time >= booking["checkOutDate"]:
        raise ApiError(409, "This stay has already ended")

    payment_status = booking.get("paymentStatus")

    if payment_status == "unpaid":

        if "stripeLock" in booking:
            raise ApiError(
                409,
                "Payment is in progress. Complete verification first."
            )

        return {
            "eligible": True,
            "paidAmount": 0,
            "refundAmount": 0,
            "cancellationCharge": 0,
            "refundPercentage": 0,
            "refundMinor": 0,
            "currency": "BDT",
            "hoursBeforeCheckIn": round(hours, 2),
            "scheduledCheckIn": check_in,
            "policy": "Unpaid reservation"
        }

    if payment_status != "paid":
        raise ApiError(409, "Payment status requires verification")

    if not payment or payment.get("status") != "success":
        raise ApiError(409, "Verified payment record not found")

    if payment.get("booking") != booking["_id"]:
        raise ApiError(409, "Payment does not match booking")

    if payment.get("user") != booking.get("user"):
        raise ApiError(409, "Payment ownership mismatch")

    if payment.get("currency") != "BDT":
        raise ApiError(409, "Unsupported payment currency")

    stripe_payment = payment.get("provider") == "stripe" and str(payment.get("stripePaymentIntent", "")).startswith("pi_")
    builtin_payment = payment.get("provider") == "builtin"  # built-in test gateway, used when no Stripe key is set
    if payment.get("demo") is not True or not (stripe_payment or builtin_payment):
        raise ApiError(
            409,
            "This payment requires manual cancellation assistance"
        )

    if booking.get("souvenirs") or booking.get("souvenirTotal"):
        raise ApiError(409, "Combined legacy payment requires manual review")

    paid_minor = minor_units(payment["amount"])

    if paid_minor <= 0:
        raise ApiError(409, "Invalid paid amount")

    if paid_minor != minor_units(booking.get("totalAmount")):
        raise ApiError(409, "Booking and payment amounts do not match")

    rate = refund_percentage(hours)

    refund_minor = int(
        (Decimal(paid_minor) * rate / 100).quantize(
            Decimal("1"),
            rounding=ROUND_HALF_UP
        )
    )

    return {
        "eligible": True,
        "paidAmount": paid_minor / 100,
        "refundAmount": refund_minor / 100,
        "cancellationCharge": (paid_minor - refund_minor) / 100,
        "refundPercentage": rate,
        "refundMinor": refund_minor,
        "currency": "BDT",
        "hoursBeforeCheckIn": round(hours, 2),
        "scheduledCheckIn": check_in,
        "policy": f"{rate}% refund"
    }
