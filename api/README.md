# GhurboDesh API (CSE471 Assignment 03)

Python (Flask) + MongoDB backend for GhurboDesh. Features so far:
- **Sign-in and roles** (`/api/auth`): bcrypt-hashed passwords, JWT tokens, and role checks on every protected route
- **Feature 01: Front-Desk Check-In** (`/api/checkin` by 6-digit confirmation code, plus `/api/frontdesk` tools)
- **Feature 02: Side-by-Side Hotel Comparison** (`/api/hotels`)
- **Hotel Approval Portal** (`/api/admin`): Tourism Board admins approve or reject hotel applications
- **Demo Payment Gateway & Receipts** (`/api/payment`): pay a booking by card, mobile banking or bank; receipt and printable invoice
- **Verified Guest Reviews** (`/api/hotels/:id/reviews`, `/api/reviews`): only guests who checked out can review, once per stay
- **Property & Room Listings** (`/api/rooms`): hotel managers create, edit, publish and delete room listings
- **Local Souvenir Storefront** (`/api/souvenirs`, `/api/cart`): browse crafts, keep a bag, pay for it with a booking
- **Wishlist & Destination Planner** (`/api/sites`, `/api/wishlist`): save hotels and heritage sites, planned by district
- **Staff Account Delegation** (`/api/staff`, `/api/desk`): hotel managers create staff accounts, give each one a
  staff role and pick the hotels it works at. Staff only see bookings and rooms at those hotels, and no staff role can
  change prices, room listings or staff accounts. A manager can change the role, disable an account (it is signed out
  at once), reset its password or remove it. A password set by the manager must be replaced by the staff member at
  their next sign-in. The roles (`api/services/staff.py`):

  | Staff role | Can do | Cannot do |
  |---|---|---|
  | Front Desk Agent (`agent`) | arrivals, check-in/out, walk-ins, room board | cancel bookings, payments, room status |
  | Front Desk Supervisor (`supervisor`) | everything an agent does, plus cancel a booking, resend a check-in code, move a guest to another room, see payment status | payments, room status |
  | Housekeeping (`housekeeping`) | room board, mark rooms available / cleaning / maintenance | guest bookings, check-in, payments |
  | Accounts / Cashier (`cashier`) | the hotel's payments and invoices, take payment at the desk, see payment status | check-in, walk-ins, room status |

## Run it
The easiest way is `run-demo.bat` on Windows or `python3 scripts/start.py` in the project folder, see the main
README: it runs the database, this API and the website together on http://localhost:5000.

To run only the API, from inside `api/`:

1. Install Python 3.10 or newer.
2. Make its environment and install the packages (the launcher does this for you):
   `python -m venv .venv`, then `.venv/bin/pip install -r requirements.txt`
   (Windows: `py -m venv .venv`, then `.venv\Scripts\pip install -r requirements.txt`).
3. Copy `.env.example` to `.env` (`cp .env.example .env`; Windows Command Prompt: `copy .env.example .env`).
   `PORT` is 5000. Set `JWT_SECRET` to a long random string so sign-ins survive restarts.
4. `.venv/bin/python run.py` (Windows: `.venv\Scripts\python run.py`) → `GhurboDesh running on http://localhost:5000`

`run.py` uses the MongoDB in `MONGO_URI` when one is running (installed on the computer, or MongoDB Atlas).
If none is, it starts its own MongoDB server with the data stored in `api/.data/db` (MongoDB is downloaded the
first time and kept in `~/.cache/mongodb-binaries`). The data is kept between restarts. The demo data (hotels,
users, bookings, payments, reviews, room listings, souvenirs and heritage sites; dates relative to the day it is
loaded) goes in the first time only; `python run.py --reset` loads it again.

With your own MongoDB you can also run the steps separately: `python seed.py` (wipes and loads the demo data), then
`python app.py`.

