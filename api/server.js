require("dotenv").config();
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

app.get("/", (req, res) => res.json({ app: "GhurboDesh API", status: "running" }));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000; // set PORT in .env to the last 4 digits of your student ID

connectDB()
  .then(() => app.listen(PORT, () => console.log(`GhurboDesh API running on http://127.0.0.1:${PORT}`)))
  .catch((err) => {
    console.error("Database connection failed:", err.message);
    process.exit(1);
  });
