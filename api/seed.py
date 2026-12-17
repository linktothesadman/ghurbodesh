"""Fills the database with the demo data: hotels, applications, rooms, accounts, bookings, payments,
reviews, room listings, souvenirs, heritage sites and a wishlist.

    python seed.py      (run.py does this by itself the first time, and with --reset)
Everything in the database is replaced.
"""
import re
from datetime import datetime, timezone

from bson import ObjectId

import config
import database
from database import (AUDIT_LOGS, BOOKINGS, CARTS, DAY, EMAILS, HERITAGE_SITES, HOTELS, PAYMENTS, REVIEWS, ROOM_LISTINGS, ROOMS, SOUVENIRS,
                      USERS, WISHLISTS, db, now)
from helpers import day_range
from models import hotel as hotel_model
from models.booking import new_booking, nights
from models.others import new_document
from models.review import refresh_hotel_rating
from models.schema import check
from models.user import hash_password

ADMIN_NAME = "Shahana Parvin"  # Tourism Board admin account
DEMO_PASSWORD = "demo1234"     # every demo account uses the same password so the demo is easy to run


def date(text):
    """"2027-06-30" or "2026-11-10T10:00:00+06:00" -> a date."""
    t = datetime.fromisoformat(text)
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


HOTELS_DATA = [
    {
        "name": "Inani Shore Resort", "slug": "inani-shore-resort", "district": "Cox's Bazar",
        "address": "Marine Drive, Inani, Ukhia", "starRating": 5, "guestRating": 8.9, "reviewCount": 1240,
        "amenities": ["Free Wi-Fi", "Pool", "Sea View", "Breakfast Included", "Airport Shuttle", "Spa", "Parking"],
        "roomTypes": [{"type": "Deluxe", "pricePerNight": 9500, "capacity": 2}, {"type": "Suite", "pricePerNight": 16000, "capacity": 4}],
        "location": {"lat": 21.2240, "lng": 92.0435},
        "landmarks": [{"name": "Inani Beach", "distanceKm": 0.3}, {"name": "Himchari National Park", "distanceKm": 14}, {"name": "Cox's Bazar Airport", "distanceKm": 26}],
        "applicationId": "GD-0101", "owner": {"name": "Mahmud Hasan", "phone": "01711000101", "email": "mahmud.hasan@example.com"},
        "tradeLicense": {"number": "TRAD/0101/2026", "validUntil": date("2027-06-30")},
        "distanceFromCenterKm": 24, "approvalStatus": "approved",
    },
    {
        "name": "Kolatoli Bay Hotel", "slug": "kolatoli-bay-hotel", "district": "Cox's Bazar",
        "address": "Kolatoli Road, Cox's Bazar Sadar", "starRating": 4, "guestRating": 8.2, "reviewCount": 860,
        "amenities": ["Free Wi-Fi", "Sea View", "Breakfast Included", "Parking", "Restaurant"],
        "roomTypes": [{"type": "Standard", "pricePerNight": 4500, "capacity": 2}, {"type": "Deluxe", "pricePerNight": 6500, "capacity": 3}],
        "location": {"lat": 21.4190, "lng": 91.9790},
        "landmarks": [{"name": "Kolatoli Beach", "distanceKm": 0.2}, {"name": "Himchari National Park", "distanceKm": 8}, {"name": "Cox's Bazar Airport", "distanceKm": 4.5}],
        "applicationId": "GD-0102", "owner": {"name": "Shirin Akter", "phone": "01711000102", "email": "shirin.akter@example.com"},
        "tradeLicense": {"number": "TRAD/0102/2026", "validUntil": date("2027-03-31")},
        "distanceFromCenterKm": 2.5, "approvalStatus": "approved",
    },
    {
        "name": "Laboni Point Inn", "slug": "laboni-point-inn", "district": "Cox's Bazar",
        "address": "Laboni Beach Point, Cox's Bazar Sadar", "starRating": 3, "guestRating": 7.6, "reviewCount": 410,
        "amenities": ["Free Wi-Fi", "Parking", "Restaurant"],
        "roomTypes": [{"type": "Standard", "pricePerNight": 2800, "capacity": 2}, {"type": "Family", "pricePerNight": 4200, "capacity": 4}],
        "location": {"lat": 21.4320, "lng": 91.9700},
        "landmarks": [{"name": "Laboni Beach", "distanceKm": 0.1}, {"name": "Burmese Market", "distanceKm": 1.2}, {"name": "Cox's Bazar Airport", "distanceKm": 2.8}],
        "applicationId": "GD-0103", "owner": {"name": "Abdul Karim", "phone": "01711000103", "email": "abdul.karim@example.com"},
        "tradeLicense": {"number": "TRAD/0103/2026", "validUntil": date("2027-01-31")},
        "distanceFromCenterKm": 0.8, "approvalStatus": "approved",
    },
    {
        "name": "Srimangal Tea Valley Resort", "slug": "srimangal-tea-valley-resort", "district": "Moulvibazar",
        "address": "Radhanagar, Srimangal", "starRating": 4, "guestRating": 9.1, "reviewCount": 530,
        "amenities": ["Free Wi-Fi", "Pool", "Breakfast Included", "Garden", "Parking", "Bicycle Rental"],
        "roomTypes": [{"type": "Cottage", "pricePerNight": 7000, "capacity": 3}],
        "location": {"lat": 24.3065, "lng": 91.7296},
        "landmarks": [{"name": "Lawachara National Park", "distanceKm": 6}, {"name": "Srimangal Railway Station", "distanceKm": 3.5}],
        "applicationId": "GD-0104", "owner": {"name": "Joya Das", "phone": "01711000104", "email": "joya.das@example.com"},
        "tradeLicense": {"number": "TRAD/0104/2026", "validUntil": date("2027-06-30")},
        "distanceFromCenterKm": 4, "approvalStatus": "approved",
    },
    {
        "name": "Nilgiri Cloud Retreat", "slug": "nilgiri-cloud-retreat", "district": "Bandarban",
        "address": "Thanchi Road, Bandarban", "starRating": 3, "guestRating": 0, "reviewCount": 0,
        "amenities": ["Mountain View", "Restaurant"],
        "roomTypes": [{"type": "Standard", "pricePerNight": 3500, "capacity": 2}],
        "location": {"lat": 21.9070, "lng": 92.3470},
        "landmarks": [{"name": "Nilgiri Hills", "distanceKm": 1}, {"name": "Bandarban Town", "distanceKm": 46}],
        "applicationId": "GD-0105", "owner": {"name": "Mong Marma", "phone": "01711000105", "email": "mong.marma@example.com"},
        "tradeLicense": {"number": "TRAD/0105/2026", "validUntil": date("2027-12-31")},
        "distanceFromCenterKm": 46, "approvalStatus": "pending",
    },
]

