"""Seasonal nightly pricing for hotel reservations."""

from datetime import timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from database import db, DHAKA

SEASONAL_RATES = "seasonalrates"


def money(value):
    return Decimal(str(value)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP
    )


def local_date(value):
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(DHAKA).date()


def calculate_nightly_rates(
    base_rate, check_in, check_out, rules
):
    base = money(base_rate)
    day = local_date(check_in)
    end = local_date(check_out)

    nightly = []

    while day < end:
        date_text = day.isoformat()

        rule = next((
            r for r in rules
            if r.get("active") is True
            and r["startDate"] <= date_text <= r["endDate"]
        ), None)

        adjustment = Decimal(
            str(rule["adjustmentPercent"])
        ) if rule else Decimal("0")

        rate = money(
            base * (Decimal("100") + adjustment)
            / Decimal("100")
        )

        nightly.append({
            "date": date_text,
            "baseRate": float(base),
            "rate": float(rate),
            "adjustmentPercent": float(adjustment),
            "seasonName": rule["name"] if rule else None
        })

        day += timedelta(days=1)

    total = sum(
        (money(n["rate"]) for n in nightly),
        Decimal("0")
    )

    return {
        "baseRate": float(base),
        "total": float(total),
        "nightlyRates": nightly,
        "seasonalApplied": any(
            n["seasonName"] is not None for n in nightly
        )
    }


def quote_stay(hotel, option, check_in, check_out):
    inventory_type = (
        option.get("inventoryType") or option["type"]
    )

    rules = list(db[SEASONAL_RATES].find({
        "hotel": hotel["_id"],
        "inventoryType": inventory_type,
        "active": True,
        "startDate": {
            "$lt": local_date(check_out).isoformat()
        },
        "endDate": {
            "$gte": local_date(check_in).isoformat()
        }
    }).sort("_id", 1))

    return calculate_nightly_rates(
        option["pricePerNight"],
        check_in,
        check_out,
        rules
    )


def validate_rule(data):
    from datetime import date
    from errors import ApiError

    name = data.get("name")
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 100:
        raise ApiError(400, "Enter a valid season name")

    try:
        start = date.fromisoformat(data["startDate"])
        end = date.fromisoformat(data["endDate"])
    except (KeyError, ValueError, TypeError):
        raise ApiError(400, "Enter valid season dates")

    if end < start:
        raise ApiError(400, "End date must not precede start date")

    try:
        raw = data["adjustmentPercent"]

        if isinstance(raw, bool):
            raise ValueError()

        adjustment = Decimal(str(raw))

        if not adjustment.is_finite():
            raise ValueError()

        if not Decimal("-90") <= adjustment <= Decimal("300"):
            raise ValueError()

        adjustment = money(adjustment)

        if adjustment == 0:
            raise ValueError()

    except (KeyError, ValueError, TypeError, ArithmeticError):
        raise ApiError(
            400,
            "Adjustment must be between -90% and +300%, excluding zero"
        )

    active = data.get("active", True)

    if type(active) is not bool:
        raise ApiError(400, "Active must be true or false")

    return {
        "name": name.strip(),
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "adjustmentPercent": float(adjustment),
        "active": active
    }


def ensure_no_overlap(hotel_id, inventory_type, rule, exclude_id=None):
    from errors import ApiError

    if not rule["active"]:
        return

    query = {
        "hotel": hotel_id,
        "inventoryType": inventory_type,
        "active": True,
        "startDate": {"$lte": rule["endDate"]},
        "endDate": {"$gte": rule["startDate"]}
    }

    if exclude_id is not None:
        query["_id"] = {"$ne": exclude_id}

    if db[SEASONAL_RATES].find_one(query):
        raise ApiError(
            409,
            "An active seasonal rule already covers these dates"
        )
