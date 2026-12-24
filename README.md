# GhurboDesh

**National Tourism Reconstruction & Smart Hospitality Network** – a tourism and hospitality platform for
Bangladesh. It connects travellers, hotel staff and the Tourism Board on one system.

- **Travellers** browse verified hotels, compare up to three side by side (rates, amenities, ratings, distances to
  landmarks) and book a room for their dates (only rooms that are still free can be booked). The 6-digit check-in
  code is emailed to them, and they see and cancel their bookings on "My trips". They pay through a demo payment gateway (card,
  bKash/Nagad/Rocket/Upay or bank) and get a receipt and printable invoice. They can also buy local crafts from the
  souvenir storefront with their trip, and review a hotel after they check out.
  They save hotels and heritage sites to a wishlist that plans the trip by district.
- **Hotel front desks** check guests in and out with the 6-digit code from the booking email, verify ID and assign rooms.
- **Hotel managers** create, edit, publish and remove the room listings guests see.
- **Tourism Board admins** review hotel applications, check trade licenses, and approve or reject them with a
  reason. Owners are notified by email and every decision is kept in an audit log.

Everyone signs in with their own account and sees only what their role allows.

**Stack:** Python, Flask and MongoDB (PyMongo) for the API, with bcrypt passwords and JWT sign-in; React, Vite and Tailwind CSS for the website.

**Team:** 
Group 4
Sadman Zahid Khan
Md Nafiul Hasan
Tirtho Biswas
Farzad Aryan Rahman

## Structure

| Folder | Contents |
|---|---|
| `api/` | Python (Flask) + MongoDB backend. See [`api/README.md`](api/README.md) for setup, code layout and endpoints. |
| `web/` | React + Vite + Tailwind CSS frontend. See [`web/README.md`](web/README.md). |
| `scripts/start.py`, `run-demo.bat`, `reset-demo.bat` | One-step launcher: database, API and website on http://localhost:5000. |

## Run it (one step)
You need **Python 3.10 or newer** from https://www.python.org/downloads/ (on Windows tick *Add python.exe to PATH*),
**Node.js 22 LTS** from https://nodejs.org (20.19 or newer works; it only builds the website) and **Git**.
Installing MongoDB is optional.

**First time:** get the code
```bash
git clone https://github.com/linktothesadman/ghurbodesh.git
```
Clone it into a normal folder such as `C:\projects` rather than OneDrive or Desktop, which OneDrive may sync while files are being written.

