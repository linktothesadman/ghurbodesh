const router = require("express").Router();
const c = require("../controllers/wishlistController");

router.get("/", c.listSites);
router.get("/:idOrSlug", c.getSite);

module.exports = router;
