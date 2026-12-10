const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    bookingRef: { type: String, required: true, unique: true, uppercase: true }, // e.g. GD-7Q2K9A
    confirmationCode: { type: String, required: true, unique: true, match: /^\d{6}$/ }, // 6-digit code given to the guest
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true }, // traveller who booked (empty for walk-ins)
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
    totalAmount: Number, // room charges (BDT)

    // Payment (demo gateway). Souvenirs from the guest's bag are added to the bill when they pay.
    paymentStatus: { type: String, enum: ["unpaid", "paid"], default: "unpaid" },
    paidAt: Date,
    souvenirs: [{ _id: false, product: { type: mongoose.Schema.Types.ObjectId, ref: "Souvenir" }, name: String, quantity: Number, price: Number }],
    souvenirTotal: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

bookingSchema.virtual("nights").get(function () {
  return Math.max(1, Math.round((this.checkOutDate - this.checkInDate) / (24 * 60 * 60 * 1000)));
});
bookingSchema.virtual("amountDue").get(function () {
  return (this.totalAmount || 0) + (this.souvenirTotal || 0);
});
bookingSchema.set("toJSON", { virtuals: true, transform: (doc, ret) => { delete ret.id; return ret; } });

// Random 6-digit code that is not already used by another booking
bookingSchema.statics.generateConfirmationCode = async function () {
  for (let i = 0; i < 20; i++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (!(await this.exists({ confirmationCode: code }))) return code;
  }
  throw new Error("Could not generate a unique confirmation code");
};

module.exports = mongoose.model("Booking", bookingSchema);
