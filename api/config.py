"""Settings, read from api/.env (copy .env.example to .env to change them)."""
import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

API_DIR = Path(__file__).resolve().parent
load_dotenv(API_DIR / ".env")

PORT = int(os.getenv("PORT") or 5000)
MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/ghurbodesh"

# Sign-in tokens are signed with JWT_SECRET. Without one, a random secret is made at start-up
# (everyone signs in again after a restart).
JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_hex(32)
JWT_EXPIRES_IN = os.getenv("JWT_EXPIRES_IN") or "8h"

# Demo payment gateway: how long "talking to the bank" takes, in milliseconds
PAYMENT_DELAY_MS = int(os.getenv("PAYMENT_DELAY_MS") or 1200)

# Email. Set ONE of these to really send emails (booking codes, receipts, hotel decisions):
#   BREVO_API_KEY   Brevo email API (free: 300 emails a day to anyone, no own domain needed)
#   RESEND_API_KEY  Resend email API
#   SMTP_HOST ...   any SMTP server, e.g. Gmail with an app password
# Without any, emails are not sent but still appear in the in-app inbox (/inbox) and in the terminal.
BREVO_API_KEY = os.getenv("BREVO_API_KEY") or ""
RESEND_API_KEY = os.getenv("RESEND_API_KEY") or ""
BREVO_API_URL = os.getenv("BREVO_API_URL") or "https://api.brevo.com/v3/smtp/email"
RESEND_API_URL = os.getenv("RESEND_API_URL") or "https://api.resend.com/emails"
SMTP_HOST = os.getenv("SMTP_HOST") or ""
SMTP_PORT = int(os.getenv("SMTP_PORT") or 587)
SMTP_USER = os.getenv("SMTP_USER") or ""
SMTP_PASS = os.getenv("SMTP_PASS") or ""
MAIL_FROM = os.getenv("MAIL_FROM") or "GhurboDesh <no-reply@ghurbodesh.test>"

# The website: the built React app (made by the launcher, or "npm run build" in web/)
WEB_DIST = API_DIR.parent / "web" / "dist"


# Mailtrap live email configuration
import os

MAILTRAP_MODE = os.getenv(
    "MAILTRAP_MODE", "sandbox"
).strip().lower()

MAILTRAP_LIVE_API_TOKEN = os.getenv(
    "MAILTRAP_LIVE_API_TOKEN", ""
)

MAILTRAP_SENDER_EMAIL = os.getenv(
    "MAILTRAP_SENDER_EMAIL", ""
)

MAILTRAP_SENDER_NAME = os.getenv(
    "MAILTRAP_SENDER_NAME", "GhurboDesh"
)

# GhurboBot AI Travel Assistant
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
