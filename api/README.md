# GhurboDesh API (CSE471 Assignment 03)

Express.js + MongoDB backend for GhurboDesh. Features so far:
- **Sign-in and roles** (`/api/auth`): bcrypt-hashed passwords, JWT tokens, and role checks on every protected route
- **Feature 01: Front-Desk Check-In** (`/api/checkin` by 6-digit confirmation code, plus `/api/frontdesk` tools)
- **Feature 02: Side-by-Side Hotel Comparison** (`/api/hotels`)
- **Hotel Approval Portal** (`/api/admin`): Tourism Board admins approve or reject hotel applications
- **Demo Payment Gateway & Receipts** (`/api/payment`): pay a booking by card, mobile banking or bank; receipt and printable invoice
- **Verified Guest Reviews** (`/api/hotels/:id/reviews`, `/api/reviews`): only guests who checked out can review, once per stay
- **Property & Room Listings** (`/api/rooms`): hotel managers create, edit, publish and delete room listings
- **Local Souvenir Storefront** (`/api/souvenirs`, `/api/cart`): browse crafts, keep a bag, pay for it with a booking
- **Wishlist & Destination Planner** (`/api/sites`, `/api/wishlist`): save hotels and heritage sites, planned by district

## Run it
To run the API and the website together, use `npm run demo` in the project folder (or `run-demo.bat` on Windows),
see the main README. To run only the API:

All commands below are run from inside the `api/` folder (`cd api`).

1. Install Node.js 20.19+ (22 LTS recommended). MongoDB is optional, see `npm run demo` below.
2. `npm install`
3. Copy `.env.example` to `.env` (`cp .env.example .env`; Windows Command Prompt: `copy .env.example .env`), set `PORT` to the **last 4 digits of your student ID**, and set `MONGO_URI`.
4. `npm run seed`  (loads sample hotels, users, bookings, payments, reviews, room listings, souvenirs and heritage sites; dates are relative to *today*)
5. `npm start`  → `GhurboDesh API running on http://127.0.0.1:<PORT>`

No MongoDB on your computer? Skip steps 4–5 and run `npm run demo`: it starts a temporary MongoDB, loads the
demo data and starts the API in one go. The first run downloads MongoDB (about 100 MB); the data resets each time
you stop it with Ctrl+C.

If `npm run seed` or `npm start` says `connect ECONNREFUSED 127.0.0.1:27017`, MongoDB is not running: start the
MongoDB service, use an Atlas connection string in `MONGO_URI`, or use `npm run demo`.

## Postman
Import `GhurboDesh.postman_collection.json`, then edit the collection variable `baseUrl` to `http://127.0.0.1:<PORT>`.

Run **"Sign in (run first)"** first: it signs in each demo account and saves their tokens, which the other
folders use. Then run the requests **in order** (1.1 → 1.6, 2.1 → 2.6, 5.1 → 5.17, then 6.1 → 6.9). Check-in, check-out and delete change data,
so if you need to retake a screenshot, run `npm run seed` again to reset everything.

Seeded bookings (ref / 6-digit confirmation code):

| Ref | Code | Notes |
|---|---|---|
| `GD-7Q2K9A` | `482917` | Inani Shore, Deluxe, arrives today |
| `GD-M4XP2R` | `731045` | Inani Shore, Suite, arrives today |
| `GD-K3NV7D` | `264810` | Kolatoli Bay, Standard, arrives today |
| `GD-H8TC5W` | `905362` | 5 days ahead, check-in is refused as "too early" |

Trips for the payment and review demo (signed in as Rahim Uddin, `rahim@example.com`):

| Ref | Code | Notes |
|---|---|---|
| `GD-PAY001` | `482913` | Unpaid, arrives today: pay it (his bag already holds 2 souvenirs), then check in at the front desk |
| `GD-PAY002` | `739104` | Unpaid, in 15 days |
| `GD-REV003` | `115577` | Checked out and paid: can be reviewed |
| `GD-REV004` | `660214` | Paid, upcoming: not reviewable yet |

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

The signed-in admin is recorded as the reviewer in the audit log.

### Sign-in and roles
| # | Method | Endpoint |
|---|---|---|
| 0.1 | POST | /api/auth/login `{ email, password }` → `{ token, user }` |
| 0.2 | POST | /api/auth/register `{ name, email, password (8+ characters), phone? }` (new travellers) |
| 0.3 | GET | /api/auth/me |

Send the token as `Authorization: Bearer <token>` (`?token=` also works, used for the printable invoice link).
Passwords are stored as bcrypt hashes. Tokens are signed with `JWT_SECRET` from `.env` and last `JWT_EXPIRES_IN`
(default 8h); without a secret, a random one is made each time the API starts, so everyone signs in again.

Demo accounts (password `demo1234` for all):

| Role | Email | Can use |
|---|---|---|
| Traveller | rahim@example.com (also karim@, nusrat@, tanvir@, farhana@, rafiq@example.com) | bookings, payments, reviews, bag, wishlist |
| Front desk | frontdesk@ghurbodesh.com | `/api/checkin`, `/api/frontdesk` |
| Hotel manager | manager@ghurbodesh.com | front desk, plus creating and editing room listings |
| Merchant | merchant@ghurbodesh.com | creating and editing souvenirs |
| Tourism Board admin | admin@ghurbodesh.com | everything, including `/api/admin`, hotel edits and `/api/users` |

