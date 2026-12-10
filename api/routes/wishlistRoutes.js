const router = require("express").Router();
const c = require("../controllers/wishlistController");
const { requireUser } = require("../middleware/currentUser");

router.use(requireUser);
router.get("/", c.getWishlist);
router.post("/", c.addToWishlist);
router.delete("/:itemType/:itemId", c.removeFromWishlist);

module.exports = router;