# Applications shown in the Hotel Approval Portal (from the Figma design)
# (applicationId, name, owner, district, address, submitted day in Nov 2026, status, decided day, rejection reason)
APPLICATIONS = [
    ("GD-0121", "Hotel Shanti Nibash", "Rahim Uddin", "Cox's Bazar", "Sugandha Point, Kolatoli Road, Cox's Bazar", 10, "pending"),
    ("GD-0120", "Meghna Riverside Hotel", "Farhana Islam", "Chandpur", "Boro Station Road, Chandpur Sadar", 9, "pending"),
    ("GD-0119", "Paharika Hill Retreat", "Tanvir Ahmed", "Bandarban", "Chimbuk Road, Bandarban Sadar", 9, "pending"),
    ("GD-0118", "Surma Garden Hotel", "Nadia Akter", "Sylhet", "Zindabazar, Sylhet Sadar", 8, "approved", 8),
    ("GD-0117", "Bay Breeze Inn", "Kamal Hossain", "Chattogram", "Patenga Road, Chattogram", 8, "pending"),
    ("GD-0116", "Padma View Hotel", "Shahidul Alam", "Rajshahi", "Padma Residential Area, Rajshahi", 7, "rejected", 7, "Trade license is unclear. Please upload a readable copy."),
    ("GD-0115", "Tea Valley Lodge", "Sadia Rahman", "Moulvibazar", "Bhanugach Road, Sreemangal", 7, "pending"),
    ("GD-0114", "Green Bengal Suites", "Imran Hasan", "Dhaka", "Road 11, Banani, Dhaka", 6, "pending"),
    ("GD-0113", "Bengal Grand Hotel", "Rubina Chowdhury", "Dhaka", "Kemal Ataturk Avenue, Banani, Dhaka", 5, "approved", 7),
    ("GD-0112", "Royal Kuakata Inn", "Jahid Hasan", "Patuakhali", "Beach Road, Kuakata", 4, "approved", 6),
    ("GD-0111", "Sundarban Eco Stay", "Mitali Roy", "Khulna", "Mongla Port Road, Khulna", 3, "approved", 5),
    ("GD-0110", "North Star Residence", "Arif Rahman", "Rangpur", "Station Road, Rangpur", 2, "approved", 4),
    ("GD-0108", "City Comfort Inn", "Habib Ullah", "Dhaka", "Motijheel C/A, Dhaka", 2, "rejected", 6, "Address could not be verified."),
    ("GD-0107", "Sea Pearl Residence", "Selina Parvin", "Cox's Bazar", "Hotel Motel Zone, Cox's Bazar", 1, "rejected", 4, "Trade license has expired."),
    ("GD-0106", "Hill View Guest House", "Prodip Chakma", "Rangamati", "Reserve Bazar, Rangamati", 1, "rejected", 3, "Photos do not match the property address."),
]

