"""Emails the app has sent, and the email service in use.   /api/emails

    GET  /api/emails/mine      emails sent to the signed-in user (the in-app inbox)
    GET  /api/emails/status    which email service is set up
    GET  /api/emails?limit=    every email (admins)
    POST /api/emails/test      { to } sends a test email and waits for the result (admins)
"""
import html

from flask import Blueprint, g

from auth import require_role
from database import EMAILS, db, escape_regex
from errors import ApiError
from helpers import arg, body, reply, to_int
from mailer import provider, send_mail, sender

bp = Blueprint("emails", __name__)

NAMES = {"brevo": "Brevo email API", "resend": "Resend email API", "smtp": "SMTP"}


@bp.get("/mine")
def my_emails():
    email = g.user.get("email", "")
    emails = list(db[EMAILS].find({"to": {"$regex": f"^{escape_regex(email)}$", "$options": "i"}}).sort("createdAt", -1).limit(50))
    return reply(count=len(emails), emails=emails, service=status_info())


def status_info():
    service = provider()
    name, address = sender()
    return {"provider": service, "name": NAMES.get(service, "Not set up"), "from": f"{name} <{address}>", "configured": service is not None}


@bp.get("/status")
def status():
    return reply(service=status_info())


@bp.get("")
@require_role("admin")
def all_emails():
    limit = min(200, max(1, to_int(arg("limit"), 50)))
    emails = list(db[EMAILS].find({}, {"html": 0}).sort("createdAt", -1).limit(limit))
    return reply(count=len(emails), emails=emails, service=status_info())


@bp.post("/test")
@require_role("admin")
def test_email():
    to = str(body().get("to") or g.user.get("email") or "").strip()
    if "@" not in to:
        raise ApiError(400, "Enter an email address to send the test to")
    record = send_mail(to, "GhurboDesh test email", f"<p>This is a test email from GhurboDesh, sent with {html.escape(status_info()['name'])}.</p>"
                       "<p>If you can read this, booking confirmation codes will reach travellers.</p>", kind="test", wait=True)
    if record["status"] == "failed":
        raise ApiError(502, f"The email service refused the email: {record.get('error')}")
    message = f"Test email sent to {to}" if record["status"] == "sent" else "No email service is set up: the test email is only in the inbox"
    return reply(message=message, email={k: v for k, v in record.items() if k != "html"})
