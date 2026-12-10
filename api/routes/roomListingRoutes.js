const router = require("express").Router();
const c = require("../controllers/roomListingController");

router.get("/", c.listRooms);
router.get("/stats/summary", c.roomStats); // before "/:id"
router.get("/options", c.roomOptions);
router.get("/:id", c.getRoom);
router.post("/", c.createRoom);
router.put("/:id", c.updateRoom);
router.patch("/:id/status", c.setRoomStatus);
router.delete("/:id", c.deleteRoom);

module.exports = router;
