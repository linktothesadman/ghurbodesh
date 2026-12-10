const router = require("express").Router();
const c = require("../controllers/souvenirController");
const { requireUser } = require("../middleware/currentUser");

router.use(requireUser);
router.get("/", c.getCart);
router.post("/items", c.addToCart);
router.patch("/items/:productId", c.updateCartItem);
router.delete("/items/:productId", c.removeCartItem);

module.exports = router;
