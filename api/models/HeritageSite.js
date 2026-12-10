const mongoose = require("mongoose");

// Heritage sites travellers can save to their wishlist next to hotels
const heritageSiteSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true }, // e.g. HS-01
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    district: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    description: { type: String, trim: true, maxlength: 500 },
    imageUrl: { type: String, trim: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("HeritageSite", heritageSiteSchema);
