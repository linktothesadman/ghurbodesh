"""TravelMart shopping bag of the signed-in traveller. Separate shopping checkout.   /api/cart"""
from bson import ObjectId
from flask import Blueprint, g

from database import CARTS, SOUVENIRS, db, is_object_id, now, oid, populate
from errors import ApiError
from helpers import body, reply
from routes.souvenirs import find_souvenir
from models.souvenir import CATEGORIES

bp = Blueprint("cart", __name__)


def cart_response(user_id):
    cart = db[CARTS].find_one({"user": user_id}) or {}
    lines = cart.get("items", [])
    populate(lines, "product", SOUVENIRS)
    items = [{
        "productId": i["product"]["_id"], "name": i["product"]["name"], "price": i["product"]["price"],
        "imageUrl": i["product"].get("imageUrl", ""), "district": i["product"]["district"], "stock": i["product"].get("stock", 0),
        "quantity": i["quantity"], "lineTotal": i["product"]["price"] * i["quantity"],
    } for i in lines
        if i.get("product")
        and i["product"].get("category") in CATEGORIES]
    return {"items": items, "itemCount": sum(i["quantity"] for i in items), "subtotal": sum(i["lineTotal"] for i in items), "currency": "BDT"}


def positive_int(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and value == int(value) and value > 0


@bp.get("")
def get_cart():
    """GET /api/cart"""
    return reply(cart=cart_response(g.user["_id"]))


@bp.post("/items")
def add_to_cart():
    """POST /api/cart/items  { productId, quantity? }"""
    data = body()
    quantity = data.get("quantity", 1)
    if not positive_int(quantity):
        raise ApiError(400, "quantity must be a positive whole number")
    quantity = int(quantity)
    product = find_souvenir(data.get("productId"))
    cart = db[CARTS].find_one({"user": g.user["_id"]})
    items = cart["items"] if cart else []
    line = next((i for i in items if i["product"] == product["_id"]), None)
    total = (line["quantity"] if line else 0) + quantity
    stock = product.get("stock", 0)
    if total > stock:
        raise ApiError(409, f"Only {stock} in stock" if stock else f"{product['name']} is sold out")
    if line:
        line["quantity"] = total
    else:
        items.append({"product": product["_id"], "quantity": quantity})
    t = now()
    if cart:
        db[CARTS].update_one({"_id": cart["_id"]}, {"$set": {"items": items, "updatedAt": t}})
    else:
        db[CARTS].insert_one({"_id": ObjectId(), "user": g.user["_id"], "items": items, "createdAt": t, "updatedAt": t})
    return reply(201, message="Added to bag", cart=cart_response(g.user["_id"]))


@bp.patch("/items/<product_id>")
def update_cart_item(product_id):
    """PATCH /api/cart/items/:productId  { quantity }"""
    quantity = body().get("quantity")
    if not positive_int(quantity):
        raise ApiError(400, "quantity must be a positive whole number")
    quantity = int(quantity)
    product = find_souvenir(product_id)
    if quantity > product.get("stock", 0):
        raise ApiError(409, f"Only {product.get('stock', 0)} in stock")
    result = db[CARTS].update_one({"user": g.user["_id"], "items.product": product["_id"]},
                                  {"$set": {"items.$.quantity": quantity, "updatedAt": now()}})
    if not result.matched_count:
        raise ApiError(404, "Item not in bag")
    return reply(message="Quantity updated", cart=cart_response(g.user["_id"]))


@bp.delete("/items/<product_id>")
def remove_cart_item(product_id):
    """DELETE /api/cart/items/:productId"""
    if not is_object_id(product_id):
        raise ApiError(400, "Invalid product id")
    result = db[CARTS].update_one({"user": g.user["_id"]}, {"$pull": {"items": {"product": oid(product_id)}}, "$set": {"updatedAt": now()}})
    if not result.modified_count:
        raise ApiError(404, "Item not in bag")
    return reply(message="Item removed from bag", cart=cart_response(g.user["_id"]))
