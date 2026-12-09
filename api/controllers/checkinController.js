const Booking = require("../models/Booking");
const { asyncHandler, httpError } = require("./helpers");
const { checkInBooking, checkOutBooking } = require("./checkinService");

function readCode(value) {
  const code = String(value || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) throw httpError(400, "Enter the 6-digit confirmation code");
  return code;
}

async function findByCode(code, populate = false) {
  let query = Booking.findOne({ confirmationCode: code });
  if (populate) {
    query = query
      .populate("hotel", "name slug district checkInTime checkOutTime")
      .populate("room", "roomNumber type floor");
  }
  const booking = await query;
  if (!booking) throw httpError(404, "No booking matches this confirmation code");
  return booking;
}

// GET /api/checkin/:code
// Looks up a booking by its 6-digit confirmation code so the desk can review it before checking in
exports.lookup = asyncHandler(async (req, res) => {
  const booking = await findByCode(readCode(req.params.code), true);
  res.json({ success: true, booking });
});

// POST /api/checkin   { code, roomNumber?, idType?, idNumber? }
// Verifies the code, moves the booking from confirmed to checked_in and records the server time
exports.checkIn = asyncHandler(async (req, res) => {
  const booking = await findByCode(readCode(req.body.code));
  await checkInBooking(booking, req.body);
  const where = booking.room ? ` to room ${booking.room.roomNumber}` : "";
  res.json({ success: true, message: `${booking.guestName} checked in${where}`, booking });
});

// POST /api/checkin/checkout   { code }
// Checks the guest out and sends the room for cleaning
exports.checkOut = asyncHandler(async (req, res) => {
  const booking = await findByCode(readCode(req.body.code));
  await checkOutBooking(booking);
  res.json({ success: true, message: `${booking.guestName} checked out`, booking });
});
