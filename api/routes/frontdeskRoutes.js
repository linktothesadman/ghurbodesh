const router = require("express").Router();
const c = require("../controllers/frontdeskController");

router.get("/hotels/:hotelId/arrivals", c.getArrivals);
router.get("/hotels/:hotelId/rooms", c.getRooms);
router.get("/bookings/search", c.searchBooking);
router.post("/bookings", c.createWalkIn);
router.put("/bookings/:ref/check-in", c.checkIn);
router.put("/bookings/:ref/check-out", c.checkOut);

module.exports = router;
