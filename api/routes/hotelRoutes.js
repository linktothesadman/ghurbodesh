const router = require("express").Router();
const c = require("../controllers/hotelController");
const reviews = require("../controllers/reviewController");

router.get("/", c.listHotels);
router.get("/compare", c.compareHotels); // must come before "/:idOrSlug"
router.get("/:idOrSlug", c.getHotel);
router.get("/:idOrSlug/reviews", reviews.listReviews);
router.get("/:idOrSlug/rating-summary", reviews.ratingSummary);
router.post("/", c.createHotel);
router.put("/:idOrSlug", c.updateHotel);
router.delete("/:idOrSlug", c.deleteHotel);

module.exports = router;
