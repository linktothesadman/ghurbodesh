"""Sign-in with JWT tokens, and the checks that protect routes.

The website sends the token as "Authorization: Bearer <token>". ?token= also works, for links opened in
a new tab such as the printable invoice.

    @require_user                     any signed-in account
    @require_role("admin")            only these roles
"""
import re
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import g, request

import config
from database import USERS, db, is_object_id, oid
from errors import ApiError

STAFF = ("frontdesk", "hotel_manager", "admin")
# What an account whose password was set by someone else can still open before choosing its own
PASSWORD_PAGES = ("auth.me", "auth.change_password")


def _lifetime(text):
    """"8h", "30m", "7d" or a number of seconds."""
    m = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*([smhdw]?)\s*", str(text))
    if not m:
        return timedelta(hours=8)
    unit = {"": 1, "s": 1, "m": 60, "h": 3600, "d": 86400, "w": 604800}[m.group(2)]
    return timedelta(seconds=float(m.group(1)) * unit)


def sign_token(user):
    issued = datetime.now(timezone.utc)
    payload = {"sub": str(user["_id"]), "role": user.get("role"), "name": user.get("name"),
               "iat": int(issued.timestamp()), "exp": int((issued + _lifetime(config.JWT_EXPIRES_IN)).timestamp())}
    return jwt.encode(payload, config.JWT_SECRET, algorithm="HS256")


def load_user():
    """The signed-in user, or None when no token was sent."""
    header = request.headers.get("Authorization", "")
    token = header[7:].strip() if header.startswith("Bearer ") else request.args.get("token", "").strip()
    if not token:
        return None
    try:
        payload = jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise ApiError(401, "Your session has expired, please sign in again")
    except jwt.InvalidTokenError:
        raise ApiError(401, "Invalid sign-in token, please sign in again")
    user = db[USERS].find_one({"_id": oid(payload["sub"])}) if is_object_id(payload.get("sub")) else None
    if not user:
        raise ApiError(401, "This account no longer exists")
    if user.get("active") is False:
        raise ApiError(401, "This account has been disabled. Ask your hotel manager.")
    return user


def check_signed_in(*roles):
    """Puts the user in g.user, or stops the request with 401 (not signed in) or 403 (wrong role)."""
    user = load_user()
    if not user:
        raise ApiError(401, "Please sign in first")
    if roles and user.get("role") not in roles:
        raise ApiError(403, "Your account does not have access to this")
    if user.get("mustChangePassword") and request.endpoint not in PASSWORD_PAGES:
        raise ApiError(403, "Choose your own password first: the one you were given only works once")
    g.user = user
    return user


def require_user(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        check_signed_in()
        return view(*args, **kwargs)
    return wrapper


def require_role(*roles):
    def decorate(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            check_signed_in(*roles)
            return view(*args, **kwargs)
        return wrapper
    return decorate