ROOMS_FOR = {  # hotel -> (room number, type, floor)
    "inani-shore-resort": [("101", "Deluxe", 1), ("102", "Deluxe", 1), ("103", "Deluxe", 1), ("201", "Suite", 2), ("202", "Suite", 2)],
    "kolatoli-bay-hotel": [("101", "Standard", 1), ("102", "Standard", 1), ("201", "Deluxe", 2), ("202", "Deluxe", 2)],
    "laboni-point-inn": [("11", "Standard", 1), ("12", "Standard", 1), ("21", "Family", 2)],
    "srimangal-tea-valley-resort": [("C1", "Cottage", 1), ("C2", "Cottage", 1), ("C3", "Cottage", 1)],
    "nilgiri-cloud-retreat": [("1", "Standard", 1)],
}

USERS_DATA = [
    {"name": "Rahim Uddin", "email": "rahim@example.com", "phone": "01711000001", "role": "traveller"},
    {"name": "Karim Hossain", "email": "karim@example.com", "phone": "01711000002", "role": "traveller"},
    {"name": "Nusrat Jahan", "email": "nusrat@example.com", "phone": "01712345678", "role": "traveller"},
    {"name": "Tanvir Ahmed", "email": "tanvir@example.com", "phone": "01898765432", "role": "traveller"},
    {"name": "Farhana Rahman", "email": "farhana@example.com", "phone": "01555123456", "role": "traveller"},
    {"name": "Rafiq Islam", "email": "rafiq@example.com", "phone": "01911222333", "role": "traveller"},
    {"name": "Ayesha Siddiqua", "email": "manager@ghurbodesh.com", "phone": "01711000009", "role": "hotel_manager"},
    {"name": "Kamal Uddin", "email": "frontdesk@ghurbodesh.com", "phone": "01711000010", "role": "frontdesk"},
    {"name": "Shirin Sultana", "email": "supervisor@ghurbodesh.com", "phone": "01711000013", "role": "frontdesk"},
    {"name": "Babul Mia", "email": "housekeeping@ghurbodesh.com", "phone": "01711000014", "role": "frontdesk"},
    {"name": "Liton Das", "email": "cashier@ghurbodesh.com", "phone": "01711000015", "role": "frontdesk"},
    {"name": "Rupa Akter", "email": "merchant@ghurbodesh.com", "phone": "01711000011", "role": "merchant"},
    {"name": ADMIN_NAME, "email": "admin@ghurbodesh.com", "phone": "01711000012", "role": "admin"},
]


