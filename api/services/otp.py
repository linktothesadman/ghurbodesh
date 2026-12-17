
import secrets
import time
from database import BOOKINGS, db
from errors import ApiError
from mailer import send_mail
from pymongo.errors import DuplicateKeyError


def issue_otp(booking, email):
    if not email:
        raise ApiError(400, "Guest email is required")

    for _ in range(30):
        code = str(100000 + secrets.randbelow(900000))
        if code == booking.get("confirmationCode"):
            continue

        try:
            result = db[BOOKINGS].update_one(
                {
                    "_id": booking["_id"],
                    "paymentStatus": "paid",
                    "status": "confirmed",
                    "cancellationPending": {"$ne": True}
                },
                {"$set": {
                    "confirmationCode": code,
                    "otpExpiresAt": time.time() + 120
                }}
            )
        except DuplicateKeyError:
            continue

        if not result.modified_count:
            raise ApiError(403, "Booking must be paid before requesting OTP")

        delivery = send_mail(
            email,
            "GhurboDesh - Your Check-in OTP",
            f"<h2>Check-in verification</h2>"
            f"<p>Booking: {booking['bookingRef']}</p>"
            f"<h1 style='color:#176b50;letter-spacing:8px'>{code}</h1>"
            f"<p>This OTP expires in 2 minutes.</p>"
            f"<p>Request a new OTP from My trips if it expires.</p>",
            kind="booking_confirmation",
            booking=booking["_id"],
            wait=True
        )
        if not delivery or delivery.get("status") != "sent":
            raise ApiError(502, "OTP email delivery failed. Request a new OTP.")
        print("[OTP] Check-in OTP delivered successfully", flush=True)
        return

    raise ApiError(503, "Could not generate OTP. Try again.")


def validate_otp(booking):

    if booking.get("cancellationPending"):
        raise ApiError(409, "Booking cancellation is being processed")

    if booking.get("paymentStatus") != "paid":
        raise ApiError(403, "Payment required before check-in")

    if booking.get("status") != "confirmed":
        raise ApiError(409, "Booking is not eligible for check-in")

    if booking.get("otpExpiresAt", 0) <= time.time():
        raise ApiError(410, "OTP expired. Request a new OTP from My trips.")
