const router = require("express").Router();
const c = require("../controllers/adminController");

router.get("/stats", c.getStats);
router.get("/pending-hotels", c.listPending);
router.get("/hotels", c.listHotels);
router.get("/hotels/:idOrSlug", c.getHotel);
router.patch("/hotels/:idOrSlug/approve", c.approveHotel);
router.patch("/hotels/:idOrSlug/reject", c.rejectHotel);
router.get("/audit-log", c.getAuditLog);

module.exports = router;
