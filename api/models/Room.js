const mongoose = require("mongoose");

const roomSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    roomNumber: { type: String, required: true },
    type: { type: String, required: true },
    floor: { type: Number, default: 1 },
    status: { type: String, enum: ["available", "occupied", "cleaning", "maintenance"], default: "available" },
  },
  { timestamps: true, versionKey: false }
);
roomSchema.index({ hotel: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model("Room", roomSchema);
