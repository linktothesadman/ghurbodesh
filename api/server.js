require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
app.use(cors());
app.use(express.json());

// Feature 01: Front-Desk Check-In
app.use("/api/frontdesk", require("./routes/frontdeskRoutes"));
app.use("/api/checkin", require("./routes/checkinRoutes")); // check-in by 6-digit confirmation code
// Feature 02: Side-by-Side Hotel Comparison
app.use("/api/hotels", require("./routes/hotelRoutes"));
// Hotel Approval Portal (Tourism Board admins)
app.use("/api/admin", require("./routes/adminRoutes"));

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
