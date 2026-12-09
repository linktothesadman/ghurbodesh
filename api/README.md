# GhurboDesh API (CSE471 Assignment 03)

Express.js + MongoDB backend for two GhurboDesh features:
- **Feature 01: Front-Desk Check-In** (`/api/frontdesk`)
- **Feature 02: Side-by-Side Hotel Comparison** (`/api/hotels`)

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

Seeded booking refs: `GD-7Q2K9A` (Deluxe, today), `GD-M4XP2R` (Suite, today), `GD-K3NV7D` (Kolatoli, today),
`GD-H8TC5W` (5 days ahead, check-in is refused as "too early").

## Endpoints
| # | Method | Endpoint |
|---|---|---|
| 1.1 | GET | /api/frontdesk/hotels/:hotelId/arrivals?date=YYYY-MM-DD |
| 1.2 | GET | /api/frontdesk/bookings/search?ref= or ?phone= |
| 1.3 | GET | /api/frontdesk/hotels/:hotelId/rooms?type=&status= |
| 1.4 | POST | /api/frontdesk/bookings |
| 1.5 | PUT | /api/frontdesk/bookings/:ref/check-in |
| 1.6 | PUT | /api/frontdesk/bookings/:ref/check-out |
| 2.1 | GET | /api/hotels?district=&minStars=&maxPrice=&amenity=&sort= |
| 2.2 | GET | /api/hotels/compare?hotels=slug1,slug2[,slug3,slug4] |
| 2.3 | GET | /api/hotels/:idOrSlug |
| 2.4 | POST | /api/hotels |
| 2.5 | PUT | /api/hotels/:idOrSlug |
| 2.6 | DELETE | /api/hotels/:idOrSlug |
