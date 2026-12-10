const mongoose = require("mongoose");

const roomTypeSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },                  // "Standard", "Deluxe", "Suite"
    pricePerNight: { type: Number, required: true, min: 0 }, // BDT
    capacity: { type: Number, default: 2 },
  },
  { _id: false }
);

const hotelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    district: { type: String, required: true },
    address: { type: String, required: true },
    starRating: { type: Number, min: 1, max: 5, required: true },
    guestRating: { type: Number, min: 0, max: 10, default: 0 },
    reviewCount: { type: Number, default: 0 },
    verifiedRating: { type: Number, min: 0, max: 5, default: 0 }, // average of verified guest reviews (1-5)
    verifiedReviewCount: { type: Number, default: 0 },
    amenities: [{ type: String }],
    roomTypes: {
      type: [roomTypeSchema],
      validate: { validator: (v) => v.length > 0, message: "At least one room type is required" },
    },
    distanceFromCenterKm: { type: Number, default: 0 },
    location: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    landmarks: [
      {
        _id: false,
        name: { type: String, required: true },
        distanceKm: { type: Number, required: true, min: 0 },
      },
    ],
    images: [{ type: String }],
    checkInTime: { type: String, default: "14:00" },
    checkOutTime: { type: String, default: "12:00" },
    approvalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },

    // Hotel Approval Portal: what the manager submits and what the admin decides
    applicationId: { type: String, unique: true, sparse: true, uppercase: true }, // e.g. GD-0121
    owner: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
    },
    tradeLicense: {
      number: { type: String, trim: true },
      validUntil: Date,
      documentUrl: String,
    },
    reviewedAt: Date,
    reviewedBy: String,
    rejectionReason: { type: String, trim: true },
  },
  { timestamps: true }
);

// Give every new application a sequential id such as GD-0121
hotelSchema.pre("validate", async function () {
  if (this.applicationId) return;
  const last = await this.constructor.findOne({ applicationId: /^GD-\d+$/ }).sort({ applicationId: -1 }).select("applicationId");
  const next = last ? Number(last.applicationId.slice(3)) + 1 : 1;
  this.applicationId = `GD-${String(next).padStart(4, "0")}`;
});

// cheapest room price, used for comparison
hotelSchema.virtual("startingPrice").get(function () {
  return this.roomTypes?.length ? Math.min(...this.roomTypes.map((r) => r.pricePerNight)) : undefined;
});
hotelSchema.virtual("isVerified").get(function () {
  return this.approvalStatus === "approved";
});
hotelSchema.set("toJSON", { virtuals: true, versionKey: false, transform: (doc, ret) => { delete ret.id; return ret; } });

module.exports = mongoose.model("Hotel", hotelSchema);
