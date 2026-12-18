"""Verified Stripe Sandbox refunds for hotel bookings."""

import stripe

from errors import ApiError
from services.stripe_demo import stripe_client
from services.cancellation import minor_units


def builtin_refund(payment, booking_id, refund_minor):
    """Refund of a payment made with the built-in test gateway (no Stripe key): nothing to call, it just succeeds."""
    if payment.get("status") != "success" or payment.get("booking") != booking_id:
        raise ApiError(409, "Successful payment for this booking required")
    if type(refund_minor) is not int or refund_minor < 0 or refund_minor > minor_units(payment["amount"]):
        raise ApiError(409, "Invalid refund amount")
    if refund_minor == 0:
        return {"refundStatus": "not_required", "refundAmount": 0, "stripeRefundId": None}
    return {"refundStatus": "succeeded", "refundAmount": refund_minor / 100, "stripeRefundId": None}


def refund_booking_payment(payment, booking_id, refund_minor):

    if payment.get("provider") == "builtin" and payment.get("demo") is True:
        return builtin_refund(payment, booking_id, refund_minor)

    if payment.get("provider") != "stripe":
        raise ApiError(409, "Unsupported payment provider")

    if payment.get("demo") is not True:
        raise ApiError(409, "Only sandbox refunds are supported")

    if payment.get("status") != "success":
        raise ApiError(409, "Successful payment required")

    if payment.get("booking") != booking_id:
        raise ApiError(409, "Payment booking mismatch")

    if payment.get("currency") != "BDT":
        raise ApiError(409, "Unsupported currency")

    paid_minor = minor_units(payment["amount"])

    if (
        type(refund_minor) is not int
        or refund_minor < 0
        or refund_minor > paid_minor
    ):
        raise ApiError(409, "Invalid refund amount")

    if refund_minor == 0:
        return {
            "refundStatus": "not_required",
            "refundAmount": 0,
            "stripeRefundId": None
        }

    intent_id = payment.get("stripePaymentIntent", "")

    if not intent_id.startswith("pi_"):
        raise ApiError(409, "Stripe payment reference missing")

    client = stripe_client()

    try:
        intent = client.v1.payment_intents.retrieve(intent_id)

        if (
            intent.livemode
            or intent.status != "succeeded"
            or intent.currency != "bdt"
            or intent.amount_received != paid_minor
        ):
            raise ApiError(409, "Original Stripe payment verification failed")

        previous = client.v1.refunds.list({
            "payment_intent": intent_id,
            "limit": 1
        })

        if previous.data:
            raise ApiError(
                409,
                "Existing Stripe refund requires manual review"
            )

        refund = client.v1.refunds.create(
            {
                "payment_intent": intent_id,
                "amount": refund_minor,
                "reason": "requested_by_customer",
                "metadata": {
                    "project": "GhurboDesh",
                    "booking": str(booking_id),
                    "payment": str(payment["_id"])
                }
            },
            options={
                "idempotency_key": (
                    f"ghurbodesh-cancel-{booking_id}"
                )
            }
        )

        if (
            refund.amount != refund_minor
            or refund.currency != "bdt"
            or refund.payment_intent != intent_id
        ):
            raise ApiError(409, "Refund requires reconciliation")

        return {
            "refundStatus": refund.status,
            "refundAmount": refund_minor / 100,
            "stripeRefundId": refund.id
        }

    except stripe.StripeError:
        raise ApiError(
            502,
            "Stripe refund requires verification. Contact support."
        )
