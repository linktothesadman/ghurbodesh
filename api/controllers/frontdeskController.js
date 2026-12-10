const Booking = require("../models/Booking");
const Room = require("../models/Room");
const { findHotel, asyncHandler, dayRange, httpError } = require("./helpers");
const { ID_TYPES, checkInBooking, checkOutBooking } = require("./checkinService");

function makeBookingRef() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let ref = "GD-";
  for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
  return ref;
}

// API 1.1  GET /api/frontdesk/hotels/:hotelId/arrivals?date=YYYY-MM-DD
// Lists the guests expected to arrive at a hotel on a given day (default: today)
exports.getArrivals = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.hotelId);
  const { start, end } = dayRange(req.query.date);
  const filter = { hotel: hotel._id, checkInDate: { $gte: start, $lt: end } };
  if (req.query.status) filter.status = req.query.status;

  const bookings = await Booking.find(filter)
    .populate("room", "roomNumber type")
    .sort({ status: 1, guestName: 1 })
    .select("-hotel");

  const summary = {
    expected: bookings.length,
    checkedIn: bookings.filter((b) => b.status === "checked_in").length,
    pending: bookings.filter((b) => b.status === "confirmed").length,
  };
  res.json({ success: true, hotel: hotel.name, date: start.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }), summary, arrivals: bookings });
});

// API 1.2  GET /api/frontdesk/bookings/search?ref=GD-XXXXXX  or  ?code=123456  or  ?phone=01XXXXXXXXX
// Front desk looks up a reservation by booking reference, confirmation code or the guest's phone number
exports.searchBooking = asyncHandler(async (req, res) => {
  const { ref, code, phone } = req.query;
  if (!ref && !code && !phone) throw httpError(400, "Provide a booking ref, confirmation code or phone number");

  const filter = ref ? { bookingRef: ref.toUpperCase() } : code ? { confirmationCode: String(code).trim() } : { phone };
  const bookings = await Booking.find(filter)
    .populate("hotel", "name slug district checkInTime")
    .populate("room", "roomNumber type floor")
    .sort({ checkInDate: -1 });

  if (!bookings.length) throw httpError(404, "No booking found");
  res.json({ success: true, count: bookings.length, bookings });
});

// API 1.3  GET /api/frontdesk/hotels/:hotelId/rooms?type=Deluxe&status=available
// Shows the room board so the receptionist can pick a room to assign
exports.getRooms = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.hotelId);
  const filter = { hotel: hotel._id, status: req.query.status || "available" };
  if (req.query.type) filter.type = req.query.type;

  const rooms = await Room.find(filter).select("-hotel").sort({ roomNumber: 1 });
  res.json({ success: true, hotel: hotel.name, count: rooms.length, rooms });
});

// API 1.4  POST /api/frontdesk/bookings
// Creates a walk-in reservation at the desk (guest arrives without booking online)
exports.createWalkIn = asyncHandler(async (req, res) => {
  const { hotel: hotelKey, guestName, phone, roomType, guests = 1, nights = 1 } = req.body;
  if (!hotelKey || !guestName || !phone || !roomType) {
    throw httpError(400, "hotel, guestName, phone and roomType are required");
  }
  if (!/^01[3-9]\d{8}$/.test(phone)) throw httpError(400, "phone must be a valid Bangladeshi mobile number (01XXXXXXXXX)");
  if (!Number.isInteger(Number(nights)) || nights < 1) throw httpError(400, "nights must be a whole number of at least 1");

  const hotel = await findHotel(hotelKey);
  const rt = hotel.roomTypes.find((r) => r.type.toLowerCase() === roomType.toLowerCase());
  if (!rt) throw httpError(400, `${hotel.name} has no room type "${roomType}"`);
  if (guests > rt.capacity) throw httpError(400, `${rt.type} rooms hold at most ${rt.capacity} guests`);

  const { start } = dayRange();
  const booking = await Booking.create({
    bookingRef: makeBookingRef(),
    confirmationCode: await Booking.generateConfirmationCode(),
    hotel: hotel._id,
    guestName,
    phone,
    roomType: rt.type,
    guests,
    checkInDate: start,
    checkOutDate: new Date(start.getTime() + nights * 24 * 60 * 60 * 1000),
    source: "walk-in",
    totalAmount: rt.pricePerNight * nights,
  });
  res.status(201).json({ success: true, message: "Walk-in booking created", booking });
});

// API 1.5  PUT /api/frontdesk/bookings/:ref/check-in
// Verifies the guest's ID, assigns a room and marks the booking as checked in
exports.checkIn = asyncHandler(async (req, res) => {
  const { idType, idNumber, roomNumber } = req.body;
  if (!ID_TYPES.includes(idType)) throw httpError(400, `idType must be one of: ${ID_TYPES.join(", ")}`);
  if (!idNumber || String(idNumber).trim().length < 6) throw httpError(400, "A valid idNumber is required");
  if (!roomNumber) throw httpError(400, "roomNumber is required");

  const booking = await Booking.findOne({ bookingRef: req.params.ref.toUpperCase() });
  if (!booking) throw httpError(404, "Booking not found");
  await checkInBooking(booking, { idType, idNumber, roomNumber });

  res.json({ success: true, message: `${booking.guestName} checked in to room ${booking.room.roomNumber}`, booking });
});

// API 1.6  PUT /api/frontdesk/bookings/:ref/check-out
// Closes the stay and sends the room to housekeeping
exports.checkOut = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingRef: req.params.ref.toUpperCase() });
  if (!booking) throw httpError(404, "Booking not found");
  await checkOutBooking(booking);
  res.json({ success: true, message: `${booking.guestName} checked out; room sent for cleaning`, booking });
});
