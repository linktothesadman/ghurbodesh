"""Emails to hotel owners and travellers.

With SMTP settings in .env the email is sent; otherwise it is printed in the terminal. Sending happens in
the background and never makes a request wait or fail.
"""
import smtplib
import threading
from email.message import EmailMessage

import config


def _send(to, subject, html):
    if not config.SMTP_HOST:
        print(f"[email] To: {to} | Subject: {subject}  (no SMTP_HOST in .env, so it was not sent)", flush=True)
        return
    try:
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
    except Exception as err:
        print(f"[email] Email to {to} was not sent: {err}", flush=True)


def send_mail(to, subject, html):
    if to:
        threading.Thread(target=_send, args=(to, subject, html), daemon=True).start()
