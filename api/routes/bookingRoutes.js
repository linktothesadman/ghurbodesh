const router = require("express").Router();
const { myBookings } = require("../controllers/bookingController");
const { reviewEligibility } = require("../controllers/reviewController");
const { requireUser } = require("../middleware/currentUser");

router.use(requireUser);
router.get("/mine", myBookings);
router.get("/:bookingId/review-eligibility", reviewEligibility);

module.exports = router;
