const mongoose = require("mongoose");

// One attempt to pay for a booking through the demo gateway (successful or declined)
const paymentSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true }, // e.g. TXN3F9A1C2B7D4E
    invoiceNo: { type: String, unique: true, sparse: true },       // only for successful payments, e.g. INV-100001
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    method: { type: String, enum: ["card", "mfs", "bank"], required: true },
    paymentReference: String, // masked: "Card ending 4242", "bkash 017******78"
    amount: { type: Number, required: true, min: 0 },
    items: [{ _id: false, description: String, qty: Number, rate: Number, amount: Number }],
    status: { type: String, enum: ["success", "failed"], required: true },
    failureReason: String,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("Payment", paymentSchema);
