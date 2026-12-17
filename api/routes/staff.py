"""Staff account delegation for hotel managers."""

from bson import ObjectId
from flask import Blueprint, g

from database import USERS, db, now, is_object_id, oid
from errors import ApiError
from helpers import body, reply, find_hotel
from models import user as user_model
from models.schema import check
from services.staff_access import (
    allowed_staff_hotels,
    enforce_staff_property,
)

bp = Blueprint("staff", __name__)


def staff_query():
    query = {"role": "frontdesk"}
    allowed = allowed_staff_hotels()

    if allowed is not None:
        query["assignedHotel"] = {"$in": allowed}

    return query


def find_staff(staff_id):
    if not is_object_id(staff_id):
        raise ApiError(404, "Staff account not found")

    query = staff_query()
    query["_id"] = oid(staff_id)

    user = db[USERS].find_one(query)

    if not user:
        raise ApiError(404, "Staff account not found")

    return user


def validate_property(value):
    if not isinstance(value, str) or not value.strip():
        raise ApiError(400, "Select an assigned property")

    hotel = find_hotel(value)
    enforce_staff_property(hotel["_id"])

    if hotel.get("approvalStatus") != "approved":
        raise ApiError(400, "Select an approved property")

    return hotel["_id"]


@bp.get("")
def list_staff():
    users = db[USERS].find(
        staff_query(), {"passwordHash": 0}
    ).sort("name", 1)

    return reply(
        staff=[user_model.to_json(u) for u in users]
    )


@bp.post("")
def create_staff():
    data = body()

    if not data.get("name") or not data.get("email"):
        raise ApiError(400, "Name and email are required")

    password = data.get("password")

    if not isinstance(password, str):
        raise ApiError(400, "Password is required")

    if len(password) < 8 or len(password.encode("utf-8")) > 72:
        raise ApiError(400, "Use at least 8 characters and at most 72 bytes")

    hotel_id = validate_property(data.get("assignedHotel"))

    fields = check("User", user_model.FIELDS, {
        "name": data["name"],
        "email": data["email"],
        "phone": data.get("phone"),
        "role": "frontdesk",
    })

    if db[USERS].find_one({"email": fields["email"]}):
        raise ApiError(409, "An account with this email already exists")

    t = now()

    user = {
        "_id": ObjectId(),
        **fields,
        "role": "frontdesk",
        "passwordHash": user_model.hash_password(password),
        "assignedHotel": hotel_id,
        "createdBy": g.user["_id"],
        "isActive": True,
        "createdAt": t,
        "updatedAt": t,
    }

    db[USERS].insert_one(user)

    return reply(
        201,
        message="Staff account created",
        staff=user_model.to_json(user)
    )


@bp.patch("/<staff_id>")
def update_staff(staff_id):
    user = find_staff(staff_id)
    data = body()

    allowed_fields = {"name", "phone", "isActive"}

    if not data or set(data) - allowed_fields:
        raise ApiError(400, "Unsupported staff account fields")

    changes = {}

    if "name" in data:
        name = data["name"]

        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 80:
            raise ApiError(400, "Enter a valid staff name")

        changes["name"] = name.strip()

    if "phone" in data:
        phone = data["phone"]

        if not isinstance(phone, str) or len(phone) > 30:
            raise ApiError(400, "Enter a valid phone number")

        changes["phone"] = phone.strip()

    if "isActive" in data:
        if not isinstance(data["isActive"], bool):
            raise ApiError(400, "isActive must be true or false")

        changes["isActive"] = data["isActive"]

    changes["updatedAt"] = now()

    query = staff_query()
    query["_id"] = user["_id"]

    result = db[USERS].update_one(
        query, {"$set": changes}
    )

    if not result.matched_count:
        raise ApiError(404, "Staff account not found")

    user.update(changes)

    return reply(
        message="Staff account updated",
        staff=user_model.to_json(user)
    )
