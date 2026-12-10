const router = require("express").Router();
const c = require("../controllers/checkinController");

router.post("/", c.checkIn);
router.post("/checkout", c.checkOut);
router.get("/:code", c.lookup);

module.exports = router;
