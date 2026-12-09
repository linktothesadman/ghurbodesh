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
  },
  { timestamps: true }
);

// cheapest room price, used for comparison
hotelSchema.virtual("startingPrice").get(function () {
  return this.roomTypes?.length ? Math.min(...this.roomTypes.map((r) => r.pricePerNight)) : undefined;
});
hotelSchema.set("toJSON", { virtuals: true, versionKey: false, transform: (doc, ret) => { delete ret.id; return ret; } });

module.exports = mongoose.model("Hotel", hotelSchema);
