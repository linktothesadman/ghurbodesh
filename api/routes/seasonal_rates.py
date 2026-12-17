from flask import Blueprint, g

from database import db, now, oid, is_object_id
from errors import ApiError
from helpers import body, reply, find_hotel
from services.staff import require_hotel_access
from services.inventory_lock import synchronized_inventory
from services.booking import room_options
from services.seasonal_pricing import (
    SEASONAL_RATES,
    validate_rule,
    ensure_no_overlap,
)

bp = Blueprint("seasonal_rates", __name__)


def property_for(value):
    if not isinstance(value, str) or not value.strip():
        raise ApiError(400, "Select a property")

    hotel = find_hotel(value)
    require_hotel_access(g.user, hotel["_id"])

    if hotel.get("approvalStatus") != "approved":
        raise ApiError(400, "Select an approved property")

    return hotel


def find_rule(rule_id):
    if not is_object_id(rule_id):
        raise ApiError(404, "Seasonal rule not found")

    rule = db[SEASONAL_RATES].find_one({
        "_id": oid(rule_id)
    })

    if not rule:
        raise ApiError(404, "Seasonal rule not found")

    require_hotel_access(g.user, rule["hotel"])
    return rule


@bp.get("/<hotel_id>")
def list_rules(hotel_id):
    hotel = property_for(hotel_id)

    rules = list(db[SEASONAL_RATES].find({
        "hotel": hotel["_id"]
    }).sort("startDate", 1))

    return reply(
        rules=rules,
        rooms=room_options(hotel)
    )


@bp.post("")
@synchronized_inventory
def create_rule():
    data = body()
    hotel = property_for(data.get("hotel"))
    inventory_type = data.get("inventoryType")

    valid_types = {
        r.get("inventoryType") or r["type"]
        for r in room_options(hotel)
    }

    if not isinstance(inventory_type, str) or inventory_type not in valid_types:
        raise ApiError(400, "Select a valid room category")

    rule = validate_rule(data)

    ensure_no_overlap(
        hotel["_id"], inventory_type, rule
    )

    rule.update({
        "hotel": hotel["_id"],
        "inventoryType": inventory_type,
        "createdBy": g.user["_id"],
        "createdAt": now(),
        "updatedAt": now()
    })

    db[SEASONAL_RATES].insert_one(rule)

    return reply(
        201,
        message="Seasonal rate created",
        rule=rule
    )


@bp.patch("/<rule_id>")
@synchronized_inventory
def update_rule(rule_id):
    existing = find_rule(rule_id)
    data = body()

    allowed = {
        "name", "startDate", "endDate",
        "adjustmentPercent", "active"
    }

    if not data or set(data) - allowed:
        raise ApiError(400, "Unsupported seasonal rule fields")

    rule = validate_rule({**existing, **data})

    ensure_no_overlap(
        existing["hotel"],
        existing["inventoryType"],
        rule,
        existing["_id"]
    )

    rule["updatedAt"] = now()

    db[SEASONAL_RATES].update_one(
        {"_id": existing["_id"]},
        {"$set": rule}
    )

    return reply(
        message="Seasonal rate updated",
        rule={**existing, **rule}
    )


@bp.delete("/<rule_id>")
@synchronized_inventory
def delete_rule(rule_id):
    rule = find_rule(rule_id)

    db[SEASONAL_RATES].delete_one({
        "_id": rule["_id"]
    })

    return reply(message="Seasonal rate deleted")
