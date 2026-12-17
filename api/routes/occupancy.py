"""Hotel manager occupancy and maintenance calendar."""

import calendar
from datetime import datetime
from bson import ObjectId
from flask import Blueprint

from database import (
    BOOKINGS, ROOMS, DAY, DHAKA, db,
    dhaka_date, is_object_id, oid, now
)
from errors import ApiError
from helpers import arg, body, find_hotel, reply, day_range
from routes.rooms import enforce_ownership
from services.booking import parse_day
from services.occupancy import (
    ROOM_BLOCKS, ACTIVE, overlapping,
    daily_inventory, available_for_stay
)
from services.inventory_lock import synchronized_inventory

bp = Blueprint("occupancy", __name__)


@bp.get("/calendar")
def get_calendar():
    hotel = find_hotel(arg("hotel"))
    hotel_id = hotel["_id"]
    enforce_ownership(hotel_id)

    today, _ = day_range()
    month = arg("month") or today.strftime("%Y-%m")

    try:
        first = datetime.strptime(
            month, "%Y-%m"
        ).replace(tzinfo=DHAKA)
    except ValueError:
        raise ApiError(400, "Use YYYY-MM for month")

    count = calendar.monthrange(
        first.year, first.month
    )[1]

    room_type = arg("type")
    if room_type == "all":
        room_type = None

    days = []

    for offset in range(count):
        date = first + offset * DAY
        days.append({
            "date": dhaka_date(date),
            **daily_inventory(
                hotel_id, date, room_type
            ),
        })

    rooms = list(db[ROOMS].find(
        {"hotel": hotel_id},
        {"roomNumber": 1, "type": 1, "status": 1}
    ).sort("roomNumber", 1))

    blocks = list(db[ROOM_BLOCKS].find({
        "hotel": hotel_id,
        **overlapping(first, first + count * DAY),
    }))

    return reply(
        hotel=hotel["name"],
        month=month,
        days=days,
        rooms=rooms,
        blocks=blocks,
        roomTypes=sorted({
            room["type"] for room in rooms
        }),
    )


@bp.post("/blocks")
@synchronized_inventory
def create_block():
    data = body()

    hotel = find_hotel(data.get("hotel"))
    hotel_id = hotel["_id"]
    enforce_ownership(hotel_id)

    room_id = data.get("room")

    if not is_object_id(room_id):
        raise ApiError(400, "Invalid room ID")

    room = db[ROOMS].find_one({
        "_id": oid(room_id),
        "hotel": hotel_id,
    })

    if not room:
        raise ApiError(404, "Room not found")

    start = parse_day(data.get("start"), "start")
    end = parse_day(data.get("end"), "end")
    today, _ = day_range()

    if start < today:
        raise ApiError(400, "Cannot block past dates")

    if end <= start:
        raise ApiError(400, "End must be after start")

    if end - start > 90 * DAY:
        raise ApiError(400, "Maximum block is 90 days")

    if db[ROOM_BLOCKS].find_one({
        "room": room["_id"],
        **overlapping(start, end),
    }):
        raise ApiError(409, "Room already blocked for these dates")

    if db[BOOKINGS].find_one({
        "room": room["_id"],
        "status": {"$in": ACTIVE},
        **overlapping(start, end),
    }):
        raise ApiError(409, "Room has an active reservation")

    left = available_for_stay(
        hotel_id, room["type"], start, end
    )

    if left is None or left < 1:
        raise ApiError(
            409,
            "Blocking this room would affect reservations"
        )

    reason = str(
        data.get("reason") or "Maintenance"
    ).strip()[:200]

    block = {
        "_id": ObjectId(),
        "hotel": hotel_id,
        "room": room["_id"],
        "roomNumber": room["roomNumber"],
        "roomType": room["type"],
        "checkInDate": start,
        "checkOutDate": end,
        "reason": reason or "Maintenance",
        "createdAt": now(),
    }

    db[ROOM_BLOCKS].insert_one(block)

    return reply(
        201,
        message="Room blocked successfully",
        block=block,
    )


@bp.delete("/blocks/<block_id>")
@synchronized_inventory
def remove_block(block_id):
    if not is_object_id(block_id):
        raise ApiError(400, "Invalid block ID")

    block = db[ROOM_BLOCKS].find_one({
        "_id": oid(block_id)
    })

    if not block:
        raise ApiError(404, "Block not found")

    enforce_ownership(block["hotel"])

    db[ROOM_BLOCKS].delete_one({
        "_id": block["_id"]
    })

    return reply(message="Room unblocked successfully")