## Code layout
| File | What it does |
|---|---|
| `run.py` | Starts MongoDB if needed, loads the demo data the first time, then serves the app with waitress |
| `app.py` | The Flask app: registers every route file under its `/api/...` path, serves the website, turns errors into JSON |
| `config.py` | Settings from `.env` |
| `database.py` | The MongoDB connection (`db.hotels`, `db.bookings`, ...) and helpers for ids, dates and JSON |
| `auth.py` | Passwords, JWT tokens, `@require_user` and `@require_role(...)` |
| `helpers.py` | Shared helpers: `reply(...)`, `body()`, `find_hotel(...)`, `day_range(...)`, `find_own_booking(...)` |
| `errors.py` | `ApiError(status, message)`: raise it anywhere to answer `{ "success": false, "message": ... }` |
| `mailer.py` | Emails to owners and travellers (sent through Gmail with the SMTP settings in `.env`); every email is also saved for the in-app inbox |
| `mongodb.py` | Downloads the MongoDB server program the first time |
| `seed.py` | The demo data |
| `models/` | One file per collection: its fields, defaults and checks (`schema.py` is the small checker they use) |
| `routes/` | One file per part of the API, e.g. `routes/hotels.py` for `/api/hotels`, `routes/payment.py` for `/api/payment` |
| `services/checkin.py` | Check-in and check-out, shared by the front desk and the code check-in |

Every route answers JSON in the same shape: `{ "success": true, ... }`, or `{ "success": false, "message": "..." }`
with a 4xx status when something is wrong.

## Postman
Import `GhurboDesh.postman_collection.json`. Its `baseUrl` is `http://localhost:5000`.

Run **"Sign in (run first)"** first: it signs in each demo account and saves their tokens, which the other
folders use. Then run the requests **in order** (1.1 → 1.6, 2.1 → 2.6, 5.1 → 5.17, then 6.1 → 6.9). Check-in, check-out and delete change data,
so if you need to retake a screenshot, run `python run.py --reset` (or `reset-demo.bat`) to load the demo data again.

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
| 1.5 | PUT | /api/frontdesk/bookings/:ref/check-in `{ idType, idNumber, roomNumber, code }` (`code` only for online bookings) |
| 1.6 | PUT | /api/frontdesk/bookings/:ref/check-out |
| 1.7 | GET | /api/checkin/:code (look up a booking by its 6-digit code) |
| 1.8 | POST | /api/checkin `{ code, roomNumber?, idType?, idNumber? }` (confirmed → checked_in) |
| 1.9 | POST | /api/checkin/checkout `{ code }` |
| 1.10 | GET | /api/frontdesk/hotels (the hotels this front-desk account works at) |
| S.1 | GET | /api/staff (manager: my staff, the hotels I can assign and the staff roles) |
| S.2 | POST | /api/staff `{ name, email, phone?, password, staffRole, hotels: [hotelId] }` |
| S.3 | PATCH | /api/staff/:id `{ name?, phone?, staffRole?, hotels?, active?, password? }` |
| S.4 | DELETE | /api/staff/:id |
| S.5 | GET | /api/desk/me (my staff role, what it allows and my hotels) |
| S.6 | GET | /api/desk/hotels/:hotelId/rooms (housekeeping room board) |
| S.7 | PATCH | /api/desk/rooms/:roomId `{ status: available \| cleaning \| maintenance }` |
| S.8 | POST | /api/desk/bookings/:ref/cancel `{ reason }` (supervisor) |
| S.9 | POST | /api/desk/bookings/:ref/resend-code (supervisor) |
| S.10 | POST | /api/desk/bookings/:ref/move-room `{ roomNumber }` (supervisor) |
| S.11 | GET | /api/desk/hotels/:hotelId/payments (cashier) |
| S.12 | GET | /api/desk/hotels/:hotelId/unpaid (cashier) |
| S.13 | POST | /api/desk/bookings/:ref/pay `{ method: cash \| card \| mfs, reference? }` (cashier) |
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
and the owner gets an email. A failed email never blocks the decision (see "Emails" below).

The signed-in admin is recorded as the reviewer in the audit log.

### Sign-in and roles
| # | Method | Endpoint |
|---|---|---|
| 0.1 | POST | /api/auth/login `{ email, password }` → `{ token, user }` |
| 0.2 | POST | /api/auth/register `{ name, email, password (8+ characters), phone? }` (new travellers) |
| 0.3 | GET | /api/auth/me |
| 0.4 | POST | /api/auth/change-password `{ currentPassword, newPassword }` (staff with a password set by their manager must do this before anything else) |

Send the token as `Authorization: Bearer <token>` (`?token=` also works, used for the printable invoice link).
Passwords are stored as bcrypt hashes. Tokens are signed with `JWT_SECRET` from `.env` and last `JWT_EXPIRES_IN`
(default 8h); without a secret, a random one is made each time the API starts, so everyone signs in again.

Demo accounts (password `demo1234` for all):

