const router = require("express").Router();
const c = require("../controllers/souvenirController");
const { requireRole } = require("../middleware/currentUser");

const seller = requireRole("merchant", "admin");

router.get("/", c.listSouvenirs);
router.get("/:id", c.getSouvenir);
router.post("/", seller, c.createSouvenir);
router.put("/:id", seller, c.updateSouvenir);
router.delete("/:id", seller, c.deleteSouvenir);

module.exports = router;
