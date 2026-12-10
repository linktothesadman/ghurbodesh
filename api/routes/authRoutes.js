const router = require("express").Router();
const c = require("../controllers/authController");
const { requireUser } = require("../middleware/currentUser");

router.post("/register", c.register);
router.post("/login", c.login);
router.get("/me", requireUser, c.me);

module.exports = router;
