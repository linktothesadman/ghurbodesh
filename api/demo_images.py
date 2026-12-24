"""Photos for the demo hotels, room listings and heritage sites.

Hotel and room photos are free photos from Unsplash (Unsplash License), stored in web/public/hotel-images so the
site does not depend on another website. Each file is named after its Unsplash photo id. See CREDITS.md there.

Heritage-site photos are picked up from web/public/site-images/<site-slug>.jpg when such a file exists.
add_demo_images() only fills in pictures that are missing: it never replaces photos a hotel manager uploaded.
"""
import config
from database import HERITAGE_SITES, HOTELS, ROOM_LISTINGS, db

# web/public while developing; only the built copy (web/dist) exists on Render
FOLDERS = (config.WEB_DIST, config.API_DIR.parent / "web" / "public")


def has_file(path):
    return any((folder / path).is_file() for folder in FOLDERS)

# hotel slug -> Unsplash photo ids (first one is the cover photo)
HOTEL_PHOTOS = {
    "inani-shore-resort": ["1540541338287-41700207dee6", "1501117716987-c8c394bb29df", "1507652313519-d4e9174996dd"],
    "kolatoli-bay-hotel": ["1455587734955-081b22074882", "1618773928121-c32242e63f39", "1586611292717-f828b167408c"],
    "laboni-point-inn": ["1549294413-26f195200c16", "1595576508898-0ad5c879a061", "1519046904884-53103b34b206"],
    "srimangal-tea-valley-resort": ["1520250497591-112f2f40a3f4", "1611892440504-42a792e24d32", "1582719478250-c89cae4dc85b"],
    "nilgiri-cloud-retreat": ["1596394516093-501ba68a0ba6", "1582719478250-c89cae4dc85b"],
    "hotel-shanti-nibash": ["1561501900-3701fa6a0864", "1631049307264-da0ec9d70304"],
    "meghna-riverside-hotel": ["1568084680786-a84f91d1153c", "1590490360182-c33d57733427"],
    "paharika-hill-retreat": ["1566073771259-6a8506099945", "1505693416388-ac5ce068fe85"],
    "surma-garden-hotel": ["1535827841776-24afc1e255ac", "1566665797739-1674de7a421a", "1522708323590-d24dbb6b0267"],
    "bay-breeze-inn": ["1582719508461-905c673771fd", "1521783988139-89397d761dce"],
    "padma-view-hotel": ["1606046604972-77cc76aee944", "1512918728675-ed5a9ecdebfd"],
    "tea-valley-lodge": ["1571896349842-33c89424de2d", "1611892440504-42a792e24d32"],
    "green-bengal-suites": ["1600585154340-be6161a56a0c", "1631049035182-249067d7618e"],
    "bengal-grand-hotel": ["1544124499-58912cbddaad", "1631049307264-da0ec9d70304", "1625244724120-1fd1d34d00f6"],
    "royal-kuakata-inn": ["1584132967334-10e028bd69f7", "1559599238-308793637427", "1542314831-068cd1dbfeeb"],
    "sundarban-eco-stay": ["1563911302283-d2bc129e7570", "1590381105924-c72589b9ef3f"],
    "north-star-residence": ["1517840901100-8179e982acb7", "1512918728675-ed5a9ecdebfd", "1625244724120-1fd1d34d00f6"],
    "city-comfort-inn": ["1560347876-aeef00ee58a1", "1631049035182-249067d7618e"],
    "sea-pearl-residence": ["1542314831-068cd1dbfeeb", "1501117716987-c8c394bb29df"],
    "hill-view-guest-house": ["1596394516093-501ba68a0ba6", "1505693416388-ac5ce068fe85"],
}


# room type word -> photo, for rooms that come from a hotel's application and have no photo of their own
ROOM_TYPE_PHOTOS = {
    "suite": "1590490360182-c33d57733427",
    "deluxe": "1618773928121-c32242e63f39",
    "family": "1595576508898-0ad5c879a061",
    "cottage": "1611892440504-42a792e24d32",
    "twin": "1595576508898-0ad5c879a061",
}
DEFAULT_ROOM_PHOTO = "1631049307264-da0ec9d70304"


def photo(photo_id):
    return f"/hotel-images/{photo_id}.jpg"


def hotel_photos(slug):
    return [photo(i) for i in HOTEL_PHOTOS.get(slug, [])]


def room_type_photo(room_type):
    words = (room_type or "").lower()
    return photo(next((p for word, p in ROOM_TYPE_PHOTOS.items() if word in words), DEFAULT_ROOM_PHOTO))


def site_photo(slug):
    for ext in ("jpg", "jpeg", "png", "webp"):
        if has_file(f"site-images/{slug}.{ext}"):
            return f"/site-images/{slug}.{ext}"
    return None


def add_demo_images():
    """Fills in missing demo pictures. Safe to run on every start."""
    for slug, ids in HOTEL_PHOTOS.items():
        db[HOTELS].update_one({"slug": slug, "$or": [{"images": {"$exists": False}}, {"images": []}]},
                              {"$set": {"images": [photo(i) for i in ids]}})
    # room listings saved with an Unsplash link use the local copy instead
    for listing in db[ROOM_LISTINGS].find({"imageUrl": {"$regex": "^https://images.unsplash.com/photo-"}}, {"imageUrl": 1}):
        photo_id = listing["imageUrl"].split("photo-", 1)[1].split("?", 1)[0]
        if has_file(f"hotel-images/{photo_id}.jpg"):
            db[ROOM_LISTINGS].update_one({"_id": listing["_id"]}, {"$set": {"imageUrl": photo(photo_id)}})
    for site in db[HERITAGE_SITES].find({"$or": [{"imageUrl": {"$exists": False}}, {"imageUrl": ""}, {"imageUrl": None}]}, {"slug": 1}):
        image = site_photo(site.get("slug", ""))
        if image:
            db[HERITAGE_SITES].update_one({"_id": site["_id"]}, {"$set": {"imageUrl": image}})
