const mongoose = require("mongoose");

const ROOM_TYPES = ["Suite", "Double", "Family", "Single", "Twin"];
const AMENITIES = ["Wi-Fi", "Air conditioning", "Breakfast", "Parking", "Balcony", "Kitchenette"];

// A room listing a hotel manager publishes for guests (Property & Room Listing CRUD)
const roomListingSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true, index: true },
    roomName: { type: String, required: true, trim: true },
    roomType: { type: String, required: true, enum: ROOM_TYPES },
    baseRate: { type: Number, required: true, min: 1 }, // BDT per night
    guestCapacity: { type: Number, required: true, min: 1, max: 10, validate: Number.isInteger },
    amenities: [{ type: String, enum: AMENITIES }],
    description: { type: String, default: "", trim: true },
    imageUrl: { type: String, default: "", trim: true },
    status: { type: String, enum: ["published", "draft"], default: "draft" },
  },
  { timestamps: true, versionKey: false }
);

roomListingSchema.statics.ROOM_TYPES = ROOM_TYPES;
roomListingSchema.statics.AMENITIES = AMENITIES;

module.exports = mongoose.model("RoomListing", roomListingSchema);
