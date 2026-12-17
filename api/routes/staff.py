"""Staff Account Delegation: hotel managers create and manage front-desk accounts.   /api/staff

    GET    /api/staff         front-desk accounts at the manager's hotels, and the hotels they can be given
    POST   /api/staff         { name, email, phone?, password, hotels: [id or slug] }   create a front-desk account
    PATCH  /api/staff/:id     { name?, phone?, hotels?, active?, password? }           change, disable or reset it
    DELETE /api/staff/:id     remove the account

Front-desk staff can only check guests in and out (and book walk-ins) at the hotels assigned to them. They
cannot open payments of other people, pricing, room listings or the admin tools. A manager can only manage
accounts whose hotels are all among the manager's own hotels; Tourism Board admins can manage every account.
"""
from bson import ObjectId
from flask import Blueprint, g
from pymongo.errors import DuplicateKeyError

from database import HOTELS, USERS, db, is_object_id, now, oid, populate
from errors import ApiError
from helpers import body, find_hotel, reply
from models import user as user_model
from models.schema import check
from services.staff import allowed_hotel_ids, hotels_for

bp = Blueprint("staff", __name__)

HOTEL_FIELDS = ["name", "slug", "district"]


def manageable(user):
    """True when the signed-in manager may change this front-desk account."""
    if user.get("role") != "frontdesk":
        return False
    mine = allowed_hotel_ids(g.user)
    if mine is None:  # admin
        return True
    theirs = user.get("assignedHotels")
    if theirs is None:  # an older account with every hotel: only admins manage it
        return False
    return set(theirs) <= set(mine) and (bool(theirs) or user.get("createdBy") == g.user["_id"])


def find_staff(staff_id):
    if not is_object_id(staff_id):
        raise ApiError(400, "Invalid staff id")
    user = db[USERS].find_one({"_id": oid(staff_id)})
    if not user or user.get("role") != "frontdesk":
        raise ApiError(404, "Staff account not found")
    if not manageable(user):
        raise ApiError(403, "This staff account works at hotels you do not manage")
    return user


def read_hotels(values):
    """Hotel ids from ids or slugs, all of them hotels the signed-in manager runs."""
    if not isinstance(values, list) or not values:
        raise ApiError(400, "Pick at least one hotel for this staff member")
    mine = allowed_hotel_ids(g.user)
    ids = []
    for value in values:
        hotel = find_hotel(value)
        if mine is not None and hotel["_id"] not in mine:
            raise ApiError(403, f"You do not manage {hotel['name']}")
        if hotel.get("approvalStatus") != "approved":
            raise ApiError(400, f"{hotel['name']} is not verified yet")
        if hotel["_id"] not in ids:
            ids.append(hotel["_id"])
    return ids


def read_password(value):
    if not value or len(str(value)) < 8:
        raise ApiError(400, "Password must be at least 8 characters")
    return str(value)


def to_json(user):
    data = user_model.to_json(user)
    data["active"] = user.get("active", True)
    data["allHotels"] = "assignedHotels" not in user
    data["hotels"] = populate([{"hotel": h} for h in user.get("assignedHotels") or []], "hotel", HOTELS, HOTEL_FIELDS)
    data["hotels"] = [h["hotel"] for h in data["hotels"] if h["hotel"]]
    data.pop("assignedHotels", None)
    return data


@bp.get("")
def list_staff():
    mine = allowed_hotel_ids(g.user)
    query = {"role": "frontdesk"}
    if mine is not None:
        query["$or"] = [{"assignedHotels": {"$in": mine}}, {"createdBy": g.user["_id"]}]
    staff = [u for u in db[USERS].find(query).sort("name", 1) if manageable(u)]
    return reply(count=len(staff), staff=[to_json(u) for u in staff], hotels=hotels_for(g.user))


@bp.post("")
def create_staff():
    data = body()
    hotels = read_hotels(data.get("hotels"))
    password = read_password(data.get("password"))
    fields = check("User", user_model.FIELDS, {"name": data.get("name"), "email": data.get("email"), "phone": data.get("phone"), "role": "frontdesk"})
    if db[USERS].find_one({"email": fields["email"]}, {"_id": 1}):
        raise ApiError(409, "An account with this email already exists")
    t = now()
    user = {"_id": ObjectId(), **fields, "passwordHash": user_model.hash_password(password), "assignedHotels": hotels,
            "active": True, "createdBy": g.user["_id"], "createdAt": t, "updatedAt": t}
    try:
        db[USERS].insert_one(user)
    except DuplicateKeyError:
        raise ApiError(409, "An account with this email already exists")
    return reply(201, message=f"Front-desk account created for {user['name']}. They can sign in with {user['email']}.", staff=to_json(user))


@bp.patch("/<staff_id>")
def update_staff(staff_id):
    user = find_staff(staff_id)
    data = body()
    changes = {}
    if "name" in data or "phone" in data:
        fields = check("User", user_model.FIELDS, {"name": data.get("name", user["name"]), "email": user["email"],
                                                    "phone": data.get("phone", user.get("phone")), "role": "frontdesk"})
        changes.update(name=fields["name"], phone=fields.get("phone"))
    if "hotels" in data:
        changes["assignedHotels"] = read_hotels(data["hotels"])
    if "active" in data:
        if not isinstance(data["active"], bool):
            raise ApiError(400, "active must be true or false")
        changes["active"] = data["active"]
    if data.get("password"):
        changes["passwordHash"] = user_model.hash_password(read_password(data["password"]))
    if not changes:
        raise ApiError(400, "Nothing to change")
    changes["updatedAt"] = now()
    db[USERS].update_one({"_id": user["_id"]}, {"$set": changes})
    user.update(changes)
    if "active" in data and len(changes) == 2:
        message = f"{user['name']} can sign in again" if data["active"] else f"{user['name']} can no longer sign in"
    else:
        message = f"{user['name']}'s account was updated"
    return reply(message=message, staff=to_json(user))


@bp.delete("/<staff_id>")
def delete_staff(staff_id):
    user = find_staff(staff_id)
    db[USERS].delete_one({"_id": user["_id"]})
    return reply(message=f"{user['name']}'s front-desk account was removed")
