const mongoose = require("mongoose");

// Minimal user record. Until login is built, the web app sends the signed-in user's id in the X-User-Id header.
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    role: { type: String, enum: ["traveller", "hotel_manager", "merchant", "admin"], default: "traveller" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("User", userSchema);
