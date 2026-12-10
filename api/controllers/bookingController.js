const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Review = require("../models/Review");
const { asyncHandler } = require("./helpers");

// GET /api/bookings/mine – the signed-in traveller's trips with what they can do next (pay, review)
exports.myBookings = asyncHandler(async (req, res) => {
  const all = await Booking.find({ user: req.user._id })
    .sort({ checkInDate: 1 })
    .populate("hotel", "name slug district address")
    .populate("room", "roomNumber");
  // upcoming and current stays first (soonest first), then past ones (most recent first)
  const done = (b) => ["checked_out", "cancelled"].includes(b.status);
  const bookings = [...all.filter((b) => !done(b)), ...all.filter(done).reverse()];
  const ids = bookings.map((b) => b._id);
  const [payments, reviews] = await Promise.all([
    Payment.find({ booking: { $in: ids }, status: "success" }).select("booking transactionId invoiceNo"),
    Review.find({ booking: { $in: ids } }).select("booking rating"),
  ]);
  const paid = new Map(payments.map((p) => [String(p.booking), p]));
  const reviewed = new Map(reviews.map((r) => [String(r.booking), r]));
  res.json({
    success: true,
    user: { _id: req.user._id, name: req.user.name, email: req.user.email },
    bookings: bookings.map((b) => ({
      ...b.toJSON(),
      transactionId: paid.get(String(b._id))?.transactionId,
      invoiceNo: paid.get(String(b._id))?.invoiceNo,
      review: reviewed.get(String(b._id)) || null,
      canPay: b.paymentStatus === "unpaid" && b.status !== "cancelled",
      canReview: b.status === "checked_out" && !reviewed.has(String(b._id)),
    })),
  });
});
