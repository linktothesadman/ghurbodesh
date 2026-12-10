const mongoose = require("mongoose");

const CATEGORIES = ["Pottery", "Weaving", "Textiles", "Crafts"];

// Local craft sold in the souvenir storefront
const souvenirSchema = new mongoose.Schema(
  {
    merchantId: { type: String, default: "merchant-001", trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CATEGORIES },
    district: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 1 }, // BDT
    stock: { type: Number, default: 0, min: 0, validate: Number.isInteger },
    tag: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    imageUrl: { type: String, default: "", trim: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

souvenirSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model("Souvenir", souvenirSchema);
