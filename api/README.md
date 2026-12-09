# GhurboDesh API (CSE471 Assignment 03)

Express.js + MongoDB backend for GhurboDesh. Features so far:
- **Feature 01: Front-Desk Check-In** (`/api/checkin` by 6-digit confirmation code, plus `/api/frontdesk` tools)
- **Feature 02: Side-by-Side Hotel Comparison** (`/api/hotels`)
- **Hotel Approval Portal** (`/api/admin`): Tourism Board admins approve or reject hotel applications

## Run it
All commands below are run from inside the `api/` folder (`cd api`).

1. Install Node.js 18+ and MongoDB (local, or a free MongoDB Atlas cluster).
2. `npm install`
3. Copy `.env.example` to `.env`, set `PORT` to the **last 4 digits of your student ID**, and set `MONGO_URI`.
4. `npm run seed`  (loads 5 sample hotels, rooms and 4 bookings for *today*)
5. `npm start`  → `GhurboDesh API running on http://127.0.0.1:<PORT>`

## Postman
Import `GhurboDesh.postman_collection.json`, then edit the collection variable `baseUrl` to `http://127.0.0.1:<PORT>`.

Run the requests **in order** (1.1 → 1.6, then 2.1 → 2.6). Check-in, check-out and delete change data,
so if you need to retake a screenshot, run `npm run seed` again to reset everything.

Seeded bookings (ref / 6-digit confirmation code):

| Ref | Code | Notes |
|---|---|---|
| `GD-7Q2K9A` | `482917` | Inani Shore, Deluxe, arrives today |
| `GD-M4XP2R` | `731045` | Inani Shore, Suite, arrives today |
| `GD-K3NV7D` | `264810` | Kolatoli Bay, Standard, arrives today |
| `GD-H8TC5W` | `905362` | 5 days ahead, check-in is refused as "too early" |

## Endpoints
| # | Method | Endpoint |
|---|---|---|
| 1.1 | GET | /api/frontdesk/hotels/:hotelId/arrivals?date=YYYY-MM-DD |
| 1.2 | GET | /api/frontdesk/bookings/search?ref= or ?code= or ?phone= |
| 1.3 | GET | /api/frontdesk/hotels/:hotelId/rooms?type=&status= |
| 1.4 | POST | /api/frontdesk/bookings |
| 1.5 | PUT | /api/frontdesk/bookings/:ref/check-in |
| 1.6 | PUT | /api/frontdesk/bookings/:ref/check-out |
| 1.7 | GET | /api/checkin/:code (look up a booking by its 6-digit code) |
| 1.8 | POST | /api/checkin `{ code, roomNumber?, idType?, idNumber? }` (confirmed → checked_in) |
| 1.9 | POST | /api/checkin/checkout `{ code }` |
| 2.1 | GET | /api/hotels?district=&minStars=&maxPrice=&amenity=&sort= |
| 2.2 | GET | /api/hotels/compare?ids=id1,id2[,id3] (IDs or slugs, 2 to 3 hotels; `?hotels=` also works) |
| 2.3 | GET | /api/hotels/:idOrSlug |
| 2.4 | POST | /api/hotels |
| 2.5 | PUT | /api/hotels/:idOrSlug |
| 2.6 | DELETE | /api/hotels/:idOrSlug |
| 3.1 | GET | /api/admin/stats (total, pending, verified, rejected) |
| 3.2 | GET | /api/admin/hotels?status=pending\|approved\|rejected\|all&q=&page=&limit= |
| 3.3 | GET | /api/admin/pending-hotels (same as 3.2 with status=pending) |
| 3.4 | GET | /api/admin/hotels/:idOrSlug (details + decision history) |
| 3.5 | PATCH | /api/admin/hotels/:idOrSlug/approve |
| 3.6 | PATCH | /api/admin/hotels/:idOrSlug/reject `{ reason }` |
| 3.7 | GET | /api/admin/audit-log?limit= |

Approving makes a hotel show up in `/api/hotels` straight away. Every decision is written to the audit log,
and the owner gets an email. Emails use the SMTP settings in `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASS`, `MAIL_FROM`), or a free Ethereal test inbox when none are set; the preview link is printed in the
server log. A failed email never blocks the decision.

Until login is added, the admin's name for the audit log is read from an `X-Admin-Name` request header.
