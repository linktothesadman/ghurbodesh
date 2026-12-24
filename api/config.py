"""Settings, read from api/.env (copy .env.example to .env to change them)."""
import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

API_DIR = Path(__file__).resolve().parent
load_dotenv(API_DIR / ".env")

PORT = int(os.getenv("PORT") or 5000)
# On a hosting service (Render sets RENDER=true) the app must listen on every address, not just this computer.
HOST = os.getenv("HOST") or ("0.0.0.0" if os.getenv("RENDER") else "127.0.0.1")
# The address people open the site at, used in links back from Stripe. Render fills RENDER_EXTERNAL_URL in itself.
PUBLIC_URL = (os.getenv("PUBLIC_URL") or os.getenv("RENDER_EXTERNAL_URL") or "").rstrip("/")
MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/ghurbodesh"

# Sign-in tokens are signed with JWT_SECRET. Without one, a random secret is made at start-up
# (everyone signs in again after a restart).
JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_hex(32)
JWT_EXPIRES_IN = os.getenv("JWT_EXPIRES_IN") or "8h"

# Demo payment gateway: how long "talking to the bank" takes, in milliseconds
PAYMENT_DELAY_MS = int(os.getenv("PAYMENT_DELAY_MS") or 1200)

# Email (booking codes, receipts, hotel decisions) is sent through Gmail: SMTP_HOST=smtp.gmail.com, your Gmail
# address as SMTP_USER and a Gmail app password as SMTP_PASS. Without SMTP_HOST, emails are not sent but still
# appear in the in-app inbox (/inbox) and in the terminal.
SMTP_HOST = os.getenv("SMTP_HOST") or ""
SMTP_PORT = int(os.getenv("SMTP_PORT") or 587)
SMTP_USER = os.getenv("SMTP_USER") or ""
SMTP_PASS = os.getenv("SMTP_PASS") or ""
MAIL_FROM = os.getenv("MAIL_FROM") or "GhurboDesh <no-reply@ghurbodesh.test>"

# The website: the built React app (made by the launcher, or "npm run build" in web/)
WEB_DIST = API_DIR.parent / "web" / "dist"


# GhurboBot AI Travel Assistant
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
