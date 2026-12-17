from flask import Blueprint, jsonify, request
from services.ghurbobot import generate_itinerary

bp = Blueprint("ghurbobot", __name__)


@bp.post("/generate")
def generate():
    itinerary = generate_itinerary(
        request.get_json(silent=True)
    )

    return jsonify({
        "success": True,
        "itinerary": itinerary
    })


# Itinerary Management
import math
from flask import g
from database import db, now, oid, is_object_id
from helpers import reply
from errors import ApiError

ITINERARIES = "itineraries"


def clean_text(value, limit=3000):
    if not isinstance(value, str) or len(value) > limit:
        raise ApiError(400, "Invalid itinerary text")
    return value.strip()


def clean_number(value, minimum, maximum, integer=False):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ApiError(400, "Invalid numeric value")
    if not minimum <= value <= maximum or not math.isfinite(value):
        raise ApiError(400, "Numeric value outside allowed range")
    if integer and value != int(value):
        raise ApiError(400, "Whole number required")
    return int(value) if integer else round(value, 2)


def validate_plan(plan):
    if not isinstance(plan, dict):
        raise ApiError(400, "Itinerary is required")

    duration = clean_number(plan.get("duration"), 1, 14, True)
    budget = clean_number(plan.get("budget"), 500, 1000000)
    travellers = clean_number(plan.get("travellers"), 1, 20, True)

    days = plan.get("days")
    if not isinstance(days, list) or len(days) != duration:
        raise ApiError(400, "Invalid itinerary duration")

    clean_days = []

    for i, day in enumerate(days, 1):
        if not isinstance(day, dict):
            raise ApiError(400, "Invalid daily itinerary")

        item = {"day": i}

        for field in (
            "title", "morning", "afternoon", "evening",
            "food", "accommodation", "transport"
        ):
            item[field] = clean_text(day.get(field, ""))

        item["estimatedCost"] = clean_number(
            day.get("estimatedCost"), 0, 10000000
        )

        clean_days.append(item)

    total = round(sum(d["estimatedCost"] for d in clean_days), 2)
    remaining = round(budget - total, 2)

    tips = plan.get("travelTips", [])

    if not isinstance(tips, list) or len(tips) > 50:
        raise ApiError(400, "Invalid travel tips")

    destination = clean_text(plan.get("destination"), 100)
    group = clean_text(plan.get("groupType"), 30)

    if not destination or group not in ("Solo", "Couple", "Family", "Friends"):
        raise ApiError(400, "Invalid destination or group type")

    return {
        "destination": destination,
        "duration": duration,
        "budget": budget,
        "groupType": group,
        "travellers": travellers,
        "summary": clean_text(plan.get("summary", "")),
        "days": clean_days,
        "totalEstimatedCost": total,
        "remainingBudget": remaining,
        "withinBudget": remaining >= 0,
        "travelTips": [clean_text(t, 1000) for t in tips],
        "disclaimer": "AI-generated travel plan. Costs are estimates and may change."
    }


def owned_itinerary(item_id):
    if not is_object_id(item_id):
        raise ApiError(404, "Itinerary not found")

    item = db[ITINERARIES].find_one({
        "_id": oid(item_id),
        "user": g.user["_id"]
    })

    if not item:
        raise ApiError(404, "Itinerary not found")

    return item


@bp.get("/itineraries")
def list_itineraries():
    items = list(db[ITINERARIES].find({
        "user": g.user["_id"]
    }).sort("updatedAt", -1))

    return reply(itineraries=items)


@bp.post("/itineraries")
def save_itinerary():
    data = request.get_json(silent=True) or {}

    if not isinstance(data, dict):
        raise ApiError(400, "Invalid request")

    plan = validate_plan(data.get("plan"))

    title = clean_text(
        data.get("title") or
        f"{plan['duration']} days in {plan['destination']}",
        150
    )

    item = {
        "user": g.user["_id"],
        "title": title,
        "plan": plan,
        "createdAt": now(),
        "updatedAt": now()
    }

    db[ITINERARIES].insert_one(item)

    return reply(201, itinerary=item)


@bp.get("/itineraries/<item_id>")
def get_itinerary(item_id):
    return reply(itinerary=owned_itinerary(item_id))


@bp.patch("/itineraries/<item_id>")
def update_itinerary(item_id):
    item = owned_itinerary(item_id)
    data = request.get_json(silent=True) or {}

    if not isinstance(data, dict):
        raise ApiError(400, "Invalid request")

    changes = {"updatedAt": now()}

    if "title" in data:
        title = clean_text(data["title"], 150)
        if not title:
            raise ApiError(400, "Title is required")
        changes["title"] = title

    if "plan" in data:
        updated = validate_plan(data["plan"])
        updated["summary"] = (
            f"A customized {updated['duration']}-day trip to "
            f"{updated['destination']} for "
            f"{updated['travellers']} traveller(s), "
            f"with a group budget of BDT {updated['budget']:,.0f} "
            f"and estimated expenses of BDT "
            f"{updated['totalEstimatedCost']:,.2f}."
        )
        changes["plan"] = updated

    db[ITINERARIES].update_one(
        {"_id": item["_id"], "user": g.user["_id"]},
        {"$set": changes}
    )

    return reply(itinerary=owned_itinerary(item_id))


@bp.delete("/itineraries/<item_id>")
def delete_itinerary(item_id):
    item = owned_itinerary(item_id)

    db[ITINERARIES].delete_one({
        "_id": item["_id"],
        "user": g.user["_id"]
    })

    return reply(message="Itinerary deleted")
