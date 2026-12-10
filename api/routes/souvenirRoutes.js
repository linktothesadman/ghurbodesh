const router = require("express").Router();
const c = require("../controllers/souvenirController");

router.get("/", c.listSouvenirs);
router.get("/:id", c.getSouvenir);
router.post("/", c.createSouvenir);
router.put("/:id", c.updateSouvenir);
router.delete("/:id", c.deleteSouvenir);

module.exports = router;
