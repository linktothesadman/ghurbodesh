const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    bookingRef: { type: String, required: true, unique: true, uppercase: true }, // e.g. GD-7Q2K9A
    confirmationCode: { type: String, required: true, unique: true, match: /^\d{6}$/ }, // 6-digit code given to the guest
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

// Random 6-digit code that is not already used by another booking
bookingSchema.statics.generateConfirmationCode = async function () {
  for (let i = 0; i < 20; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!(await this.exists({ confirmationCode: code }))) return code;
  }
  throw new Error("Could not generate a unique confirmation code");
};

module.exports = mongoose.model("Booking", bookingSchema);