**Every time (Windows):** open the `ghurbodesh` folder and double-click **`run-demo.bat`**
(or in PowerShell: `cd ghurbodesh` then `.\run-demo.bat`). It
1. downloads the latest version from GitHub (`git pull`),
2. installs or updates the packages when they changed (the API's Python packages go in `api/.venv`),
3. builds the website,
4. starts the database and the API, which also serves the website, and opens **http://localhost:5000**.

**Mac / Linux, or Windows without the .bat:** `git pull`, then `python3 scripts/start.py` in the `ghurbodesh` folder
(on Windows: `py scripts\start.py`).

Everything is on one address:

| | |
|---|---|
| Website | http://localhost:5000 (demo guide: http://localhost:5000/demo) |
| API | http://localhost:5000/api (e.g. http://localhost:5000/api/hotels) |

**The data is real and is kept.** The app uses MongoDB with the data saved on disk:
- if MongoDB is installed on the computer (or `MONGO_URI` in `api/.env` points to MongoDB Atlas), it uses that;
- otherwise it starts its own MongoDB server, stored in `api/.data/db`.

The first start loads the demo data. After that, bookings, payments, reviews, accounts and everything else you
change stay there when you stop and start again. To start over with the demo data: double-click **`reset-demo.bat`**
(or `python3 scripts/start.py --reset`).

**Signing in:** every demo account uses the password `demo1234`, and the login page has one-click buttons:

| Role | Email |
|---|---|
| Traveller | rahim@example.com |
| Front Desk Agent | frontdesk@ghurbodesh.com |
| Front Desk Supervisor | supervisor@ghurbodesh.com |
| Housekeeping | housekeeping@ghurbodesh.com |
| Accounts / Cashier | cashier@ghurbodesh.com |
| Hotel manager | manager@ghurbodesh.com |
| Tourism Board admin | admin@ghurbodesh.com |

New travellers can create their own account at `/register`.

Keep the window open while using the app and press **Ctrl+C** to stop. The first start downloads MongoDB (once per
computer, kept in `~/.cache/mongodb-binaries`) and the packages, so do it once before a presentation.

<details>
<summary>If something goes wrong</summary>

| Message | Fix |
|---|---|
| `can't open file ... scripts/start.py` | You are in an old copy or the wrong folder. Run `git pull` in the `ghurbodesh` folder, or clone again into a new folder. |
| `git pull` says *Your local changes would be overwritten* | Run `git stash`, then `git pull` (or delete the folder and clone again). `run-demo.bat` does this for the package lock files. |
| `Python 3.10 or newer is not installed` / `Python was not found` | Install Python from python.org with *Add python.exe to PATH* ticked, then close and reopen the terminal. |
| `Node.js ... is too old` / `Node.js is not installed` | Install Node.js 22 LTS, then close and reopen the terminal. |
| `Could not create the Python environment` (Linux) | `sudo apt install python3-venv`, then run it again. |
| `Port 5000 is already in use` | Another copy is still running: close that window (or the program using port 5000). |
| Stuck at `Downloading MongoDB` | Needs internet the first time only; wait, or check the connection or firewall. |
| Old or odd data | `reset-demo.bat` (or `python3 scripts/start.py --reset`) loads the demo data again. |

</details>

### For development
`npm run dev` in `web/` runs the website with live reload at http://localhost:5173, talking to the API on port 5000
(start that first with `python3 scripts/start.py` in the project folder, or `python run.py` in `api/`).

In `api/`, with its Python environment (`api/.venv`, made by the launcher; on Windows `.venv\Scripts\python`,
elsewhere `.venv/bin/python`):

| In `api/` | |
|---|---|
| `python run.py` | API + database (built-in MongoDB when none is running), demo data on first start |
| `python run.py --reset` | same, but loads the demo data again |
| `python app.py` | API only, on the MongoDB in `MONGO_URI` |
| `python seed.py` | load the demo data into `MONGO_URI` (wipes it first) |

## Put it online (Render)

The repository has a `Dockerfile` and a `render.yaml`, so Render builds the website and runs the API as one web service.

1. **Database:** make a free cluster on MongoDB Atlas (cloud.mongodb.com). Under Database Access add a user with a
   password; under Network Access allow `0.0.0.0/0`. Copy the connection string (Connect > Drivers), e.g.
   `mongodb+srv://user:password@cluster0.xxxxx.mongodb.net/ghurbodesh`.
2. **Render:** at dashboard.render.com choose **New > Blueprint**, connect GitHub and pick this repository.
3. Render asks for the settings marked in `render.yaml`: paste `MONGO_URI`, and the keys from your own `api/.env`
   (`GROQ_API_KEY`, `STRIPE_SECRET_KEY`, the Gmail settings). Leave any of them empty to switch that feature off.
4. Deploy. The first start loads the demo data; the site is at `https://<name>.onrender.com`.

On the free plan the site sleeps after 15 minutes without visits and takes about a minute to wake up. Photos that
managers upload are kept only until the next deploy or restart. Render's free plan may block sending email: the
emails then still appear in the in-app inbox.

## Features
| Feature | Website | API |
|---|---|---|
| Sign-in and roles | `/login`, `/register` | `/api/auth` |
| Front-Desk Check-In | `/frontdesk` | `/api/checkin`, `/api/frontdesk` |
| Side-by-Side Hotel Comparison | `/hotels`, `/compare` | `/api/hotels` |
| Hotel Approval Portal | `/admin` | `/api/admin` |
| Demo Payment Gateway & Receipts | `/trips`, `/trips/:ref/pay`, `/receipts/:txn` | `/api/payment` |
| Verified Guest Reviews | `/hotels/:slug/reviews` | `/api/hotels/:id/reviews`, `/api/reviews` |
| Property & Room Listings | `/manage/rooms` | `/api/rooms` |
| Local Souvenir Storefront | `/souvenirs` | `/api/souvenirs`, `/api/cart` |
| Wishlist & Destination Planner | `/explore`, `/wishlist` | `/api/sites`, `/api/wishlist` |

`/demo` lists every screen with the demo data to use.

The features share one database and feed each other: an approved hotel appears for travellers and its manager can
publish rooms; published rooms set the prices travellers see and compare; a paid booking's code checks the guest in,
and the front desk sees the payment and the souvenirs to hand over; checking out lets the guest review the stay, and
verified ratings show on the hotel page and in the comparison. Hearts on the hotel list, hotel page and Explore
save places to the wishlist, which links back to the hotels of each district.

New modules go in the same two apps: a model in `api/models/` and a route file in `api/routes/` (registered in
`api/app.py`), and a page in `web/src/pages/`.
