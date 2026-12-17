"""Which hotels a staff account may work at (Staff Account Delegation).

    admin           every hotel
    hotel_manager   the hotels in user.managedHotels (given by the Tourism Board)
    frontdesk       the hotels in user.assignedHotels (picked by the manager who created the account)

Front-desk accounts made before delegation existed have no assignedHotels and keep working at every hotel,
so older local databases are not locked out; reset-demo gives the demo account its hotels.
"""
from database import HOTELS, db, is_object_id, oid
from errors import ApiError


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
