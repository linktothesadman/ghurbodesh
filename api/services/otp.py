"""Check-in codes (OTP): a new 6-digit code is emailed after payment and is valid for OTP_MINUTES (10 by default)."""
import os
import secrets
import time
from database import BOOKINGS, db
from errors import ApiError
from mailer import send_mail
from pymongo.errors import DuplicateKeyError

OTP_MINUTES = int(os.getenv("OTP_MINUTES") or 10)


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
                    "status": "confirmed"
                },
                {"$set": {
                    "confirmationCode": code,
                    "otpExpiresAt": time.time() + OTP_MINUTES * 60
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
            f"<p>This OTP expires in {OTP_MINUTES} minutes.</p>"
            f"<p>Request a new OTP from My trips if it expires.</p>",
            kind="booking_confirmation",
            booking=booking["_id"],
            wait=True
        )
        # "not_sent" means no email service is set up: the code is still in the in-app inbox (/inbox)
        if not delivery or delivery.get("status") == "failed":
            raise ApiError(502, "OTP email delivery failed. Request a new OTP.")
        print(f"[OTP] Check-in OTP for {booking['bookingRef']} {'emailed' if delivery['status'] == 'sent' else 'saved in the inbox'}", flush=True)
        return

    raise ApiError(503, "Could not generate OTP. Try again.")


def otp_valid(booking):
    """True when the booking's current check-in code has not expired."""
    return booking.get("otpExpiresAt", 0) > time.time()


def validate_otp(booking):
    if booking.get("paymentStatus") != "paid":
        raise ApiError(403, "Payment required before check-in")

    if booking.get("status") != "confirmed":
        raise ApiError(409, "Booking is not eligible for check-in")

    if not otp_valid(booking):
        raise ApiError(410, "OTP expired. Request a new OTP from My trips.")
