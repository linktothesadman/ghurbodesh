"""Sign in and register.   /api/auth"""
from bson import ObjectId
from flask import Blueprint, g
from pymongo.errors import DuplicateKeyError

from auth import require_user, sign_token
from database import USERS, db, now
from errors import ApiError
from helpers import body, reply
from models import user as user_model
from models.schema import check

bp = Blueprint("auth", __name__)


def signed_in(status, user):
    return reply(status, token=sign_token(user), user=user_model.to_json(user))


@bp.post("/register")
def register():
    """API 0.1  POST /api/auth/register  { name, email, password, phone? }
    New traveller accounts. Staff and admin accounts are created by the Tourism Board."""
    data = body()
    name, email, password = data.get("name"), data.get("email"), data.get("password")
    if not name or not str(name).strip():
        raise ApiError(400, "Name is required")
    if not email:
        raise ApiError(400, "Email is required")
    if not password or len(str(password)) < 8:
        raise ApiError(400, "Password must be at least 8 characters")
    if db[USERS].find_one({"email": str(email).lower().strip()}, {"_id": 1}):
        raise ApiError(409, "An account with this email already exists")

    fields = check("User", user_model.FIELDS, {"name": name, "email": email, "phone": data.get("phone"), "role": "traveller"})
    t = now()
    user = {"_id": ObjectId(), **fields, "passwordHash": user_model.hash_password(password), "lastLoginAt": t, "createdAt": t, "updatedAt": t}
    try:
        db[USERS].insert_one(user)
    except DuplicateKeyError:
        raise ApiError(409, "An account with this email already exists")
    return signed_in(201, user)


@bp.post("/login")
def login():
    """API 0.2  POST /api/auth/login  { email, password }"""
    data = body()
    email, password = data.get("email"), data.get("password")
    if not email or not password:
        raise ApiError(400, "Email and password are required")
    user = db[USERS].find_one({"email": str(email).lower().strip()})
    if not user or not user_model.check_password(user, password):
        raise ApiError(401, "Wrong email or password")
    if user.get("active") is False:
        raise ApiError(403, "This account has been disabled. Ask your hotel manager.")
    t = now()
    db[USERS].update_one({"_id": user["_id"]}, {"$set": {"lastLoginAt": t, "updatedAt": t}})
    user.update(lastLoginAt=t, updatedAt=t)
    return signed_in(200, user)


@bp.get("/me")
@require_user
def me():
    """API 0.3  GET /api/auth/me"""
    return reply(user=user_model.to_json(g.user))


@bp.post("/change-password")
@require_user
def change_password():
    """API 0.4  POST /api/auth/change-password  { currentPassword, newPassword }
    Any account can change its password. Staff whose password was set by their manager must do this first."""
    data = body()
    current, new = data.get("currentPassword"), data.get("newPassword")
    if not current or not new:
        raise ApiError(400, "Enter your current password and a new one")
    if not user_model.check_password(g.user, current):
        raise ApiError(400, "Your current password is wrong")
    if len(str(new)) < 8:
        raise ApiError(400, "The new password must be at least 8 characters")
    if str(new) == str(current):
        raise ApiError(400, "Choose a password different from the one you were given")
    t = now()
    changes = {"passwordHash": user_model.hash_password(new), "passwordChangedAt": t, "updatedAt": t}
    db[USERS].update_one({"_id": g.user["_id"]}, {"$set": changes, "$unset": {"mustChangePassword": 1}})
    g.user.update(changes)
    g.user.pop("mustChangePassword", None)
    return reply(message="Password changed", user=user_model.to_json(g.user))
