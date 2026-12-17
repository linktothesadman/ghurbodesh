"""Date-based room occupancy and maintenance availability."""

from database import BOOKINGS, ROOMS, DAY, db

ROOM_BLOCKS = "roomblocks"
ACTIVE = ["confirmed", "checked_in"]


def overlapping(start, end):
    return {
        "checkInDate": {"$lt": end},
        "checkOutDate": {"$gt": start},
    }


def blocked_room_ids(hotel_id, start, end):
    blocks = db[ROOM_BLOCKS].find({
        "hotel": hotel_id,
        **overlapping(start, end),
    })
    return {block["room"] for block in blocks}


def daily_inventory(hotel_id, start, room_type=None):
    end = start + DAY

    query = {"hotel": hotel_id}

    if room_type:
        query["type"] = room_type

    rooms = list(db[ROOMS].find(query))
    blocked = blocked_room_ids(hotel_id, start, end)

    types = sorted({room["type"] for room in rooms})

    results = []

    for name in types:
        inventory = [r for r in rooms if r["type"] == name]

        blocked_count = sum(
            r["_id"] in blocked for r in inventory
        )

        reserved = db[BOOKINGS].count_documents({
            "hotel": hotel_id,
            "$or": [
                {"inventoryType": name},
                {"inventoryType": {"$exists": False}, "roomType": name},
            ],
            "status": {"$in": ACTIVE},
            **overlapping(start, end),
        })

        total = len(inventory)

        results.append({
            "roomType": name,
            "total": total,
            "reserved": reserved,
            "blocked": blocked_count,
            "available": max(
                0, total - reserved - blocked_count
            ),
        })

    return {
        "total": sum(r["total"] for r in results),
        "reserved": sum(r["reserved"] for r in results),
        "blocked": sum(r["blocked"] for r in results),
        "available": sum(r["available"] for r in results),
        "roomTypes": results,
    }


def available_for_stay(hotel_id, room_type, start, end,
                       earlier_than=None):
    rooms = list(db[ROOMS].find({
        "hotel": hotel_id,
        "type": room_type,
    }))

    if not rooms:
        return None

    blocked = blocked_room_ids(hotel_id, start, end)

    usable = sum(
        room["_id"] not in blocked for room in rooms
    )

    query = {
        "hotel": hotel_id,
        "$or": [
            {"inventoryType": room_type},
            {"inventoryType": {"$exists": False}, "roomType": room_type},
        ],
        "status": {"$in": ACTIVE},
        **overlapping(start, end),
    }

    if earlier_than is not None:
        query["_id"] = {"$lt": earlier_than}

    reserved = db[BOOKINGS].count_documents(query)

    return max(0, usable - reserved)
