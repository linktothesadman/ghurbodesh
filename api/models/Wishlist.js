const mongoose = require("mongoose");

// One wishlist per traveller: an array of saved hotels and heritage sites
const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: [
      {
        _id: false,
        itemType: { type: String, enum: ["hotel", "site"], required: true },
        item: { type: mongoose.Schema.Types.ObjectId, required: true }, // Hotel or HeritageSite _id
        savedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("Wishlist", wishlistSchema);
