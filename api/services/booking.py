"""Online booking: which rooms are free for some dates, making a booking, and its emails."""
import html
import re
from datetime import datetime

from database import BOOKINGS, DAY, DHAKA, ROOMS, db, dhaka_date
from errors import ApiError
from helpers import day_range

MAX_NIGHTS = 30
BOOK_AHEAD_DAYS = 365
ACTIVE = ("confirmed", "checked_in")  # bookings that hold a room


def parse_day(text, label):
    """"2026-12-20" -> midnight of that day in Bangladesh."""
    try:
        return datetime.strptime(str(text or ""), "%Y-%m-%d").replace(tzinfo=DHAKA)
    except ValueError:
        raise ApiError(400, f"{label} must be a date like 2026-12-20")


def check_dates(check_in_text, check_out_text):
    """The stay's first and last day, after checking they make sense. Returns (check_in, check_out, nights)."""
    check_in, check_out = parse_day(check_in_text, "checkInDate"), parse_day(check_out_text, "checkOutDate")
    today, _ = day_range()
    if check_in < today:
        raise ApiError(400, "Check-in can't be in the past")
    if check_in > today + BOOK_AHEAD_DAYS * DAY:
        raise ApiError(400, f"You can book up to {BOOK_AHEAD_DAYS} days ahead")
    if check_out <= check_in:
        raise ApiError(400, "Check-out must be after check-in")
    nights = round((check_out - check_in) / DAY)
    if nights > MAX_NIGHTS:
        raise ApiError(400, f"A booking can be at most {MAX_NIGHTS} nights")
    return check_in, check_out, nights


def room_options(hotel):
    """The rooms guests can book: the manager's published listings, or the room types from the application."""
    from routes.hotels import offers_for
    return offers_for([hotel])(hotel)["rooms"]


def rooms_left(hotel, room_type, check_in, check_out):
    """How many rooms of this type are still free for these dates, or None when the hotel has not added its
    physical rooms of this type (then there is no limit to check)."""
    total = db[ROOMS].count_documents({"hotel": hotel["_id"], "type": room_type})
    if not total:
        return None
    taken = db[BOOKINGS].count_documents({
        "hotel": hotel["_id"], "roomType": room_type, "status": {"$in": list(ACTIVE)},
        "checkInDate": {"$lt": check_out}, "checkOutDate": {"$gt": check_in},  # the stays overlap
    })
    return max(0, total - taken)


def availability(hotel, check_in, check_out, nights, guests=1):
    rooms = []
    for option in room_options(hotel):
        left = rooms_left(hotel, option["type"], check_in, check_out)
        capacity = option.get("capacity", 2)
        reason = None
        if left == 0:
            reason = "Sold out for these dates"
        elif guests > capacity:
            reason = f"Sleeps up to {capacity}"
        rooms.append({**option, "nights": nights, "total": option["pricePerNight"] * nights, "roomsLeft": left,
                      "available": reason is None, "reason": reason})
    return rooms


def is_bd_mobile(phone):
    return re.fullmatch(r"01[3-9]\d{8}", str(phone or "")) is not None


# ---- emails ----
def _money(n):
    from routes.payment import bdt
    return f"BDT {bdt(n)}"


def confirmation_email(booking, hotel):
    """The email with the 6-digit check-in code."""
    nights = round((booking["checkOutDate"] - booking["checkInDate"]) / DAY)
    e = lambda s: html.escape(str(s))
    subject = f"Your GhurboDesh booking {booking['bookingRef']}: check-in code {booking['confirmationCode']}"
    body = f"""<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1f2925">
<h2 style="color:#176b50;margin:0 0 4px">GhurboDesh</h2>
<p>Hi {e(booking['guestName'])},</p>
<p>Your stay at <b>{e(hotel['name'])}</b> is booked.</p>
<div style="margin:20px 0;padding:18px;border:1px solid #e6eae7;border-radius:8px;background:#f7f8f7;text-align:center">
  <div style="font-size:13px;color:#68736d">Your check-in code</div>
  <div style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#176b50">{e(booking['confirmationCode'])}</div>
  <div style="font-size:13px;color:#68736d">Show this code at the front desk when you arrive</div>
</div>
<table style="width:100%;font-size:14px;border-collapse:collapse">
  <tr><td style="padding:4px 0;color:#68736d">Booking</td><td style="text-align:right">{e(booking['bookingRef'])}</td></tr>
  <tr><td style="padding:4px 0;color:#68736d">Hotel</td><td style="text-align:right">{e(hotel['name'])}, {e(hotel.get('district', ''))}</td></tr>
  <tr><td style="padding:4px 0;color:#68736d">Room</td><td style="text-align:right">{e(booking['roomType'])}</td></tr>
  <tr><td style="padding:4px 0;color:#68736d">Check-in</td><td style="text-align:right">{dhaka_date(booking['checkInDate'])} from {e(hotel.get('checkInTime', '14:00'))}</td></tr>
  <tr><td style="padding:4px 0;color:#68736d">Check-out</td><td style="text-align:right">{dhaka_date(booking['checkOutDate'])} by {e(hotel.get('checkOutTime', '12:00'))}</td></tr>
  <tr><td style="padding:4px 0;color:#68736d">Guests</td><td style="text-align:right">{booking['guests']}</td></tr>
  <tr><td style="padding:4px 0;color:#68736d">Total ({nights} night{'s' if nights > 1 else ''})</td><td style="text-align:right"><b>{_money(booking['totalAmount'])}</b></td></tr>
</table>
<p style="font-size:14px">You can pay online now from <b>My trips</b>, or pay at the hotel. After you check out you can review your stay.</p>
<p style="font-size:13px;color:#68736d">GhurboDesh, National Tourism Platform, Bangladesh</p>
</div>"""
    return subject, body


def cancellation_email(booking, hotel):
    subject = f"Booking {booking['bookingRef']} cancelled"
    body = (f"<p>Hi {html.escape(booking['guestName'])},</p><p>Your booking {booking['bookingRef']} at <b>{html.escape(hotel['name'])}</b> "
            f"({dhaka_date(booking['checkInDate'])} to {dhaka_date(booking['checkOutDate'])}) is cancelled. "
            "Its check-in code no longer works.</p><p>GhurboDesh</p>")
    return subject, body
