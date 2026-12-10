const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const { httpError } = require("../middleware/errorHandler");

// Find a booking by Mongo _id or booking reference (GD-7Q2K9A) and check it belongs to the user
async function findOwnBooking(idOrRef, user) {
  if (!idOrRef) throw httpError(400, "bookingId is required");
  const key = String(idOrRef).trim();
  const query = mongoose.isValidObjectId(key) ? { _id: key } : { bookingRef: key.toUpperCase() };
  const booking = await Booking.findOne(query).populate("hotel", "name slug district address checkInTime checkOutTime");
  if (!booking) throw httpError(404, "Booking not found");
  if (!booking.user || !booking.user.equals(user._id)) throw httpError(403, "This booking belongs to another user");
  return booking;
}

module.exports = { findOwnBooking };
