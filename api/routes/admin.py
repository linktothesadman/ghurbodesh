"""Hotel Approval Portal (Tourism Board admins).   /api/admin"""
import html
import math

from bson import ObjectId
from flask import Blueprint, g
from pymongo import ReturnDocument

from database import AUDIT_LOGS, HOTELS, contains, db, now
from errors import ApiError
from helpers import arg, body, find_hotel, reply, to_int
from mailer import send_mail
from models import hotel as hotel_model
from models.hotel import STATUSES
from services.inventory_lock import synchronized_inventory

bp = Blueprint("admin", __name__)

LIST_FIELDS = ["name", "slug", "district", "address", "applicationId", "owner", "approvalStatus", "createdAt", "reviewedAt", "rejectionReason", "starRating"]


@bp.get("/stats")
def get_stats():
    """GET /api/admin/stats   Numbers for the dashboard cards."""
    counts = {s: 0 for s in STATUSES}
    for row in db[HOTELS].aggregate([{"$group": {"_id": "$approvalStatus", "count": {"$sum": 1}}}]):
        if row["_id"] in counts:
            counts[row["_id"]] = row["count"]
    return reply(stats={"total": sum(counts.values()), "pending": counts["pending"], "verified": counts["approved"], "rejected": counts["rejected"]})


def _list(status):
    if status != "all" and status not in STATUSES:
        raise ApiError(400, f"status must be one of: all, {', '.join(STATUSES)}")
    page = max(1, to_int(arg("page"), 1))
    limit = min(50, max(1, to_int(arg("limit"), 6)))

    query = {} if status == "all" else {"approvalStatus": status}
    q = arg("q").strip()
    if q:
        query["$or"] = [{"name": contains(q)}, {"owner.name": contains(q)}, {"district": contains(q)}, {"address": contains(q)}, {"applicationId": contains(q)}]

    # pending: newest submissions first; decided: newest decisions first
    sort = [("reviewedAt", -1), ("createdAt", -1)] if status in ("approved", "rejected") else [("createdAt", -1)]
    total = db[HOTELS].count_documents(query)
    hotels = db[HOTELS].find(query, {f: 1 for f in LIST_FIELDS}).sort(sort).skip((page - 1) * limit).limit(limit)
    return reply(status=status, page=page, limit=limit, total=total, pages=max(1, math.ceil(total / limit)),
                 hotels=[hotel_model.to_json(h) for h in hotels])


@bp.get("/hotels")
def list_hotels():
    """GET /api/admin/hotels?status=pending|approved|rejected|all&q=&page=1&limit=6
    Paged list of hotel applications, newest first, with search on hotel name, owner or location."""
    return _list(arg("status") or "all")


@bp.get("/pending-hotels")
def list_pending():
    """GET /api/admin/pending-hotels   Shortcut used by the approval queue."""
    return _list("pending")


@bp.get("/hotels/<id_or_slug>")
def get_hotel(id_or_slug):
    """GET /api/admin/hotels/:idOrSlug
    Everything the reviewer needs: hotel info, owner contact, images, trade license and decision history."""
    hotel = find_hotel(id_or_slug)
    history = db[AUDIT_LOGS].find({"hotel": hotel["_id"]}).sort("createdAt", -1).limit(20)
    return reply(hotel=hotel_model.to_json(hotel), history=list(history))


@synchronized_inventory
def decide(id_or_slug, decision):
    hotel = find_hotel(id_or_slug)
    if hotel.get("approvalStatus") != "pending":
        raise ApiError(409, f"This application is already {hotel.get('approvalStatus')}")
    reason = str(body().get("reason") or "").strip()
    if decision == "rejected" and len(reason) < 5:
        raise ApiError(400, "Give a reason for rejection (at least 5 characters)")

    reviewer = g.user.get("name") or "Tourism Board Admin"  # the signed-in admin is recorded as the reviewer
    t = now()
    changes = {"approvalStatus": decision, "reviewedAt": t, "reviewedBy": reviewer, "updatedAt": t}
    if decision == "rejected":
        changes["rejectionReason"] = reason
    # Only update if it is still pending, so two admins can't decide the same application at once
    updated = db[HOTELS].find_one_and_update({"_id": hotel["_id"], "approvalStatus": "pending"}, {"$set": changes}, return_document=ReturnDocument.AFTER)
    if not updated:
        raise ApiError(409, "This application was just reviewed by someone else")

    entry = {"_id": ObjectId(), "action": "hotel.approved" if decision == "approved" else "hotel.rejected", "hotel": updated["_id"],
             "hotelName": updated["name"], "applicationId": updated.get("applicationId"), "performedBy": reviewer, "createdAt": t}
    if decision == "rejected":
        entry["reason"] = reason
    db[AUDIT_LOGS].insert_one(entry)

    # Tell the owner (in the background, so the admin does not wait for the email)
    owner = updated.get("owner") or {}
    name, app_id = html.escape(updated["name"]), updated.get("applicationId")
    if decision == "approved":
        subject = f"{updated['name']} is now verified on GhurboDesh"
        message = (f"<p>Hello {owner.get('name', '')},</p><p>Your hotel <b>{name}</b> ({app_id}) has been approved. "
                   "It is now visible to travellers on GhurboDesh.</p>")
    else:
        subject = f"Update on your GhurboDesh application {app_id}"
        message = (f"<p>Hello {owner.get('name', '')},</p><p>Your application for <b>{name}</b> ({app_id}) was not approved.</p>"
                   f"<p><b>Reason:</b> {reason.replace('<', '&lt;')}</p><p>You can update your details and apply again.</p>")
    send_mail(owner.get("email"), subject, message, kind=f"hotel_{decision}")

    return reply(message=f"{updated['name']} {decision}", hotel=hotel_model.to_json(updated))


@bp.patch("/hotels/<id_or_slug>/approve")
def approve_hotel(id_or_slug):
    """PATCH /api/admin/hotels/:idOrSlug/approve"""
    return decide(id_or_slug, "approved")


@bp.patch("/hotels/<id_or_slug>/reject")
def reject_hotel(id_or_slug):
    """PATCH /api/admin/hotels/:idOrSlug/reject   { reason }"""
    return decide(id_or_slug, "rejected")


@bp.get("/audit-log")
def get_audit_log():
    """GET /api/admin/audit-log?limit=50"""
    limit = min(200, max(1, to_int(arg("limit"), 50)))
    entries = list(db[AUDIT_LOGS].find().sort("createdAt", -1).limit(limit))
    return reply(count=len(entries), entries=entries)
