# GhurboDesh Web

React + Vite + Tailwind CSS frontend for GhurboDesh.

## Run it
1. Start the API first (see [`../api/README.md`](../api/README.md)).
2. From this folder:
   ```bash
   npm install
   cp .env.example .env      # set VITE_API_PROXY to the API address, e.g. http://127.0.0.1:5000
   npm run dev               # http://localhost:5173
   ```
3. `npm run build` makes a production build in `dist/`. For a deployed build, set `VITE_API_URL` to the API's address.

## Pages
| Path | Page | Feature |
|---|---|---|
| `/hotels` | Verified hotels with filters; pick up to 3 to compare | Side-by-Side Hotel Comparison |
| `/compare?ids=…` | Comparison table with the best value in each row highlighted | Side-by-Side Hotel Comparison |
| `/frontdesk` | Check a guest in or out with their 6-digit confirmation code; today's arrivals | Front-Desk Check-In |
| `/admin` | Dashboard: totals and recent applications | Hotel Approval Portal |
| `/admin/applications` | Pending applications | Hotel Approval Portal |
| `/admin/verified`, `/admin/rejected`, `/admin/all` | Hotels by status, with search and paging | Hotel Approval Portal |
| `/admin/hotels/:slug` | Application details, trade license, Approve / Reject | Hotel Approval Portal |

## Structure
```
src/
  components/   shared UI: Sidebar, Header, StatusBadge, Dialog, CodeInput, ...
  layouts/      AdminLayout, StaffLayout (sidebar shells), PublicLayout (traveller top nav)
  pages/        admin/, frontdesk/, hotels/
  lib/          api client, formatting, compare selection state
  index.css     design tokens (colours, fonts, radii) and shared classes
```

The look follows the Figma file "GhurboDesh - Hotel Approval Portal". All colours, fonts and corner radii
live in the `@theme` block in `src/index.css`; change them there to restyle the whole app.
Icons and sample photos exported from Figma are in `public/figma/`.

Login is not built yet: the admin name shown in the header is a placeholder in `src/lib/api.js`.
