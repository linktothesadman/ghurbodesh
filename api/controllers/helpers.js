const mongoose = require("mongoose");
const Hotel = require("../models/Hotel");
const { httpError } = require("../middleware/errorHandler");

// Accept either a Mongo _id or a hotel slug (e.g. "sayeman-beach-resort")
async function findHotel(idOrSlug) {
  const query = mongoose.isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug.toLowerCase() };
  const hotel = await Hotel.findOne(query);
  if (!hotel) throw httpError(404, `Hotel not found: ${idOrSlug}`);
  return hotel;
}

// Wraps async controllers so thrown errors reach the error handler
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Start/end of a calendar day in Bangladesh time (UTC+6)
function dayRange(dateStr) {
  const base = dateStr ? new Date(`${dateStr}T00:00:00+06:00`) : null;
  if (base && isNaN(base)) throw httpError(400, "date must be in YYYY-MM-DD format");
  const start = base || new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }) + "T00:00:00+06:00");
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

module.exports = { findHotel, asyncHandler, dayRange, httpError };
