const mongoose = require("mongoose");

// Verified guest review: only one per completed (checked-out) booking
const reviewSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, unique: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true, versionKey: false }
);

// Recalculate the hotel's verified rating after a review is added
reviewSchema.statics.refreshHotelRating = async function (hotelId) {
  const [agg] = await this.aggregate([
    { $match: { hotel: new mongoose.Types.ObjectId(String(hotelId)) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  const verifiedRating = agg ? Math.round(agg.avg * 10) / 10 : 0;
  const verifiedReviewCount = agg ? agg.count : 0;
  await mongoose.model("Hotel").updateOne({ _id: hotelId }, { verifiedRating, verifiedReviewCount });
  return { averageRating: verifiedRating, totalReviews: verifiedReviewCount };
};

module.exports = mongoose.model("Review", reviewSchema);
