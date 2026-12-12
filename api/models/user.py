"""users: an account for every role. Passwords are stored only as bcrypt hashes."""
import re

import bcrypt

from models.schema import Field

ROLES = ["traveller", "hotel_manager", "frontdesk", "merchant", "admin"]

FIELDS = {
    "name": Field(str, required=True, trim=True, maxlength=80),
    "email": Field(str, required=True, trim=True, lower=True, match=(re.compile(r"^\S+@\S+\.\S+$"), "Enter a valid email")),
    "phone": Field(str, trim=True),
    "role": Field(str, enum=ROLES, default="traveller"),
    "passwordHash": Field(str),
    "lastLoginAt": Field(object),
}


def _bytes(password):
    return str(password).encode("utf-8")[:72]  # bcrypt only uses the first 72 bytes


def hash_password(password):
    return bcrypt.hashpw(_bytes(password), bcrypt.gensalt(10)).decode()


def check_password(user, password):
    stored = (user or {}).get("passwordHash")
    if not stored:
        return False
    try:
        return bcrypt.checkpw(_bytes(password), stored.encode())
    except ValueError:
        return False


def to_json(user):
    """Never sends the password hash."""
    if user is None:
        return None
    return {k: v for k, v in user.items() if k not in ("passwordHash", "__v")}
