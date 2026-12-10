const router = require("express").Router();
const c = require("../controllers/paymentController");
const { requireUser } = require("../middleware/currentUser");

router.use(requireUser);
router.get("/summary/:bookingId", c.summary);
router.post("/checkout", c.checkout);
router.get("/history", c.history);
router.get("/receipt/:txnId", c.receipt);
router.get("/invoice/:txnId", c.invoice);

module.exports = router;
