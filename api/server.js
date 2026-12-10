require("dotenv").config();
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { requireRole } = require("./middleware/currentUser");

const app = express();
app.use(cors());
app.use(express.json());

// Sign in and register (JWT)
app.use("/api/auth", require("./routes/authRoutes"));

const STAFF = ["frontdesk", "hotel_manager", "admin"];

// Feature 01: Front-Desk Check-In (hotel staff)
app.use("/api/frontdesk", requireRole(...STAFF), require("./routes/frontdeskRoutes"));
app.use("/api/checkin", requireRole(...STAFF), require("./routes/checkinRoutes")); // check-in by 6-digit confirmation code
// Feature 02: Side-by-Side Hotel Comparison
app.use("/api/hotels", require("./routes/hotelRoutes"));
// Hotel Approval Portal (Tourism Board admins)
app.use("/api/admin", requireRole("admin"), require("./routes/adminRoutes"));

// Demo Payment Gateway & Receipts, Verified Guest Reviews
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
// Property & Room Listings, Local Souvenir Storefront
app.use("/api/rooms", require("./routes/roomListingRoutes"));
app.use("/api/souvenirs", require("./routes/souvenirRoutes"));
app.use("/api/cart", require("./routes/cartRoutes"));
// Wishlist & Destination Planner
app.use("/api/sites", require("./routes/siteRoutes"));
app.use("/api/wishlist", require("./routes/wishlistRoutes"));
// Accounts (admins only)
app.use("/api/users", requireRole("admin"), require("./routes/userRoutes"));

app.get("/api", (req, res) => res.json({ app: "GhurboDesh API", status: "running" }));

// The website: the built React app in web/dist (made by "npm run build" in web/, or by the launcher).
// Every page that is not an /api route gets index.html, and React picks the page.
const WEB_DIST = path.join(__dirname, "..", "web", "dist");
if (fs.existsSync(path.join(WEB_DIST, "index.html"))) {
  app.use(express.static(WEB_DIST, { index: false, maxAge: "1h" }));
  app.get(/^\/(?!api(\/|$)).*/, (req, res) => res.sendFile(path.join(WEB_DIST, "index.html")));
} else {
  app.get("/", (req, res) => res.json({ app: "GhurboDesh API", status: "running", website: "not built (run npm run build in web/)" }));
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    const srv = app.listen(PORT, () => console.log(`GhurboDesh running on http://localhost:${PORT}`));
    srv.on("error", (err) => {
      console.error(err.code === "EADDRINUSE" ? `Port ${PORT} is already in use: close the other program using it (or another copy of GhurboDesh) and start again.` : err.message);
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error("Database connection failed:", err.message);
    process.exit(1);
  });
