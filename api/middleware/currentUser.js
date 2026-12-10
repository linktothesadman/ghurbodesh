const mongoose = require("mongoose");
const User = require("../models/User");
const { httpError } = require("./errorHandler");

// Until login is built, the caller says who they are with the X-User-Id header (a user id or email).
// ?user_id= also works so links such as the printable invoice can be opened in a new tab.
async function loadUser(req) {
  const raw = String(req.get("X-User-Id") || req.query.user_id || "").trim();
  if (!raw) return null;
  const query = mongoose.isValidObjectId(raw) ? { _id: raw } : { email: raw.toLowerCase() };
  return User.findOne(query);
}

const requireUser = (req, res, next) =>
  loadUser(req)
    .then((user) => {
      if (!user) throw httpError(401, "Sign in required: send a valid X-User-Id header");
      req.user = user;
      next();
    })
    .catch(next);

module.exports = { requireUser, loadUser };
