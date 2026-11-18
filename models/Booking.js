const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    bookingRef: { type: String, required: true, unique: true, uppercase: true }, // e.g. GD-7Q2K9A
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    guestName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    roomType: { type: String, required: true },
    guests: { type: Number, default: 1, min: 1 },
    checkInDate: { type: Date, required: true },
    checkOutDate: { type: Date, required: true },
    source: { type: String, enum: ["online", "walk-in"], default: "online" },
    status: { type: String, enum: ["confirmed", "checked_in", "checked_out", "cancelled"], default: "confirmed" },
    idDocument: {
      idType: { type: String, enum: ["NID", "Passport", "Birth Certificate", "Driving License"] },
      idNumber: String,
      verified: { type: Boolean, default: false },
    },
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room" },
    checkedInAt: Date,
    checkedOutAt: Date,
    totalAmount: Number,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("Booking", bookingSchema);