Browsing (hotels, comparison, rooms, souvenirs, heritage sites, reviews) needs no token. Without a token protected
routes answer 401; with a role that is not allowed, 403.

### Payments, reviews, bookings
| # | Method | Endpoint |
|---|---|---|
| 4.1 | GET | /api/bookings/mine (the user's trips, with `canPay` / `canReview`) |
| 4.2 | GET | /api/payment/summary/:bookingId (bill lines, plus the souvenir bag that can be added) |
| 4.3 | POST | /api/payment/checkout `{ bookingId, method: card\|mfs\|bank, includeSouvenirs?, ...details }` |
| 4.4 | GET | /api/payment/receipt/:txnId |
| 4.5 | GET | /api/payment/invoice/:txnId (printable HTML) |
| 4.6 | GET | /api/payment/history |
| 4.7 | GET | /api/hotels/:idOrSlug/reviews?page=&limit= |
| 4.8 | GET | /api/hotels/:idOrSlug/rating-summary (average and 1-5 star counts) |
| 4.9 | GET | /api/bookings/:bookingId/review-eligibility |
| 4.10 | POST | /api/reviews `{ bookingId, rating: 1-5, comment }` |

`bookingId` can be the booking's `_id` or its reference (`GD-PAY001`). Payment details per method:
card `{ cardholderName, cardNumber, expiry: "MM/YY", cvv }`, mfs `{ operator: bKash|Nagad|Rocket|Upay, number, otp }`,
bank `{ bankName, accountNumber, branch }`. The demo gateway declines a card ending in `0002`, any OTP other than
`123456`, and a bank account ending in `0000` (HTTP 402 with the reason). Set `PAYMENT_DELAY_MS` to change the
simulated gateway delay (default 1200).

With `includeSouvenirs: true` the items in the user's bag are added to the bill, taken out of stock and the bag is
emptied once the payment goes through. A booking becomes reviewable when the front desk checks the guest out.

### Room listings and souvenirs
These are also in the Postman collection (folders "Property & Room Listings" and "Local Souvenir Storefront").

| # | Method | Endpoint |
|---|---|---|
| 5.1 | POST | /api/rooms `{ hotel, roomName, roomType, baseRate, guestCapacity, amenities[], description, imageUrl, status: "published" }` |
| 5.2 | POST | /api/rooms (same, with `status: "draft"`) |
| 5.3 | GET | /api/rooms?hotel=&type=&status=&search= |
| 5.4 | GET | /api/rooms/stats/summary?hotel= |
| 5.5 | GET | /api/rooms/:id |
| 5.6 | PUT | /api/rooms/:id |
| 5.7 | PATCH | /api/rooms/:id/status `{ status: published\|draft }` |
| 5.8 | DELETE | /api/rooms/:id |
| 5.9 | POST | /api/souvenirs `{ name, category, district, price, stock, tag, description, imageUrl, isFeatured }` |
| 5.10 | GET | /api/souvenirs?search=&district=&category=&sort=featured\|price_asc\|price_desc\|newest |
| 5.11 | GET | /api/souvenirs/:id |
| 5.12 | PUT | /api/souvenirs/:id |
| 5.13 | GET | /api/cart (the signed-in traveller's bag) |
| 5.14 | POST | /api/cart/items `{ productId, quantity? }` |
| 5.15 | PATCH | /api/cart/items/:productId `{ quantity }` |
| 5.16 | DELETE | /api/cart/items/:productId |
| 5.17 | DELETE | /api/souvenirs/:id |

`hotel` is a hotel's id or slug. Creating a room or souvenir saves its id in the collection's `roomId` / `productId`
variable for the requests after it, and the bag requests use the traveller's token.

Room types: Suite, Double, Family, Single, Twin. Amenities: Wi-Fi, Air conditioning, Breakfast, Parking, Balcony,
Kitchenette. Souvenir categories: Pottery, Weaving, Textiles, Crafts. Prices are in BDT.

### Wishlist & Destination Planner
Also in the Postman collection (folder "Wishlist & Destination Planner"). The wishlist requests act as the user in
signed-in traveller; Rahim Uddin starts with Inani Shore Resort, Ramu Buddhist Temples and Lalbagh Fort saved.

| # | Method | Endpoint |
|---|---|---|
| 6.1 | GET | /api/sites?q=&district= (heritage sites) |
| 6.2 | GET | /api/sites/:idOrSlug |
| 6.3 | GET | /api/wishlist → `{ count, districtCount, items[], plan[{ district, hotels, sites, items[] }] }` |
| 6.4 | POST | /api/wishlist `{ itemType: "hotel" \| "site", itemId }` (201 saved, 200 already saved) |
| 6.5 | POST | /api/wishlist (a heritage site) |
| 6.6 | POST | /api/wishlist (same item again: no duplicate) |
| 6.7 | POST | /api/wishlist with a pending hotel → 404 (only approved hotels are public) |
| 6.8 | POST | /api/wishlist with a bad `itemType` → 400 |
| 6.9 | DELETE | /api/wishlist/:itemType/:itemId |

`itemId` is an id or a slug. The website flips the heart at once and syncs in the background (optimistic update).
