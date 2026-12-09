const Room = require("../models/Room");
const { dayRange, httpError } = require("./helpers");

const ID_TYPES = ["NID", "Passport", "Birth Certificate", "Driving License"];

// Checks that a booking can be checked in today.
function assertCanCheckIn(booking) {
  if (booking.status !== "confirmed") throw httpError(409, `Cannot check in: booking is ${booking.status}`);
  const { start: startOfToday, end: endOfToday } = dayRange();
  if (booking.checkInDate >= endOfToday) throw httpError(409, "Too early: check-in date is in the future");
  if (booking.checkOutDate <= startOfToday) throw httpError(409, "This booking's stay has already ended");
}

// Marks a booking as checked in. Optionally verifies an ID document and assigns a room.
async function checkInBooking(booking, { idType, idNumber, roomNumber } = {}) {
  assertCanCheckIn(booking);

  if (idType || idNumber) {
    if (!ID_TYPES.includes(idType)) throw httpError(400, `idType must be one of: ${ID_TYPES.join(", ")}`);
    if (!idNumber || String(idNumber).trim().length < 6) throw httpError(400, "A valid idNumber is required");
  }

  let room;
  if (roomNumber) {
    // Atomically claim the room only if it is still available and matches the booked type
    room = await Room.findOneAndUpdate(
      { hotel: booking.hotel, roomNumber: String(roomNumber), type: booking.roomType, status: "available" },
      { status: "occupied" },
      { new: true }
    );
    if (!room) throw httpError(409, `Room ${roomNumber} is not an available ${booking.roomType} room`);
  }

  if (idType) booking.idDocument = { idType, idNumber: String(idNumber).trim(), verified: true };
  if (room) booking.room = room._id;
  booking.status = "checked_in";
  booking.checkedInAt = new Date();
  try {
    await booking.save();
  } catch (err) {
    if (room) await Room.findByIdAndUpdate(room._id, { status: "available" }); // release the room again
    throw err;
  }
  await booking.populate([
    { path: "room", select: "roomNumber type floor" },
    { path: "hotel", select: "name slug district checkInTime checkOutTime" },
  ]);
  return booking;
}

// Closes the stay and sends the assigned room (if any) to housekeeping.
async function checkOutBooking(booking) {
  if (booking.status !== "checked_in") throw httpError(409, `Cannot check out: booking is ${booking.status}`);
  if (booking.room) await Room.findByIdAndUpdate(booking.room, { status: "cleaning" });
  booking.status = "checked_out";
  booking.checkedOutAt = new Date();
  await booking.save();
  await booking.populate([
    { path: "room", select: "roomNumber type status" },
    { path: "hotel", select: "name slug district" },
  ]);
  return booking;
}

module.exports = { ID_TYPES, assertCanCheckIn, checkInBooking, checkOutBooking };
