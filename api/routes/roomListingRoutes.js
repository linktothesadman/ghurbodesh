const router = require("express").Router();
const c = require("../controllers/roomListingController");
const { requireRole } = require("../middleware/currentUser");

const manager = requireRole("hotel_manager", "admin");

router.get("/", c.listRooms);
router.get("/stats/summary", c.roomStats); // before "/:id"
router.get("/options", c.roomOptions);
router.get("/:id", c.getRoom);
router.post("/", manager, c.createRoom);
router.put("/:id", manager, c.updateRoom);
router.patch("/:id/status", manager, c.setRoomStatus);
router.delete("/:id", manager, c.deleteRoom);

module.exports = router;