| Role | Email | Can use |
|---|---|---|
| Traveller | rahim@example.com (also karim@, nusrat@, tanvir@, farhana@, rafiq@example.com) | bookings, payments, reviews, bag, wishlist |
| Front Desk Agent | frontdesk@ghurbodesh.com | `/api/checkin`, `/api/frontdesk` |
| Front Desk Supervisor | supervisor@ghurbodesh.com | the agent's routes, plus cancel / resend code / move room in `/api/desk` |
| Housekeeping | housekeeping@ghurbodesh.com | room board and room status in `/api/desk` |
| Accounts / Cashier | cashier@ghurbodesh.com | payments and taking payment in `/api/desk` |
| Hotel manager | manager@ghurbodesh.com | front desk, plus creating and editing room listings |
| Merchant | merchant@ghurbodesh.com | creating and editing souvenirs |
| Tourism Board admin | admin@ghurbodesh.com | everything, including `/api/admin`, hotel edits and `/api/users` |

Browsing (hotels, comparison, rooms, souvenirs, heritage sites, reviews) needs no token. Without a token protected
routes answer 401; with a role that is not allowed, 403.

### Booking a room
| # | Method | Endpoint |
|---|---|---|
| 7.1 | GET | /api/hotels/:idOrSlug/availability?checkIn=YYYY-MM-DD&checkOut=&guests= (price for the stay and rooms left per room type) |
| 7.2 | POST | /api/bookings `{ hotel, roomType, checkInDate, checkOutDate, guests, phone, guestName? }` |
| 7.3 | POST | /api/bookings/:bookingId/cancel (only unpaid bookings that are not checked in) |
| 7.4 | POST | /api/bookings/:bookingId/resend-code (emails a new check-in code; paid bookings only) |

Only verified hotels can be booked, for up to 30 nights, from today up to a year ahead. A room type is sold out
when every room of that type at the hotel is taken by another confirmed or checked-in booking on any of the
nights. A new booking gets a reference (`GD-XXXXXX`). Once it is paid, a 6-digit check-in code (OTP) is emailed to
the traveller and shown in their Inbox; it is valid for 10 minutes (`OTP_MINUTES` in `.env`), and "Send a new code"
on My trips emails a fresh one. The front desk types that code on the check-in screen (`/api/checkin/:code`) to find
the booking and check the guest in. Walk-ins booked at the desk need no code. Cancelled bookings can't be checked in.
The seeded arrivals for today (GD-7Q2K9A code 482917, GD-M4XP2R code 731045, GD-K3NV7D code 264810) are paid and
their codes work all day.

### Emails
| # | Method | Endpoint |
|---|---|---|
| 8.1 | GET | /api/emails/mine (emails sent to the signed-in user: the in-app inbox) |
| 8.2 | GET | /api/emails/status (which email service is set up) |
| 8.3 | GET | /api/emails?limit= (every email, admins) |
| 8.4 | POST | /api/emails/test `{ to }` (sends a test email and waits for the result, admins) |

Emails (check-in codes, receipts, hotel decisions) are sent through Gmail. In your Google account turn on
2-Step Verification, make an app password at myaccount.google.com/apppasswords, then set in `api/.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourname@gmail.com
SMTP_PASS=the16letterapppassword
MAIL_FROM=GhurboDesh <yourname@gmail.com>
```

Every email is saved in the `emails` collection with its delivery status (`sent`, `failed`, or `not_sent` when
no service is set up), and is printed in the terminal when it is not sent. Travellers can read theirs on the
Inbox page (`/inbox`), so the check-in code is always reachable in the demo. Restart the app after changing `.env`;
admins can then send a test email from the Inbox page.

### Payments, reviews, bookings
| # | Method | Endpoint |
|---|---|---|
| 4.1 | GET | /api/bookings/mine (the user's trips, with `canPay` / `canReview` / `canCancel`) |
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

Card payments go through the Stripe sandbox and need a test key (`STRIPE_SECRET_KEY=sk_test_...` in `api/.env`).
Without one, the site still works: mobile banking and bank payments use the built-in test gateway (references start with
`DEMO-`), the card tab is hidden, and cancelling a paid booking refunds it the same way. `GET /api/payment/options`
tells the website which methods are available.

With `includeSouvenirs: true` the items in the user's bag are added to the bill, taken out of stock and the bag is
emptied once the payment goes through. A booking becomes reviewable only when the front desk checks the guest out: before that (booked or still staying)
`/api/reviews` answers 403, and a booking can be reviewed once (409 after that).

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
