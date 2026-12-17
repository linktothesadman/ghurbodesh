"""roomlistings: rooms a hotel manager publishes for guests (Property & Room Listings)."""
from bson import ObjectId

from models.schema import Field

ROOM_TYPES = ["Suite", "Double", "Family", "Single", "Twin"]
AMENITIES = ["Wi-Fi", "Air conditioning", "Breakfast", "Parking", "Balcony", "Kitchenette"]

FIELDS = {
    "hotel": Field(ObjectId, required=True),
    "roomName": Field(str, required=True, trim=True),
    "inventoryType": Field(str, default="", trim=True),
    "roomType": Field(str, required=True, enum=ROOM_TYPES),
    "baseRate": Field(float, required=True, min=1),  # BDT per night
    "guestCapacity": Field(float, required=True, min=1, max=10, integer=True),
    "amenities": Field(list, of=Field(str, enum=AMENITIES)),
    "description": Field(str, default="", trim=True),
    "imageUrl": Field(str, default="", trim=True),
    "status": Field(str, enum=["published", "draft"], default="draft"),
}
