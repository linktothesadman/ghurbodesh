const User = require("../models/User");
const { asyncHandler, httpError } = require("./helpers");
const { signToken } = require("../middleware/currentUser");

const reply = (res, status, user) => res.status(status).json({ success: true, token: signToken(user), user });

// API 0.1  POST /api/auth/register  { name, email, password, phone? }
// New traveller accounts. Staff and admin accounts are created by the Tourism Board.
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body || {};
  if (!name || !String(name).trim()) throw httpError(400, "Name is required");
  if (!email) throw httpError(400, "Email is required");
  if (!password || String(password).length < 8) throw httpError(400, "Password must be at least 8 characters");
  if (await User.exists({ email: String(email).toLowerCase().trim() })) throw httpError(409, "An account with this email already exists");

  const user = new User({ name, email, phone, role: "traveller" });
  await user.setPassword(String(password));
  user.lastLoginAt = new Date();
  await user.save();
  reply(res, 201, user);
});

// API 0.2  POST /api/auth/login  { email, password }
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw httpError(400, "Email and password are required");
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+passwordHash");
  if (!user || !(await user.checkPassword(String(password)))) throw httpError(401, "Wrong email or password");
  user.lastLoginAt = new Date();
  await user.save();
  reply(res, 200, user);
});

// API 0.3  GET /api/auth/me
exports.me = (req, res) => res.json({ success: true, user: req.user });
