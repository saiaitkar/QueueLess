const express = require("express");

const router = express.Router();

const {
  getStats,
  getHistory,
  getAllCenters,
  getAllServices,
  getCounters,
  createCounter,
  updateCounter,
  deleteCounter,
  getUsers,
  createStaff,
  updateUser
} = require("../controllers/adminController");

const { protect } = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

// Every route in this file is admin-only
router.use(protect, adminOnly);

router.get("/stats", getStats);
router.get("/history", getHistory);

// Includes inactive records (public routes only show active ones)
router.get("/centers", getAllCenters);
router.get("/services", getAllServices);

router.get("/counters", getCounters);
router.post("/counters", createCounter);
router.put("/counters/:id", updateCounter);
router.delete("/counters/:id", deleteCounter);

router.get("/users", getUsers);
router.post("/users", createStaff);
router.patch("/users/:id", updateUser);

module.exports = router;
