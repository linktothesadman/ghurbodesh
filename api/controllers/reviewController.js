const Review = require("../models/Review");
const { asyncHandler, findHotel, httpError } = require("./helpers");
const { findOwnBooking } = require("./bookingLookup");

// Verified Guest Review System: only guests whose stay is complete (checked out) can review, once per booking.

function eligibility(booking, alreadyReviewed) {
  if (booking.status !== "checked_out") return { eligible: false, reason: "Only guests with a completed stay can review" };
  if (alreadyReviewed) return { eligible: false, reason: "You have already reviewed this stay" };
  return { eligible: true, reason: "Checked out – review pending" };
}

// GET /api/hotels/:idOrSlug/reviews?page=1&limit=3
exports.listReviews = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.idOrSlug);
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || req.query.per_page || 3);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw httpError(400, "page must be 1 or more and limit between 1 and 50");
  }
  const [total, reviews] = await Promise.all([
    Review.countDocuments({ hotel: hotel._id }),
    Review.find({ hotel: hotel._id })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("user", "name")
      .populate("booking", "roomType checkInDate checkOutDate"),
  ]);
  const pages = Math.max(1, Math.ceil(total / limit));
  res.json({
    success: true,
    hotel: { _id: hotel._id, name: hotel.name, slug: hotel.slug },
    reviews: reviews.map((r) => ({
      _id: r._id,
      guestName: r.user?.name || "Guest",
      rating: r.rating,
      comment: r.comment,
      roomType: r.booking?.roomType,
      stayedOn: r.booking?.checkInDate,
      createdAt: r.createdAt,
    })),
    pagination: { page, limit, total, pages, hasPrev: page > 1, hasNext: page < pages },
  });
});

// GET /api/hotels/:idOrSlug/rating-summary
exports.ratingSummary = asyncHandler(async (req, res) => {
  const hotel = await findHotel(req.params.idOrSlug);
  const counts = await Review.aggregate([{ $match: { hotel: hotel._id } }, { $group: { _id: "$rating", count: { $sum: 1 } } }]);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  counts.forEach((c) => { distribution[c._id] = c.count; });
  const total = Object.values(distribution).reduce((a, b) => a + b, 0);
  const average = total ? Math.round((Object.entries(distribution).reduce((t, [s, c]) => t + s * c, 0) / total) * 10) / 10 : 0;
  res.json({ success: true, hotel: { _id: hotel._id, name: hotel.name, slug: hotel.slug, district: hotel.district }, averageRating: average, totalReviews: total, distribution });
});

// GET /api/bookings/:bookingId/review-eligibility
exports.reviewEligibility = asyncHandler(async (req, res) => {
  const booking = await findOwnBooking(req.params.bookingId, req.user);
  const already = await Review.exists({ booking: booking._id });
  res.json({
    success: true,
    ...eligibility(booking, already),
    booking: {
      _id: booking._id,
      bookingRef: booking.bookingRef,
      hotel: { _id: booking.hotel._id, name: booking.hotel.name, slug: booking.hotel.slug },
      roomType: booking.roomType,
      checkInDate: booking.checkInDate,
      checkOutDate: booking.checkOutDate,
      status: booking.status,
    },
  });
});

// POST /api/reviews  { bookingId, rating: 1-5, comment }
exports.createReview = asyncHandler(async (req, res) => {
  const { bookingId, booking_id, rating, comment } = req.body || {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, "rating must be a whole number from 1 to 5");
  if (typeof comment !== "string" || !comment.trim()) throw httpError(400, "comment is required");
  if (comment.trim().length > 1000) throw httpError(400, "comment must be 1000 characters or fewer");

  const booking = await findOwnBooking(bookingId ?? booking_id, req.user);
  if (booking.status !== "checked_out") throw httpError(403, "Only guests with a completed stay (checked out) can review");
  if (await Review.exists({ booking: booking._id })) throw httpError(409, "You have already reviewed this stay");

  const review = await Review.create({ booking: booking._id, hotel: booking.hotel._id, user: req.user._id, rating, comment: comment.trim() });
  const hotelRating = await Review.refreshHotelRating(booking.hotel._id);
  res.status(201).json({ success: true, message: "Thank you for your review", review, hotelRating });
});
