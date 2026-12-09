const mongoose = require("mongoose");

// One entry per admin decision, so every approval or rejection can be traced later
const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ["hotel.approved", "hotel.rejected"], required: true },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: "Hotel", required: true },
    hotelName: String,
    applicationId: String,
    performedBy: { type: String, required: true },
    reason: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
