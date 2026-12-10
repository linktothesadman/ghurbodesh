const router = require("express").Router();
const c = require("../controllers/hotelController");
const reviews = require("../controllers/reviewController");
const { requireRole } = require("../middleware/currentUser");

router.get("/", c.listHotels);
router.get("/compare", c.compareHotels); // must come before "/:idOrSlug"
router.get("/:idOrSlug", c.getHotel);
router.get("/:idOrSlug/reviews", reviews.listReviews);
router.get("/:idOrSlug/rating-summary", reviews.ratingSummary);
router.post("/", requireRole("hotel_manager", "admin"), c.createHotel);
router.put("/:idOrSlug", requireRole("admin"), c.updateHotel);
router.delete("/:idOrSlug", requireRole("admin"), c.deleteHotel);

module.exports = router;
