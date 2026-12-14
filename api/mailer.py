"""Emails: booking confirmations with the check-in code, receipts, hotel decisions.

Which email service sends them is set in .env (see config.py):
    BREVO_API_KEY   -> Brevo's HTTP API      (https://www.brevo.com)
    RESEND_API_KEY  -> Resend's HTTP API     (https://resend.com)
    SMTP_HOST ...   -> any SMTP server
    none of them    -> not sent; only kept in the inbox below and printed in the terminal

Every email is also saved in the "emails" collection, so it shows in the in-app inbox (/inbox) with
whether it was delivered. Sending happens in the background and never makes a request wait or fail.
"""
import os
import json
import smtplib
import threading
import urllib.error
import urllib.request
from email.message import EmailMessage
from email.utils import parseaddr

from bson import ObjectId

import config
from database import EMAILS, db, now


def provider():
    if config.MAILTRAP_MODE == "smtp":
        return "smtp"

    if config.MAILTRAP_MODE == "live":
        return "mailtrap_live"

    """The email service in use: "brevo", "resend", "smtp" or None."""
    if os.getenv("MAILTRAP_API_TOKEN") and os.getenv("MAILTRAP_INBOX_ID"):
        return "mailtrap"
    if config.BREVO_API_KEY:
        return "brevo"
    if config.RESEND_API_KEY:
        return "resend"
    if config.SMTP_HOST:
        return "smtp"
    return None


def sender():
    """("GhurboDesh", "no-reply@...") from MAIL_FROM."""
    name, address = parseaddr(config.MAIL_FROM)
    return name or "GhurboDesh", address or "no-reply@ghurbodesh.test"


def _post_json(url, headers, payload):
    request = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST",
                                     headers={"Content-Type": "application/json", "Accept": "application/json", **headers})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as err:
        detail = err.read().decode(errors="replace")[:300]
        try:
            detail = json.loads(detail).get("message") or detail
        except ValueError:
            pass
        raise RuntimeError(f"{err.code}: {detail}") from None


def _send_brevo(to, subject, html):
    name, address = sender()
    result = _post_json(config.BREVO_API_URL, {"api-key": config.BREVO_API_KEY}, {
        "sender": {"name": name, "email": address}, "to": [{"email": to}], "subject": subject, "htmlContent": html,
    })
    return result.get("messageId")


def _send_resend(to, subject, html):
    name, address = sender()
    result = _post_json(config.RESEND_API_URL, {"Authorization": f"Bearer {config.RESEND_API_KEY}"}, {
        "from": f"{name} <{address}>", "to": [to], "subject": subject, "html": html,
    })
    return result.get("id")


def _send_smtp(to, subject, html):
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = config.MAIL_FROM, to, subject
    message.set_content("This email needs an HTML-capable reader.")
    message.add_alternative(html, subtype="html")
    if config.SMTP_PORT == 465:
        smtp = smtplib.SMTP_SSL(config.SMTP_HOST, config.SMTP_PORT, timeout=20)
    else:
        smtp = smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=20)
        smtp.starttls()
    with smtp:
        if config.SMTP_USER:
            smtp.login(config.SMTP_USER, config.SMTP_PASS)
        smtp.send_message(message)
    return None


def _send_mailtrap(to, subject, html):
    token = os.environ["MAILTRAP_API_TOKEN"]
    inbox = os.environ["MAILTRAP_INBOX_ID"]

    result = _post_json(
        f"https://sandbox.api.mailtrap.io/api/send/{inbox}",
        {"Authorization": f"Bearer {token}"},
        {
            "from": {
                "email": "bookings@ghurbodesh.com",
                "name": "GhurboDesh"
            },
            "to": [{"email": to}],
            "subject": subject,
            "html": html,
            "category": "GhurboDesh"
        }
    )

    if not result.get("success"):
        raise RuntimeError("Mailtrap rejected the email")

    return next(iter(result.get("message_ids") or []), None)



def _send_mailtrap_live(to, subject, html):
    import mailtrap as mt

    if not config.MAILTRAP_LIVE_API_TOKEN:
        raise RuntimeError("Missing Mailtrap live API token")

    if not config.MAILTRAP_SENDER_EMAIL:
        raise RuntimeError("Missing Mailtrap sender email")

    mail = mt.Mail(
        sender=mt.Address(
            email=config.MAILTRAP_SENDER_EMAIL,
            name=config.MAILTRAP_SENDER_NAME
        ),
        to=[mt.Address(email=to)],
        subject=subject,
        html=html,
        category="GhurboDesh"
    )

    client = mt.MailtrapClient(
        token=config.MAILTRAP_LIVE_API_TOKEN
    )

    response = client.send(mail)

    if not response.get("success"):
        raise RuntimeError("Mailtrap rejected the email")

    return next(
        iter(response.get("message_ids") or []),
        None
    )


SENDERS = {"mailtrap_live": _send_mailtrap_live, "mailtrap": _send_mailtrap, "brevo": _send_brevo, "resend": _send_resend, "smtp": _send_smtp}


def _deliver(record):
    service = record["provider"]
    changes = {"updatedAt": now()}
    if not service:
        changes["status"] = "not_sent"
        print(f"[email] To: {record['to']} | Subject: {record['subject']}  (no email service in .env: see it at /inbox)", flush=True)
    else:
        try:
            changes["providerId"] = SENDERS[service](record["to"], record["subject"], record["html"])
            changes["status"] = "sent"
            changes["sentAt"] = now()
            print(f"[email] Sent with {service} to {record['to']}: {record['subject']}", flush=True)
        except Exception as err:
            changes["status"] = "failed"
            changes["error"] = str(err)
            print(f"[email] Email to {record['to']} was not sent ({service}): {err}", flush=True)
    try:
        db[EMAILS].update_one({"_id": record["_id"]}, {"$set": changes})
    except Exception:
        pass
    record.update(changes)


def send_mail(to, subject, html, kind="general", booking=None, wait=False):
    """Saves the email and sends it in the background (or right away with wait=True). Returns the saved record."""
    if not to:
        return None
    t = now()
    record = {"_id": ObjectId(), "to": str(to).strip().lower(), "subject": subject, "html": html, "kind": kind,
              "booking": booking, "provider": provider(), "status": "sending", "createdAt": t, "updatedAt": t}
    db[EMAILS].insert_one(dict(record))
    if wait:
        _deliver(record)
    else:
        threading.Thread(target=_deliver, args=(record,), daemon=True).start()
    return record
