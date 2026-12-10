const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const ROLES = ["traveller", "hotel_manager", "frontdesk", "merchant", "admin"];

// Accounts for every role. Passwords are stored only as bcrypt hashes.
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, "Enter a valid email"] },
    phone: { type: String, trim: true },
    role: { type: String, enum: ROLES, default: "traveller" },
    passwordHash: { type: String, select: false },
    lastLoginAt: Date,
  },
  { timestamps: true, versionKey: false }
);

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 10);
};
userSchema.methods.checkPassword = function checkPassword(password) {
  return this.passwordHash ? bcrypt.compare(password, this.passwordHash) : Promise.resolve(false);
};
userSchema.set("toJSON", { transform: (doc, ret) => { delete ret.passwordHash; return ret; } });

userSchema.statics.ROLES = ROLES;
module.exports = mongoose.model("User", userSchema);
