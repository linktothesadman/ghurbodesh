"""Shared Stripe sandbox service for simulated MFS and bank payments."""

import os
import stripe

from decimal import Decimal, ROUND_HALF_UP
from errors import ApiError


METHODS = ("mfs", "bank")


def stripe_client():
    key = os.getenv("STRIPE_SECRET_KEY", "")

    if not key.startswith("sk_test_"):
        raise ApiError(503, "Stripe sandbox key required")

    return stripe.StripeClient(key)


def create_demo_payment(
    amount,
    method,
    reference,
    user_id,
    attempt_id,
    approved=True
):
    if method not in METHODS:
        raise ApiError(400, "Invalid demo payment method")

    amount_minor = int(
        (Decimal(str(amount)) * 100).quantize(
            Decimal("1"),
            rounding=ROUND_HALF_UP
        )
    )

    if amount_minor <= 0:
        raise ApiError(400, "Invalid payment amount")

    test_method = (
        "pm_card_visa"
        if approved
        else "pm_card_chargeDeclined"
    )

    client = stripe_client()

    metadata = {
        "project": "GhurboDesh",
        "demo_method": method,
        "reference": str(reference),
        "user": str(user_id),
        "attempt": str(attempt_id),
        "simulation": "true"
    }

    try:
        intent = client.v1.payment_intents.create(
            {
                "amount": amount_minor,
                "currency": "bdt",
                "payment_method": test_method,
                "confirm": True,
                "return_url": "http://localhost:5000",
                "description": (
                    f"GhurboDesh {method.upper()} demo payment"
                ),
                "metadata": metadata
            },
            options={
                "idempotency_key": (
                    f"ghurbodesh-{method}-{attempt_id}"
                )
            }
        )

    except stripe.CardError:
        raise ApiError(402, "Stripe sandbox payment declined")

    verified = client.v1.payment_intents.retrieve(intent.id)

    if (
        verified.status != "succeeded"
        or verified.livemode
        or verified.currency != "bdt"
        or verified.amount != amount_minor
        or verified.amount_received != amount_minor
        or any(
            verified.metadata.to_dict().get(k) != v
            for k, v in metadata.items()
        )
    ):
        raise ApiError(409, "Stripe payment verification failed")

    return {
        "provider": "stripe",
        "method": method,
        "stripePaymentIntent": verified.id,
        "transactionId": verified.id,
        "amount": amount_minor / 100,
        "currency": "BDT",
        "status": "success",
        "demo": True
    }
