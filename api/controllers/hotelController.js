const Hotel = require("../models/Hotel");
const Room = require("../models/Room");
const Booking = require("../models/Booking");
const { findHotel, asyncHandler, httpError } = require("./helpers");

const startingPrice = (h) => Math.min(...h.roomTypes.map((r) => r.pricePerNight));

// API 2.1  GET /api/hotels?district=&minStars=&maxPrice=&amenity=&sort=price|rating|stars|distance
// Lists approved hotels with filters, used to pick hotels for comparison
exports.listHotels = asyncHandler(async (req, res) => {
  const { district, minStars, maxPrice, amenity, sort, status } = req.query;
  const filter = {};
  if (status !== "all") filter.approvalStatus = status || "approved";
  if (district) filter.district = new RegExp(`^${district.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  if (minStars) filter.starRating = { $gte: Number(minStars) };
  if (maxPrice) filter["roomTypes.pricePerNight"] = { $lte: Number(maxPrice) };
  if (amenity) filter.amenities = { $all: amenity.split(",").map((a) => a.trim()) };

  let hotels = await Hotel.find(filter).select("name slug district starRating guestRating reviewCount verifiedRating verifiedReviewCount roomTypes amenities distanceFromCenterKm location landmarks images approvalStatus");

  const sorters = {
    price: (a, b) => startingPrice(a) - startingPrice(b),
    rating: (a, b) => b.guestRating - a.guestRating,
    stars: (a, b) => b.starRating - a.starRating,
    distance: (a, b) => a.distanceFromCenterKm - b.distanceFromCenterKm,
  };
  if (sort) {
    if (!sorters[sort]) throw httpError(400, "sort must be one of: price, rating, stars, distance");
    hotels = hotels.sort(sorters[sort]);
  }
  res.json({ success: true, count: hotels.length, hotels });
});

const MAX_COMPARE = 3;

// API 2.2  GET /api/hotels/compare?ids=id1,id2[,id3]   (?hotels=slug1,slug2 also works)
// Side-by-side comparison of 2-3 hotels, with highlighted winners, an amenity matrix and landmark distances
exports.compareHotels = asyncHandler(async (req, res) => {
  const keys = (req.query.ids || req.query.hotels || "").split(",").map((s) => s.trim()).filter(Boolean);
  const unique = [...new Set(keys)];
  if (unique.length < 2 || unique.length > MAX_COMPARE) {
    throw httpError(400, `Provide 2 to ${MAX_COMPARE} different hotels, e.g. ?ids=a,b,c`);
  }
  const found = await Promise.all(unique.map(findHotel));
  // an id and a slug can point to the same hotel, so de-duplicate on the real _id
  const hotels = found.filter((h, i) => found.findIndex((x) => x._id.equals(h._id)) === i);
  if (hotels.length < 2) throw httpError(400, "Provide at least 2 different hotels");

  const rows = hotels.map((h) => ({
    _id: h._id,
    name: h.name,
    slug: h.slug,
    district: h.district,
    starRating: h.starRating,
    guestRating: h.guestRating,
    reviewCount: h.reviewCount,
    startingPrice: startingPrice(h),
    roomTypes: h.roomTypes,
    distanceFromCenterKm: h.distanceFromCenterKm,
    checkInTime: h.checkInTime,
    checkOutTime: h.checkOutTime,
    amenityCount: h.amenities.length,
    location: h.location,
    landmarks: h.landmarks,
    image: h.images?.[0],
  }));

  const best = (fn, pick) => rows.reduce((a, b) => (pick(fn(b), fn(a)) ? b : a)).slug;
  const highlights = {
    lowestPrice: best((r) => r.startingPrice, (x, y) => x < y),
    highestGuestRating: best((r) => r.guestRating, (x, y) => x > y),
    mostStars: best((r) => r.starRating, (x, y) => x > y),
    closestToCenter: best((r) => r.distanceFromCenterKm, (x, y) => x < y),
    mostAmenities: best((r) => r.amenityCount, (x, y) => x > y),
  };

  // amenity -> { hotelSlug: true/false }
  const allAmenities = [...new Set(hotels.flatMap((h) => h.amenities))].sort();
  const amenityMatrix = {};
  for (const a of allAmenities) {
    amenityMatrix[a] = Object.fromEntries(hotels.map((h) => [h.slug, h.amenities.includes(a)]));
  }
  const commonAmenities = allAmenities.filter((a) => hotels.every((h) => h.amenities.includes(a)));

  // landmark -> { hotelSlug: distanceKm or null }
  const allLandmarks = [...new Set(hotels.flatMap((h) => h.landmarks.map((l) => l.name)))].sort();
  const landmarkMatrix = {};
  for (const name of allLandmarks) {
    landmarkMatrix[name] = Object.fromEntries(
      hotels.map((h) => [h.slug, h.landmarks.find((l) => l.name === name)?.distanceKm ?? null])
    );
  }

  res.json({ success: true, compared: rows.length, hotels: rows, highlights, commonAmenities, amenityMatrix, landmarkMatrix });
});

// API 2.3  GET /api/hotels/:idOrSlug
// Full details of one hotel, including live room availability per room type
exports.getHotel = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.idOrSlug);
  const counts = await Room.aggregate([
    { $match: { hotel: hotel._id, status: "available" } },
    { $group: { _id: "$type", available: { $sum: 1 } } },
  ]);
  const availability = Object.fromEntries(hotel.roomTypes.map((r) => [r.type, 0]));
  counts.forEach((c) => (availability[c._id] = c.available));
  res.json({ success: true, hotel, availability });
});

// API 2.4  POST /api/hotels
// Registers a new hotel (starts as "pending" until an admin approves it)
exports.createHotel = asyncHandler(async (req, res) => {
  const { name, slug } = req.body;
  if (!name) throw httpError(400, "name is required");
  const data = {
    ...req.body,
    slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
  };
  const hotel = await Hotel.create(data);
  res.status(201).json({ success: true, message: "Hotel registered", hotel });
});

// API 2.5  PUT /api/hotels/:idOrSlug
// Updates hotel details such as prices, amenities or approval status
exports.updateHotel = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.idOrSlug);
  const { _id, createdAt, updatedAt, ...changes } = req.body; // protect system fields
  hotel.set(changes);
  await hotel.save();
  res.json({ success: true, message: "Hotel updated", hotel });
});

// API 2.6  DELETE /api/hotels/:idOrSlug
// Removes a hotel and its rooms, unless guests are currently staying there
exports.deleteHotel = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.idOrSlug);
  const inHouse = await Booking.countDocuments({ hotel: hotel._id, status: "checked_in" });
  if (inHouse > 0) throw httpError(409, `Cannot delete: ${inHouse} guest(s) currently checked in`);

  const rooms = await Room.deleteMany({ hotel: hotel._id });
  await Booking.updateMany({ hotel: hotel._id, status: "confirmed" }, { status: "cancelled" });
  await hotel.deleteOne();
  res.json({ success: true, message: `${hotel.name} deleted`, roomsRemoved: rooms.deletedCount });
});
