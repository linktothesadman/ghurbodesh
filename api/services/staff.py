"""Which hotels a staff account may work at (Staff Account Delegation).

    admin           every hotel
    hotel_manager   the hotels in user.managedHotels (given by the Tourism Board)
    frontdesk       the hotels in user.assignedHotels (picked by the manager who created the account)

Front-desk accounts made before delegation existed have no assignedHotels and keep working at every hotel,
so older local databases are not locked out; reset-demo gives the demo account its hotels.

Each front-desk account also has a staff role (user.staffRole) that decides what it may do there:

    agent          Front Desk Agent: arrivals, check-in and check-out, walk-ins, room board
    supervisor     Front Desk Supervisor: an agent who can also cancel bookings, resend check-in codes,
                   move a guest to another room and see whether a booking is paid
    housekeeping   Housekeeping: the room board, and marking rooms clean, being cleaned or under maintenance
    cashier        Accounts / Cashier: payments and invoices of the hotel, and taking payment at the desk

Accounts without a staffRole are agents. Hotel managers and admins can do everything at their hotels.
"""
from flask import g, request

from database import HOTELS, db, is_object_id, oid
from errors import ApiError

AGENT = ["bookings", "checkin", "walkin", "rooms"]
STAFF_ROLES = {
    "agent": {"label": "Front Desk Agent", "about": "Checks guests in and out, books walk-ins and sees the room board.",
              "permissions": AGENT},
    "supervisor": {"label": "Front Desk Supervisor", "about": "Everything an agent does, plus cancelling bookings, resending check-in codes, moving guests to another room and seeing payment status.",
                   "permissions": AGENT + ["cancel", "resend_code", "move_room", "payment_status"]},
    "housekeeping": {"label": "Housekeeping", "about": "Sees the room board and marks rooms clean, being cleaned or under maintenance. No guest bookings.",
                     "permissions": ["rooms", "room_status"]},
    "cashier": {"label": "Accounts / Cashier", "about": "Sees the hotel's payments and invoices and takes payment at the desk. Cannot check guests in.",
                "permissions": ["bookings", "payment_status", "payments"]},
}
DEFAULT_STAFF_ROLE = "agent"
EVERYTHING = sorted({p for r in STAFF_ROLES.values() for p in r["permissions"]})

# What each staff route needs. A route of a guarded blueprint that is missing here is closed to front-desk accounts.
ENDPOINT_PERMISSIONS = {
    "frontdesk.my_hotels": None,
    "frontdesk.staff_properties": None,
    "frontdesk.get_arrivals": "bookings",
    "frontdesk.search_booking": "bookings",
    "frontdesk.get_rooms": "rooms",
    "frontdesk.create_walk_in": "walkin",
    "frontdesk.check_in": "checkin",
    "frontdesk.check_out": "checkin",
    "checkin.lookup": "checkin",
    "checkin.check_in": "checkin",
    "checkin.check_out": "checkin",
    "desk.me": None,
    "desk.room_board": "rooms",
    "desk.set_room_status": "room_status",
    "desk.cancel": "cancel",
    "desk.resend_code": "resend_code",
    "desk.move_room": "move_room",
    "desk.payments": "payments",
    "desk.unpaid": "payments",
    "desk.take_payment": "payments",
}


def staff_role(user):
    """The staff role of a front-desk account (None for other accounts)."""
    if user.get("role") != "frontdesk":
        return None
    role = user.get("staffRole")
    return role if role in STAFF_ROLES else DEFAULT_STAFF_ROLE


def permissions_for(user):
    role = staff_role(user)
    if role:
        return list(STAFF_ROLES[role]["permissions"])
    return list(EVERYTHING) if user.get("role") in ("hotel_manager", "admin") else []


def can(user, permission):
    return permission is None or permission in permissions_for(user)


def require_permission(user, permission):
    if not can(user, permission):
        label = STAFF_ROLES[staff_role(user)]["label"] if staff_role(user) else "Your account"
        raise ApiError(403, f"{label} accounts can't do this. Ask your hotel manager.")


def guard(blueprint):
    """Checks the staff role on every route of a blueprint (after the sign-in check has set g.user)."""
    def check():
        if request.method == "OPTIONS":
            return
        if request.endpoint not in ENDPOINT_PERMISSIONS:
            if g.user.get("role") == "frontdesk":
                raise ApiError(403, "Your staff role can't do this. Ask your hotel manager.")
            return
        require_permission(g.user, ENDPOINT_PERMISSIONS[request.endpoint])

    blueprint.before_request(check)
    return blueprint


def _ids(values):
    return [oid(v) for v in values or [] if is_object_id(v)]


def allowed_hotel_ids(user):
    """The hotel ids this account can work at, or None for every hotel."""
    role = user.get("role")
    if role == "admin":
        return None
    if role == "hotel_manager":
        return _ids(user.get("managedHotels"))
    if role == "frontdesk":
        return _ids(user["assignedHotels"]) if "assignedHotels" in user else None
    return []


def can_work_at(user, hotel_id):
    allowed = allowed_hotel_ids(user)
    return allowed is None or oid(hotel_id) in allowed


def require_hotel_access(user, hotel_id):
    """Stops the request (403) when the hotel is not one of this account's hotels."""
    if not can_work_at(user, hotel_id):
        raise ApiError(403, "This hotel is not assigned to your account")


def hotel_query(user):
    """A MongoDB filter on the hotel field for this account's hotels ({} for every hotel)."""
    allowed = allowed_hotel_ids(user)
    return {} if allowed is None else {"hotel": {"$in": allowed}}


def hotels_for(user):
    """The verified hotels this account can work at, for the front-desk hotel picker."""
    allowed = allowed_hotel_ids(user)
    query = {"approvalStatus": "approved"} if allowed is None else {"_id": {"$in": allowed}}
    return list(db[HOTELS].find(query, {"name": 1, "slug": 1, "district": 1}).sort("name", 1))
