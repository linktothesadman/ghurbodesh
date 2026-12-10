# GhurboDesh

Main repository for the GhurboDesh project.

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
