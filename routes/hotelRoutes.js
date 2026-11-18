const router = require("express").Router();
const c = require("../controllers/hotelController");

router.get("/", c.listHotels);
router.get("/compare", c.compareHotels); // must come before "/:idOrSlug"
router.get("/:idOrSlug", c.getHotel);
router.post("/", c.createHotel);
router.put("/:idOrSlug", c.updateHotel);
router.delete("/:idOrSlug", c.deleteHotel);

module.exports = router;
