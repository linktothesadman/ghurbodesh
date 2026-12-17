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

        previous = {"confirmationCode": booking.get("confirmationCode"), "otpExpiresAt": booking.get("otpExpiresAt")}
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
                    "otpExpiresAt": time.time() + OTP_MINUTES * 60
                }}
            )
        except DuplicateKeyError:
            continue

        if not result.modified_count:
            raise ApiError(403, "Booking must be paid before requesting OTP")

        # The code is in the subject so each email shows its own code (Gmail groups emails with the same subject)
        delivery = send_mail(
            email,
            f"GhurboDesh check-in code {code} for {booking['bookingRef']}",
            f"<h2>Check-in verification</h2>"
            f"<p>Booking: {booking['bookingRef']}</p>"
            f"<h1 style='color:#176b50;letter-spacing:8px'>{code}</h1>"
            f"<p>This OTP expires in {OTP_MINUTES} minutes. Only the newest code works.</p>"
            f"<p>Request a new OTP from My trips if it expires.</p>",
            kind="booking_confirmation",
            booking=booking["_id"],
            wait=True
        )
        # "not_sent" means no email service is set up: the code is still in the in-app inbox (/inbox)
        if not delivery or delivery.get("status") == "failed":
            # Keep the guest's previous code working when the new one could not be emailed
            restore = {k: v for k, v in previous.items() if v is not None}
            db[BOOKINGS].update_one({"_id": booking["_id"], "confirmationCode": code},
                                    {"$set": restore, **({"$unset": {"otpExpiresAt": 1}} if previous["otpExpiresAt"] is None else {})})
            detail = f" ({delivery['error']})" if delivery and delivery.get("error") else ""
            raise ApiError(502, f"The code could not be emailed{detail}. Your previous code still works; try again.")
        print(f"[OTP] Check-in OTP for {booking['bookingRef']} {'emailed' if delivery['status'] == 'sent' else 'saved in the inbox'}", flush=True)
        return

    raise ApiError(503, "Could not generate OTP. Try again.")


def otp_valid(booking):
    """True when the booking's current check-in code has not expired."""
    return booking.get("otpExpiresAt", 0) > time.time()


def validate_otp(booking):

    if booking.get("cancellationPending"):
        raise ApiError(409, "Booking cancellation is being processed")

    if booking.get("paymentStatus") != "paid":
        raise ApiError(403, "Payment required before check-in")

    if booking.get("status") != "confirmed":
        raise ApiError(409, "Booking is not eligible for check-in")

    if not otp_valid(booking):
        raise ApiError(410, "OTP expired. Request a new OTP from My trips.")
