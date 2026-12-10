const router = require("express").Router();
const { createReview } = require("../controllers/reviewController");
const { requireUser } = require("../middleware/currentUser");

router.post("/", requireUser, createReview);

module.exports = router;