def img(photo_id):
    return f"https://images.unsplash.com/photo-{photo_id}?auto=format&fit=crop&w=600&q=80"


# Property & Room Listings (Farzad): (name, type, rate, capacity, amenities, description, image, status)
ROOM_LISTINGS_DATA = [
    ("Tea Garden Suite", "Suite", 8500, 3, ["Wi-Fi", "Air conditioning", "Breakfast"], "Spacious suite with a private balcony over the tea garden and morning breakfast.", "1590490360182-c33d57733427", "published"),
    ("Heritage Double Room", "Double", 5200, 2, ["Wi-Fi", "Air conditioning", "Balcony"], "Classic double room with courtyard views.", "1566665797739-1674de7a421a", "published"),
    ("Family Courtyard Room", "Family", 9800, 5, ["Wi-Fi", "Air conditioning", "Kitchenette", "Parking"], "Large family room with a kitchenette and parking.", "1582719478250-c89cae4dc85b", "draft"),
    ("Standard Single Room", "Single", 3000, 1, ["Wi-Fi", "Air conditioning"], "Cosy room for solo travellers with fast Wi-Fi.", "1631049307264-da0ec9d70304", "published"),
    ("Garden View Twin Room", "Twin", 4600, 2, ["Wi-Fi", "Air conditioning"], "Twin beds overlooking the garden.", "1595576508898-0ad5c879a061", "published"),
    ("Executive Corner Suite", "Suite", 12000, 4, ["Wi-Fi", "Air conditioning", "Breakfast"], "Corner suite with a work desk and breakfast.", "1618773928121-c32242e63f39", "draft"),
]

# Local Souvenir Storefront (Farzad), prices in BDT: (name, category, district, price, stock, tag, description, image, featured)
SOUVENIRS_DATA = [
    ("Terracotta elephant", "Pottery", "Dhaka", 650, 20, "Clay", "Hand-moulded terracotta elephant made by Dhamrai artisans.", "1610701596007-11502861dcfa", True),
    ("Handwoven jute basket", "Weaving", "Tangail", 850, 15, "Jute", "Golden jute storage basket woven by rural cooperatives.", "1595408076683-5d11691724c7", True),
    ("Nakshi kantha quilt", "Textiles", "Jashore", 2400, 12, "Embroidery", "Hand-stitched cotton quilt with folk motifs.", "1584917865442-de89df76afd3", True),
    ("Jamdani woven scarf", "Textiles", "Narayanganj", 3200, 10, "Muslin", "Fine handloom Jamdani scarf from Sonargaon.", "1606760227091-3dd870d97f1d", False),
    ("Brass rickshaw miniature", "Crafts", "Dhaka", 1200, 18, "Metalwork", "Hand-assembled brass rickshaw keepsake.", "1513519245088-0e12902e5a38", False),
    ("Shital Pati woven mat", "Weaving", "Sylhet", 950, 14, "Cane", "Cool murta-cane floor mat woven in Sylhet.", "1540932239986-30128078f3c5", False),
]

