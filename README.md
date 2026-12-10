# GhurboDesh

**National Tourism Reconstruction & Smart Hospitality Network** – a tourism and hospitality platform for
Bangladesh. It connects travellers, hotel staff and the Tourism Board on one system.

- **Travellers** browse verified hotels, compare up to three side by side (rates, amenities, ratings, distances to
  landmarks) and see their bookings on "My trips". They pay through a demo payment gateway (card,
  bKash/Nagad/Rocket/Upay or bank) and get a receipt and printable invoice. They can also buy local crafts from the
  souvenir storefront with their trip, and review a hotel after they check out.
  They save hotels and heritage sites to a wishlist that plans the trip by district.
- **Hotel front desks** check guests in and out with a 6-digit confirmation code, verify ID and assign rooms.
- **Hotel managers** create, edit, publish and remove the room listings guests see.
- **Tourism Board admins** review hotel applications, check trade licenses, and approve or reject them with a
  reason. Owners are notified by email and every decision is kept in an audit log.

**Stack:** Node.js, Express and MongoDB (Mongoose) for the API; React, Vite and Tailwind CSS for the website.

**Team:** 
Group 4
Sadman Zahid Khan
Md Nafiul Hasan
Tirtho Biswas
Farzad Aryan Rahman

## Structure

| Folder | Contents |
|---|---|
| `api/` | Express.js + MongoDB backend. See [`api/README.md`](api/README.md) for setup and endpoints. |
| `web/` | React + Vite + Tailwind CSS frontend. See [`web/README.md`](web/README.md). |

## Quick start
You need **Node.js 20.19+** (22 LTS recommended). Run the API and the website in two terminals.

**1. API** (in `api/`)
```bash
cd api
npm install
cp .env.example .env     # Windows Command Prompt: copy .env.example .env
```
Set `PORT` in `api/.env` to the last 4 digits of your student ID, then either:
- **No MongoDB installed:** `npm run demo` starts a temporary database with the demo data and runs the API.
  The first run downloads MongoDB (about 100 MB). Data resets every time you stop it with Ctrl+C.
- **With MongoDB** (installed locally, or a MongoDB Atlas connection string in `MONGO_URI`):
  `npm run seed` once, then `npm start`.

**2. Website** (in `web/`)
```bash
cd web
npm install
npm run dev
```
Open http://localhost:5173. The website finds the API from `PORT` in `api/.env`, so `web/.env` is optional.

## Features
| Feature | Website | API |
|---|---|---|
| Front-Desk Check-In | `/frontdesk` | `/api/checkin`, `/api/frontdesk` |
| Side-by-Side Hotel Comparison | `/hotels`, `/compare` | `/api/hotels` |
| Hotel Approval Portal | `/admin` | `/api/admin` |
| Demo Payment Gateway & Receipts | `/trips`, `/trips/:ref/pay`, `/receipts/:txn` | `/api/payment` |
| Verified Guest Reviews | `/hotels/:slug/reviews` | `/api/hotels/:id/reviews`, `/api/reviews` |
| Property & Room Listings | `/manage/rooms` | `/api/rooms` |
| Local Souvenir Storefront | `/souvenirs` | `/api/souvenirs`, `/api/cart` |
| Wishlist & Destination Planner | `/explore`, `/wishlist` | `/api/sites`, `/api/wishlist` |

The features share one database and feed each other: an approved hotel appears for travellers and its manager can
publish rooms; published rooms set the prices travellers see and compare; a paid booking's code checks the guest in,
and the front desk sees the payment and the souvenirs to hand over; checking out lets the guest review the stay, and
verified ratings show on the hotel page and in the comparison. Hearts on the hotel list, hotel page and Explore
save places to the wishlist, which links back to the hotels of each district.

New modules go in the same two apps: a Mongoose model, controller and route file in `api/`, and a page in `web/src/pages/`.
