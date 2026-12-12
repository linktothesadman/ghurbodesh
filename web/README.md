# GhurboDesh Web

React + Vite + Tailwind CSS frontend for GhurboDesh.

## Run it
`run-demo.bat` (or `python3 scripts/start.py`) in the project folder builds this website and serves it with the API on http://localhost:5000 (see the main README).
To work on it with live reload:

1. Start the API first (see [`../api/README.md`](../api/README.md)).
2. From this folder (no `.env` needed: it talks to the API on port 5000; set `VITE_API_PROXY` in `web/.env` only to point elsewhere):
   ```bash
   npm install
   npm run dev               # http://localhost:5173
   ```
3. `npm run build` makes a production build in `dist/`; the API serves it on http://localhost:5000. To host the website separately, set `VITE_API_URL` to the API's address.

## Pages
| Path | Page | Feature |
|---|---|---|
| `/hotels` | Verified hotels with filters; pick up to 3 to compare | Side-by-Side Hotel Comparison |
| `/hotels/:slug` | Hotel page: rooms published by its manager, verified reviews, amenities, landmarks | Comparison, Room Listings, Reviews |
| `/compare?ids=…` | Comparison table with the best value in each row highlighted | Side-by-Side Hotel Comparison |
| `/frontdesk` | Check a guest in or out with their 6-digit confirmation code; today's arrivals | Front-Desk Check-In |
| `/admin` | Dashboard: totals and recent applications | Hotel Approval Portal |
| `/admin/applications` | Pending applications | Hotel Approval Portal |
| `/admin/verified`, `/admin/rejected`, `/admin/all` | Hotels by status, with search and paging | Hotel Approval Portal |
| `/admin/hotels/:slug` | Application details, trade license, Approve / Reject | Hotel Approval Portal |
| `/trips` | The traveller's bookings: pay, check-in code, receipt, write a review | Payments, Reviews |
| `/trips/:bookingRef/pay` | Pay by card, mobile banking or bank; add the souvenir bag | Demo Payment Gateway |
| `/receipts/:txnId` | Receipt with a printable invoice | Demo Payment Gateway |
| `/hotels/:slug/reviews` | Rating summary, verified reviews, review form for a completed stay | Verified Guest Reviews |
| `/souvenirs` | Crafts by district and category, and the bag | Local Souvenir Storefront |
| `/manage/rooms` | Hotel manager: add, edit, publish and delete room listings | Property & Room Listings |
| `/explore` | Verified hotels and heritage sites with wishlist hearts | Wishlist & Destination Planner |
| `/wishlist` | Saved places grouped by district, filter by hotels or sites | Wishlist & Destination Planner |
| `/login`, `/register` | Sign in (with one-click demo accounts) and new traveller accounts | Sign-in and roles |
| `/demo` | Demo guide: demo accounts, every screen and the data to use | – |

## Structure
```
src/
  components/   shared UI: Sidebar, Header, StatusBadge, Dialog, CodeInput, ...
  layouts/      AdminLayout, StaffLayout, ManagerLayout (sidebar shells), PublicLayout (traveller top nav)
  pages/        admin/, frontdesk/, hotels/, trips/, souvenirs/, manage/
  lib/          api client, formatting, compare selection, signed-in user and bag (SessionContext)
  index.css     design tokens (colours, fonts, radii) and shared classes
```

The look follows the Figma file "GhurboDesh - Hotel Approval Portal". All colours, fonts and corner radii
live in the `@theme` block in `src/index.css`; change them there to restyle the whole app.
Icons and sample photos exported from Figma are in `public/figma/`.

Everyone signs in at `/login` (or creates a traveller account at `/register`). The token is kept in localStorage and
sent as `Authorization: Bearer …` (see `src/lib/api.js` and `src/lib/SessionContext.jsx`). Pages check the role
with `RequireAuth`: the admin portal is for admins, room listings for hotel managers, the front desk for front-desk
staff and managers, and the traveller pages for any signed-in account. `/demo`, `/login` and `/register` are open.
