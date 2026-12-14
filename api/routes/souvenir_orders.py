
from decimal import Decimal, ROUND_HALF_UP
from bson import ObjectId
from flask import Blueprint, g
import html
import config

from database import db, CARTS, SOUVENIRS, now, is_object_id, oid
from errors import ApiError
from helpers import body, reply
from mailer import send_mail
from routes.cart import cart_response
from routes.payment import stripe_client

bp = Blueprint("souvenir_orders", __name__)
ORDERS = "souvenirorders"


def own_order(order_id):
    if not is_object_id(order_id):
        raise ApiError(400, "Invalid order ID")
    order = db[ORDERS].find_one({
        "_id": oid(order_id),
        "user": g.user["_id"]
    })
    if not order:
        raise ApiError(404, "Order not found")
    return order


@bp.get("")
def history():
    orders = list(db[ORDERS].find({
        "user": g.user["_id"]
    }).sort("createdAt", -1))
    return reply(orders=orders)


@bp.post("/start")
def start():
    data = body()
    delivery = {
        k: str(data.get(k) or "").strip()
        for k in ("name", "phone", "address")
    }

    if not all(delivery.values()):
        raise ApiError(400, "Complete all delivery information")

    cart = cart_response(g.user["_id"])
    items = cart["items"]

    if not items:
        raise ApiError(400, "Your bag is empty")

    for item in items:
        if item["quantity"] > item["stock"]:
            raise ApiError(409, "Update your bag: insufficient stock")

    amount = int(
        (Decimal(str(cart["subtotal"])) * 100)
        .quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    )

    order_id = ObjectId()
    order_ref = "SOU-" + str(order_id).upper()
    origin = f"http://localhost:{config.PORT}"

    order = {
        "_id": order_id,
        "orderRef": order_ref,
        "user": g.user["_id"],
        "items": items,
        "delivery": delivery,
        "amount": amount / 100,
        "stripeAmount": amount,
        "currency": "BDT",
        "paymentStatus": "pending",
        "createdAt": now()
    }

    db[ORDERS].insert_one(order)

    try:
        session = stripe_client().v1.checkout.sessions.create({
            "mode": "payment",
            "allowed_payment_method_types": ["card"],
            "line_items": [{
                "price_data": {
                    "currency": "bdt",
                    "unit_amount": amount,
                    "product_data": {
                        "name": "GhurboDesh Souvenir Order"
                    }
                },
                "quantity": 1
            }],
            "success_url": origin + "/souvenirs/checkout?order=" + str(order_id),
            "cancel_url": origin + "/souvenirs/checkout?cancel=1",
            "metadata": {
                "order": str(order_id),
                "user": str(g.user["_id"])
            }
        }, options={"idempotency_key": str(order_id)})
    except Exception:
        db[ORDERS].update_one(
            {"_id": order_id},
            {"$set": {"paymentStatus": "failed"}}
        )
        raise ApiError(502, "Could not start Stripe checkout")

    db[ORDERS].update_one(
        {"_id": order_id},
        {"$set": {"stripeSession": session.id}}
    )

    return reply(url=session.url)


@bp.post("/verify")
def verify():
    order = own_order(body().get("orderId"))

    if order["paymentStatus"] == "paid":
        return reply(order=order, cart=cart_response(g.user["_id"]))

    if not order.get("stripeSession"):
        raise ApiError(409, "No Stripe checkout found")

    session = stripe_client().v1.checkout.sessions.retrieve(
        order["stripeSession"]
    )

    metadata = session.metadata.to_dict()

    if (
        session.payment_status != "paid"
        or session.status != "complete"
        or session.livemode
        or session.currency != "bdt"
        or session.amount_total != order["stripeAmount"]
        or metadata.get("order") != str(order["_id"])
        or metadata.get("user") != str(g.user["_id"])
    ):
        raise ApiError(409, "Payment has not been verified")

    claimed = db[ORDERS].find_one_and_update(
        {"_id": order["_id"], "paymentStatus": "pending"},
        {"$set": {
            "paymentStatus": "processing",
            "transactionId": session.payment_intent
        }}
    )

    if not claimed:
        latest = own_order(order["_id"])
        if latest["paymentStatus"] == "paid":
            return reply(order=latest, cart=cart_response(g.user["_id"]))
        raise ApiError(409, "Order requires processing or support")

    taken = []

    for item in order["items"]:
        result = db[SOUVENIRS].update_one(
            {
                "_id": item["productId"],
                "stock": {"$gte": item["quantity"]}
            },
            {"$inc": {"stock": -item["quantity"]}}
        )

        if not result.modified_count:
            for previous in taken:
                db[SOUVENIRS].update_one(
                    {"_id": previous["productId"]},
                    {"$inc": {"stock": previous["quantity"]}}
                )

            db[ORDERS].update_one(
                {"_id": order["_id"]},
                {"$set": {
                    "paymentStatus": "paid_needs_attention"
                }}
            )

            raise ApiError(
                409,
                "Payment received but stock changed. Contact support."
            )

        taken.append(item)

    for item in order["items"]:
        db[CARTS].update_one(
            {
                "user": g.user["_id"],
                "items": {"$elemMatch": {
                    "product": item["productId"],
                    "quantity": {"$gte": item["quantity"]}
                }}
            },
            {"$inc": {"items.$.quantity": -item["quantity"]}}
        )

    db[CARTS].update_one(
        {"user": g.user["_id"]},
        {
            "$pull": {"items": {"quantity": {"$lte": 0}}},
            "$set": {"updatedAt": now()}
        }
    )

    db[ORDERS].update_one(
        {"_id": order["_id"]},
        {"$set": {
            "paymentStatus": "paid",
            "paidAt": now(),
            "deliveryStatus": "Confirmed"
        }}
    )

    try:
        products = "".join(
            "<li>" + html.escape(i["name"]) +
            " x " + str(i["quantity"]) + "</li>"
            for i in order["items"]
        )

        send_mail(
            g.user.get("email"),
            "GhurboDesh - Souvenir Order Confirmed",
            "<h2>Order confirmed</h2>"
            f"<p>Order ID: {order['orderRef']}</p>"
            f"<ul>{products}</ul>"
            f"<p>Total paid: BDT {order['amount']:,.2f}</p>"
            "<p>Thank you for supporting local artisans.</p>",
            kind="receipt"
        )
    except Exception:
        print("[email] Souvenir order saved; email failed", flush=True)

    return reply(
        order=own_order(order["_id"]),
        cart=cart_response(g.user["_id"])
    )
