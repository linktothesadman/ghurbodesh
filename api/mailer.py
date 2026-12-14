"""Emails: booking confirmations with the check-in code, receipts, hotel decisions.

They are sent through Gmail (SMTP) with the settings in .env (see config.py). Without SMTP_HOST they are not
sent, only kept in the inbox below and printed in the terminal.

Every email is also saved in the "emails" collection, so it shows in the in-app inbox (/inbox) with
whether it was delivered. Sending happens in the background and never makes a request wait or fail.
"""
import smtplib
import threading
from email.message import EmailMessage
from email.utils import parseaddr

from bson import ObjectId

import config
from database import EMAILS, db, now


def provider():
    """The email service in use: "smtp" (Gmail) or None."""
    return "smtp" if config.SMTP_HOST else None


def sender():
    """("GhurboDesh", "no-reply@...") from MAIL_FROM."""
    name, address = parseaddr(config.MAIL_FROM)
    return name or "GhurboDesh", address or "no-reply@ghurbodesh.test"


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


SENDERS = {"smtp": _send_smtp}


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