# Wishlist & Destination Planner (Tirtho): (code, name, district, category, description)
HERITAGE_SITES_DATA = [
    ("HS-01", "Lalbagh Fort", "Dhaka", "Mughal fort", "17th-century Mughal fort complex in old Dhaka with a mosque, tomb and gardens."),
    ("HS-02", "Ahsan Manzil", "Dhaka", "Palace museum", "The pink riverside palace of the Nawabs of Dhaka, now a national museum."),
    ("HS-03", "Sixty Dome Mosque", "Bagerhat", "UNESCO World Heritage", "15th-century mosque city of Khan Jahan Ali, a UNESCO World Heritage Site."),
    ("HS-04", "Paharpur Buddhist Vihara", "Naogaon", "UNESCO World Heritage", "Ruins of a large 8th-century Buddhist monastery, a UNESCO World Heritage Site."),
    ("HS-05", "Kantajew Temple", "Dinajpur", "Terracotta temple", "18th-century Hindu temple famous for its detailed terracotta panels."),
    ("HS-06", "Mainamati Ruins", "Cumilla", "Archaeological site", "Buddhist-era monasteries and mounds scattered across the Lalmai hills."),
    ("HS-07", "Ramu Buddhist Temples", "Cox's Bazar", "Buddhist heritage", "Centuries-old Buddhist monasteries and the giant reclining Buddha of Ramu."),
    ("HS-08", "Lawachara National Park", "Moulvibazar", "Rainforest", "Evergreen forest beside the tea gardens, home to hoolock gibbons."),
    ("HS-09", "Buddha Dhatu Jadi", "Bandarban", "Golden temple", "Hilltop Theravada temple built in the Myanmar style above Bandarban town."),
]


def application(index, app_id, name, owner, district, address, submitted, status, decided=None, reason=None):
    created = date(f"2026-11-{submitted:02d}T10:00:00+06:00")
    hotel = {
        "name": name, "slug": re.sub(r"[^a-z0-9]+", "-", name.lower()), "applicationId": app_id, "district": district, "address": address,
        "starRating": 3 + index % 2, "amenities": ["Free Wi-Fi", "Parking", "Restaurant"],
        "roomTypes": [{"type": "Standard", "pricePerNight": 3000 + index * 250, "capacity": 2}],
        "owner": {"name": owner, "phone": f"0181100{121 - index:04d}", "email": f"{re.sub(r'[^a-z]+', '.', owner.lower())}@example.com"},
        "tradeLicense": {"number": f"TRAD/{app_id[3:]}/2026", "validUntil": date("2027-06-30")},
        "approvalStatus": status,
        "reviewedAt": date(f"2026-11-{decided:02d}T15:00:00+06:00") if decided else None,
        "reviewedBy": ADMIN_NAME if decided else None,
        "rejectionReason": reason,
    }
    return {"_id": ObjectId(), **check("Hotel", hotel_model.FIELDS, hotel), "createdAt": created}


