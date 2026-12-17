"""TravelMart: browse travel products (everyone), manage them (merchants).   /api/souvenirs"""
from bson import ObjectId
from flask import Blueprint

from auth import require_role
from database import CARTS, SOUVENIRS, contains, db, equals_ignoring_case, is_object_id, now, oid
from errors import ApiError
from helpers import arg, body, reply
from models import souvenir as souvenir_model
from models.schema import check

bp = Blueprint("souvenirs", __name__)
seller = require_role("merchant", "admin")

FIELDS = ["merchantId", "name", "category", "district", "price", "stock", "tag", "description", "imageUrl", "isFeatured"]
SORTS = {
    "featured": [("isFeatured", -1), ("createdAt", 1)],
    "price_asc": [("price", 1)],
    "price_desc": [("price", -1)],
    "newest": [("createdAt", -1)],
}


def pick(data):
    return {f: data[f] for f in FIELDS if f in data and data[f] is not None}


def find_souvenir(product_id):
    if not is_object_id(product_id):
        raise ApiError(400, "Invalid product id")
    product = db[SOUVENIRS].find_one({
        "_id": oid(product_id),
        "category": {"$in": souvenir_model.CATEGORIES}
    })
    if not product:
        raise ApiError(404, "Product not found")
    return product


@bp.get("")
def list_souvenirs():
    """GET /api/souvenirs?search=&district=&category=&sort=featured|price_asc|price_desc|newest"""
    query = {"category": {"$in": souvenir_model.CATEGORIES}}
    district, category, search = arg("district"), arg("category"), arg("search").strip()
    if district and district.lower() != "all":
        query["district"] = equals_ignoring_case(district.strip())
    if category and category != "all":
        if category not in souvenir_model.CATEGORIES:
            raise ApiError(400, "Invalid TravelMart category")
        query["category"] = category
    if search:
        query["$or"] = [{"name": contains(search)}, {"district": contains(search)}, {"tag": contains(search)}, {"category": contains(search)}]
    products = list(db[SOUVENIRS].find(query).sort(SORTS.get(arg("sort"), SORTS["featured"])))
    districts = sorted(db[SOUVENIRS].distinct("district"))
    return reply(count=len(products), products=products, districts=districts, categories=souvenir_model.CATEGORIES)


@bp.get("/<product_id>")
def get_souvenir(product_id):
    return reply(product=find_souvenir(product_id))


@bp.post("")
@seller
def create_souvenir():
    fields = check("Souvenir", souvenir_model.FIELDS, pick(body()))
    t = now()
    product = {"_id": ObjectId(), **fields, "createdAt": t, "updatedAt": t}
    db[SOUVENIRS].insert_one(product)
    return reply(201, message="Product created", product=product)


@bp.put("/<product_id>")
@seller
def update_souvenir(product_id):
    product = find_souvenir(product_id)
    changes = pick(body())
    if not changes:
        raise ApiError(400, "No valid fields to update")
    fields = check("Souvenir", souvenir_model.FIELDS, {**product, **changes})
    fields["updatedAt"] = now()
    db[SOUVENIRS].update_one({"_id": product["_id"]}, {"$set": fields})
    return reply(message="Product updated", product={**product, **fields})


@bp.delete("/<product_id>")
@seller
def delete_souvenir(product_id):
    product = find_souvenir(product_id)
    db[SOUVENIRS].delete_one({"_id": product["_id"]})
    db[CARTS].update_many({}, {"$pull": {"items": {"product": product["_id"]}}})  # take it out of every bag
    return reply(message="Product deleted", id=product["_id"])
