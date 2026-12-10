const router = require("express").Router();
const User = require("../models/User");
const { asyncHandler } = require("../controllers/helpers");

// GET /api/users?role= – accounts, for Tourism Board admins
router.get("/", asyncHandler(async (req, res) => {
  const filter = req.query.role ? { role: req.query.role } : {};
  res.json({ success: true, users: await User.find(filter).sort({ role: 1, name: 1 }) });
}));

module.exports = router;
