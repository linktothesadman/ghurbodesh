const mongoose = require("mongoose");
const RoomListing = require("../models/RoomListing");
const { asyncHandler, findHotel, httpError } = require("./helpers");

// Property & Room Listing CRUD for hotel managers. Guests only see published listings.
const FIELDS = ["roomName", "roomType", "baseRate", "guestCapacity", "amenities", "description", "imageUrl", "status"];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body?.[f] !== undefined).map((f) => [f, body[f]]));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function findListing(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, "Invalid room id");
  const room = await RoomListing.findById(id).populate("hotel", "name slug district");
  if (!room) throw httpError(404, "Room not found");
  return room;
}

// Hotel filter from ?hotel=<id or slug>
async function hotelFilter(req) {
  const key = req.query.hotel || req.query.hotelId;
  return key ? { hotel: (await findHotel(String(key)))._id } : {};
}

// GET /api/rooms?hotel=&type=&status=&search=
exports.listRooms = asyncHandler(async (req, res) => {
  const filter = await hotelFilter(req);
  const { type, status, search } = req.query;
  if (type && type !== "all") filter.roomType = type;
  if (status && status !== "all") filter.status = status;
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ roomName: rx }, { roomType: rx }, { amenities: rx }];
  }
  const rooms = await RoomListing.find(filter).sort({ createdAt: -1, _id: -1 }).populate("hotel", "name slug district");
  res.json({ success: true, count: rooms.length, rooms });
});

// GET /api/rooms/stats/summary?hotel=
exports.roomStats = asyncHandler(async (req, res) => {
  const filter = await hotelFilter(req);
  const [all, published] = await Promise.all([
    RoomListing.countDocuments(filter),
    RoomListing.countDocuments({ ...filter, status: "published" }),
  ]);
  res.json({ success: true, all, published, drafts: all - published });
});

// GET /api/rooms/options – allowed room types and amenities for the form
exports.roomOptions = (req, res) => res.json({ success: true, roomTypes: RoomListing.ROOM_TYPES, amenities: RoomListing.AMENITIES });

// GET /api/rooms/:id
exports.getRoom = asyncHandler(async (req, res) => res.json({ success: true, room: await findListing(req.params.id) }));

// POST /api/rooms  { hotel, roomName, roomType, baseRate, guestCapacity, amenities[], description, imageUrl, status }
exports.createRoom = asyncHandler(async (req, res) => {
  if (!req.body?.hotel) throw httpError(400, "hotel is required");
  const hotel = await findHotel(String(req.body.hotel));
  const room = await RoomListing.create({ ...pick(req.body), hotel: hotel._id });
  await room.populate("hotel", "name slug district");
  res.status(201).json({ success: true, message: room.status === "published" ? "Room published" : "Room saved as draft", room });
});

// PUT /api/rooms/:id
exports.updateRoom = asyncHandler(async (req, res) => {
  const room = await findListing(req.params.id);
  const changes = pick(req.body);
  if (!Object.keys(changes).length) throw httpError(400, "No valid fields to update");
  room.set(changes);
  await room.save();
  res.json({ success: true, message: "Room updated", room });
});

// PATCH /api/rooms/:id/status  { status: published|draft }
exports.setRoomStatus = asyncHandler(async (req, res) => {
  const { status } = req.body || {};
  if (!["published", "draft"].includes(status)) throw httpError(400, "status must be 'published' or 'draft'");
  const room = await findListing(req.params.id);
  room.status = status;
  await room.save();
  res.json({ success: true, message: `Room is now ${status}`, room });
});

// DELETE /api/rooms/:id
exports.deleteRoom = asyncHandler(async (req, res) => {
  const room = await findListing(req.params.id);
  await room.deleteOne();
  res.json({ success: true, message: "Room deleted", id: room._id });
});