def seed():
    for name in (HOTELS, ROOMS, BOOKINGS, AUDIT_LOGS, USERS, PAYMENTS, REVIEWS, ROOM_LISTINGS, SOUVENIRS, CARTS, HERITAGE_SITES, WISHLISTS, EMAILS):
        db[name].delete_many({})
    database.ensure_indexes()

    password = hash_password(DEMO_PASSWORD)  # the same password, hashed once
    people = {}
    for u in USERS_DATA:
        people[u["name"]] = new_document(**u, passwordHash=password)
    db[USERS].insert_many(list(people.values()))

    created = [new_document(**check("Hotel", hotel_model.FIELDS, h)) for h in HOTELS_DATA]
    db[HOTELS].insert_many(created)
    apps = [application(i, *row) for i, row in enumerate(APPLICATIONS)]
    db[HOTELS].insert_many(apps)
    db[AUDIT_LOGS].insert_many([
        {"_id": ObjectId(), "action": "hotel.approved" if h["approvalStatus"] == "approved" else "hotel.rejected", "hotel": h["_id"],
         "hotelName": h["name"], "applicationId": h["applicationId"], "performedBy": h["reviewedBy"],
         **({"reason": h["rejectionReason"]} if h.get("rejectionReason") else {}), "createdAt": h["reviewedAt"]}
        for h in apps if h["approvalStatus"] != "pending"
    ])
    by_slug = {h["slug"]: h for h in created}
    # The demo hotel manager runs the verified demo hotels (room listings are limited to a manager's own hotels)
    db[USERS].update_one({"email": "manager@ghurbodesh.com"}, {"$set": {"managedHotels": [h["_id"] for h in created]}})
    # ...and delegated the demo front-desk account to them (Staff Account Delegation)
    # one account for each staff role
    for email, staff_role in [("frontdesk", "agent"), ("supervisor", "supervisor"), ("housekeeping", "housekeeping"), ("cashier", "cashier")]:
        db[USERS].update_one({"email": f"{email}@ghurbodesh.com"}, {"$set": {
            "assignedHotels": [h["_id"] for h in created], "active": True, "staffRole": staff_role, "createdBy": people["Ayesha Siddiqua"]["_id"]}})

    for slug, rooms in ROOMS_FOR.items():
        db[ROOMS].insert_many([new_document(hotel=by_slug[slug]["_id"], roomNumber=number, type=kind, floor=floor, status="available")
                               for number, kind, floor in rooms])
    # one room under maintenance so the room board shows more than one status
    db[ROOMS].update_one({"hotel": by_slug["inani-shore-resort"]["_id"], "roomNumber": "103"}, {"$set": {"status": "maintenance"}})

    today, _ = day_range()
    at = lambda days: today + days * DAY
    inani = by_slug["inani-shore-resort"]

    def front_desk(ref, code, hotel, person, room_type, guests, from_day, stay, amount):
        # Paid guests arriving on the front-desk screen; their check-in code works until the end of the arrival day
        user = people[person]
        return new_booking(bookingRef=ref, confirmationCode=code, hotel=hotel["_id"], user=user["_id"], guestName=person, phone=user["phone"],
                           roomType=room_type, guests=guests, checkInDate=at(from_day), checkOutDate=at(from_day + stay), totalAmount=amount,
                           paymentStatus="paid", paidAt=at(-1), otpExpiresAt=(at(from_day + 1)).timestamp())

    db[BOOKINGS].insert_many([
        front_desk("GD-7Q2K9A", "482917", inani, "Nusrat Jahan", "Deluxe", 2, 0, 2, 19000),
        front_desk("GD-M4XP2R", "731045", inani, "Tanvir Ahmed", "Suite", 3, 0, 3, 48000),
        front_desk("GD-H8TC5W", "905362", inani, "Farhana Rahman", "Deluxe", 1, 5, 2, 19000),
        front_desk("GD-K3NV7D", "264810", by_slug["kolatoli-bay-hotel"], "Rafiq Islam", "Standard", 2, 0, 1, 4500),
    ])

    # Payment & review demo trips (Nafiul) for Rahim Uddin and other guests at Inani Shore Resort
    def trip(ref, code, person, room_type, guests, from_day, stay, rate, **extra):
        user = people[person]
        return new_booking(bookingRef=ref, confirmationCode=code, user=user["_id"], hotel=inani["_id"], guestName=user["name"], phone=user["phone"],
                           roomType=room_type, guests=guests, checkInDate=at(from_day), checkOutDate=at(from_day + stay), totalAmount=rate * stay, **extra)

    def past(from_day, stay):
        return {"status": "checked_out", "paymentStatus": "paid", "paidAt": at(from_day - 10), "checkedInAt": at(from_day), "checkedOutAt": at(from_day + stay)}

    trips = [
        trip("GD-PAY001", "482913", "Rahim Uddin", "Deluxe", 2, 0, 3, 9500),
        trip("GD-PAY002", "739104", "Rahim Uddin", "Suite", 2, 15, 2, 16000),
        trip("GD-REV003", "115577", "Rahim Uddin", "Deluxe", 2, -45, 3, 9500, **past(-45, 3)),
        trip("GD-REV004", "660214", "Rahim Uddin", "Deluxe", 1, 26, 2, 9500, paymentStatus="paid", paidAt=at(-3)),
        trip("GD-REV005", "300111", "Karim Hossain", "Deluxe", 2, -70, 3, 9500, **past(-70, 3)),
        trip("GD-REV006", "300222", "Nusrat Jahan", "Deluxe", 2, -66, 3, 9500, **past(-66, 3)),
        trip("GD-REV007", "300333", "Tanvir Ahmed", "Suite", 2, -62, 2, 16000, **past(-62, 2)),
    ]
    db[BOOKINGS].insert_many(trips)

    invoice = 100001
    for b in (t for t in trips if t["paymentStatus"] == "paid"):
        n = nights(b)
        db[PAYMENTS].insert_one(new_document(
            transactionId=f"TXN{b['bookingRef'][3:]}0000", invoiceNo=f"INV-{invoice}", booking=b["_id"], user=b["user"], method="card",
            paymentReference="Card ending 4242", amount=b["totalAmount"], status="success", createdAt=b["paidAt"],
            items=[{"description": f"{b['roomType']} – {inani['name']}", "qty": n, "rate": b["totalAmount"] / n, "amount": b["totalAmount"]}],
        ))
        invoice += 1

    reviewed = [("GD-REV005", 5, "Very neat and clean, and the staff were friendly.", -55), ("GD-REV006", 4, "Lovely sea view and tasty breakfast.", -56),
                ("GD-REV007", 5, "Great location, will visit again.", -57)]
    for ref, rating, comment, when in reviewed:
        b = next(t for t in trips if t["bookingRef"] == ref)
        db[REVIEWS].insert_one(new_document(booking=b["_id"], hotel=inani["_id"], user=b["user"], rating=rating, comment=comment, createdAt=at(when)))
    refresh_hotel_rating(inani["_id"])

    # Room listings and souvenirs (Farzad)
    t = now()
    db[ROOM_LISTINGS].insert_many([
        new_document(hotel=by_slug["srimangal-tea-valley-resort"]["_id"], roomName=name, roomType=kind, baseRate=rate, guestCapacity=capacity,
                     amenities=amenities, description=description, imageUrl=img(image), status=status, createdAt=t, updatedAt=t)
        for name, kind, rate, capacity, amenities, description, image, status in ROOM_LISTINGS_DATA
    ])
    crafts = [new_document(merchantId="merchant-001", name=name, category=category, district=district, price=price, stock=stock, tag=tag,
                           description=description, imageUrl=img(image), isFeatured=featured, createdAt=t, updatedAt=t)
              for name, category, district, price, stock, tag, description, image, featured in SOUVENIRS_DATA]
    db[SOUVENIRS].insert_many(crafts)
    rahim = people["Rahim Uddin"]
    db[CARTS].insert_one(new_document(user=rahim["_id"], items=[{"product": crafts[0]["_id"], "quantity": 1}, {"product": crafts[1]["_id"], "quantity": 1}]))

    sites = [new_document(code=code, name=name, slug=re.sub(r"[^a-z0-9]+", "-", name.lower()), district=district, category=category,
                          description=description, createdAt=t, updatedAt=t)
             for code, name, district, category, description in HERITAGE_SITES_DATA]
    db[HERITAGE_SITES].insert_many(sites)
    site = lambda code: next(s["_id"] for s in sites if s["code"] == code)
    ago = lambda days: now() - days * DAY
    db[WISHLISTS].insert_one(new_document(user=rahim["_id"], items=[
        {"itemType": "hotel", "item": inani["_id"], "savedAt": ago(6)},
        {"itemType": "site", "item": site("HS-07"), "savedAt": ago(5)},
        {"itemType": "site", "item": site("HS-01"), "savedAt": ago(2)},
    ]))

    print(f"Seeded {len(created)} hotels, {len(apps)} hotel applications, {len(USERS_DATA)} users, {4 + len(trips)} bookings, "
          f"{len(reviewed)} reviews, {len(ROOM_LISTINGS_DATA)} room listings, {len(SOUVENIRS_DATA)} souvenirs and {len(sites)} heritage sites", flush=True)
    demo = [u["email"] for u in USERS_DATA if u["role"] != "traveller" or u["email"] == "rahim@example.com"]
    print(f"Demo accounts (password {DEMO_PASSWORD}): {', '.join(demo)}", flush=True)


if __name__ == "__main__":
    database.connect(config.MONGO_URI)
    seed()
