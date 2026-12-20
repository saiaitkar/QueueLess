const express = require("express");

const router = express.Router();

const {
  getMyCounters,
  getCounterDetails,
  callNext,
  startService,
  completeService,
  skipToken,
  recallToken
} = require("../controllers/staffController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

// Staff operate their own counter; admins can operate any counter
router.use(protect, authorizeRoles("staff", "admin"));

router.get("/counters", getMyCounters);
router.get("/counters/:counterId", getCounterDetails);

router.post("/counters/:counterId/call-next", callNext);
router.post("/counters/:counterId/start", startService);
router.post("/counters/:counterId/complete", completeService);
router.post("/counters/:counterId/skip", skipToken);
router.post("/counters/:counterId/recall", recallToken);

module.exports = router;
