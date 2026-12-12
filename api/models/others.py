"""The smaller collections. Their documents are built by the API itself, so they need no checks.

rooms          the physical rooms of a hotel for the front desk: hotel, roomNumber, type, floor,
               status (available | occupied | cleaning | maintenance)
payments       one attempt to pay a booking through the demo gateway: transactionId, invoiceNo (only
               when paid), booking, user, method (card | mfs | bank), paymentReference ("Card ending 4242"),
               amount, items [{description, qty, rate, amount}], status (success | failed), failureReason
auditlogs      one entry per admin decision: action (hotel.approved | hotel.rejected), hotel, hotelName,
               applicationId, performedBy, reason
carts          a traveller's souvenir bag: user, items [{product, quantity}]
heritagesites  places travellers can save next to hotels: code (HS-01), name, slug, district, category,
               description, imageUrl
wishlists      one per traveller: user, items [{itemType (hotel | site), item, savedAt}]
"""
from bson import ObjectId

from database import now


def new_document(**data):
    """A document with an _id and createdAt/updatedAt."""
    t = now()
    doc = {"_id": ObjectId()}
    doc.update(data)
    doc.setdefault("createdAt", t)
    doc.setdefault("updatedAt", t)
    return doc
