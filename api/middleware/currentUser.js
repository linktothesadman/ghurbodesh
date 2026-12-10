const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { httpError } = require("./errorHandler");

// Tokens are signed with JWT_SECRET from .env. Without one, a random secret is made at start-up
// (everyone signs in again after a restart, which is fine for the demo database).
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
const TOKEN_LIFETIME = process.env.JWT_EXPIRES_IN || "8h";

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role, name: user.name }, SECRET, { expiresIn: TOKEN_LIFETIME });

// The token comes in "Authorization: Bearer <token>". ?token= also works, for links opened in a
// new tab such as the printable invoice.
async function loadUser(req) {
  const header = req.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : String(req.query.token || "").trim();
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, SECRET);
  } catch (err) {
    throw httpError(401, err.name === "TokenExpiredError" ? "Your session has expired, please sign in again" : "Invalid sign-in token, please sign in again");
  }
  const user = await User.findById(payload.sub);
  if (!user) throw httpError(401, "This account no longer exists");
  return user;
}

// Any signed-in user
const requireUser = (req, res, next) =>
  loadUser(req)
    .then((user) => {
      if (!user) throw httpError(401, "Please sign in first");
      req.user = user;
      next();
    })
    .catch(next);

// Signed-in user with one of these roles
const requireRole = (...roles) => (req, res, next) =>
  requireUser(req, res, (err) => {
    if (err) return next(err);
    if (!roles.includes(req.user.role)) return next(httpError(403, "Your account does not have access to this"));
    next();
  });

module.exports = { requireUser, requireRole, loadUser, signToken };
