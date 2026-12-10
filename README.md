# GhurboDesh – Hotel Approval Portal + Wishlist (CSE471, Group 4)

Tirtho Biswas (23101391) – features:

| # | Feature | Doc reference |
|---|---------|---------------|
| 1 | Dashboard & View Applications | Module 1 – Hotel Approval Portal, Common Workflow #2 |
| 2 | Approve & Reject Applications (reason, email, audit log) | Module 1 – Hotel Approval Portal |
| 3 | Wishlist & Destination Planner | Module 4 – Wishlist & Destination Planner |

**Stack:** React + Tailwind (Vite) frontend, Flask + SQLite backend (port 1391), JWT auth with role checks.

## Run it

### 1. Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows   (Mac/Linux: source venv/bin/activate)
pip install -r requirements.txt
python app.py                  # http://127.0.0.1:1391  (creates + seeds hotel_portal.db automatically)
```
If you have an old `hotel_portal.db` it is upgraded automatically; to start fresh just delete it.

### 2. Frontend (new terminal)
```bash
cd frontend
npm install
npm run dev                    # http://localhost:5173  (/api is proxied to port 1391)
```

### Demo logins
| Role | Email | Password |
|------|-------|----------|
| Admin (Tourism Board) | admin@ghurbodesh.com | admin123 |
| Traveler | traveler@ghurbodesh.com | traveler123 |

## How to demo
1. **Admin:** log in → Dashboard stats → *Hotel Applications* → *View Details* → open the license → **Approve**, or **Reject** with a reason.
   The hotel moves to Verified/Rejected, an `audit_log` row is written and an email is sent/logged.
2. **Traveler:** log in → *Explore* shows only **verified** hotels (approve one as admin and it appears) and heritage sites →
   tap hearts (instant/optimistic) → *My Wishlist* groups saved places by district.

## Email (Nodemailer/Ethereal equivalent)
Without config, emails are printed in the backend console and saved in the `email_outbox` table.
For a real test inbox, create a free account at https://ethereal.email and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
(see `backend/.env.example`) before running `python app.py`, then open the preview inbox on Ethereal.

## API
| Method | Path | Who |
|--------|------|-----|
| POST | /api/auth/login | all |
| GET | /api/dashboard/stats | admin |
| GET | /api/hotels?status=&q=&page=&page_size= | admin |
| GET | /api/admin/pending-hotels | admin |
| GET | /api/hotels/<id> | admin |
| PUT/PATCH | /api/hotels/<id>/approve | admin |
| PUT/PATCH | /api/hotels/<id>/reject  `{reason}` | admin |
| GET | /api/audit-log | admin |
| GET | /api/explore/hotels, /api/explore/sites | traveler |
| GET / POST | /api/wishlist  `{item_type: hotel\|site, item_id}` | traveler |
| DELETE | /api/wishlist/<item_type>/<item_id> | traveler |
