# GhurboDesh

**National Tourism Reconstruction & Smart Hospitality Network** – a tourism and hospitality platform for
Bangladesh (CSE471, Group 04). It connects travellers, hotel staff and the Tourism Board on one system.

- **Travellers** browse verified hotels, compare up to three side by side (rates, amenities, ratings, distances to
  landmarks) and see their bookings on "My trips". They pay through a demo payment gateway (card,
  bKash/Nagad/Rocket/Upay or bank) and get a receipt and printable invoice. They can also buy local crafts from the
  souvenir storefront with their trip, and review a hotel after they check out.
- **Hotel front desks** check guests in and out with a 6-digit confirmation code, verify ID and assign rooms.
- **Hotel managers** create, edit, publish and remove the room listings guests see.
- **Tourism Board admins** review hotel applications, check trade licenses, and approve or reject them with a
  reason. Owners are notified by email and every decision is kept in an audit log.

**Stack:** Node.js, Express and MongoDB (Mongoose) for the API; React, Vite and Tailwind CSS for the website.

**Team:** Sadman Zahid Khan, Md Nafiul Hasan, Tirtho Biswas, Farzad Aryan Rahman.

## Structure

| Folder | Contents |
|---|---|
| `api/` | Express.js + MongoDB backend. See [`api/README.md`](api/README.md) for setup and endpoints. |
| `web/` | React + Vite + Tailwind CSS frontend. See [`web/README.md`](web/README.md). |

## Quick start
```bash
# terminal 1: API
cd api && npm install && cp .env.example .env && npm run seed && npm start
# terminal 2: website
cd web && npm install && cp .env.example .env && npm run dev
```
Open http://localhost:5173.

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

New modules go in the same two apps: a Mongoose model, controller and route file in `api/`, and a page in `web/src/pages/`.
