"""Accounts, for Tourism Board admins.   /api/users"""
from flask import Blueprint

from database import USERS, db
from helpers import arg, reply
from models import user as user_model

bp = Blueprint("users", __name__)


@bp.get("")
def list_users():
    """GET /api/users?role="""
    query = {"role": arg("role")} if arg("role") else {}
    users = db[USERS].find(query, {"passwordHash": 0}).sort([("role", 1), ("name", 1)])
    return reply(users=[user_model.to_json(u) for u in users])
