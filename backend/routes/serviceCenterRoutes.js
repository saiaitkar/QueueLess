const express = require("express");

const router = express.Router();

const {
  createServiceCenter,
  getServiceCenters,
  getServiceCenterById,
  updateServiceCenter
} = require("../controllers/serviceCenterController");

const { protect } = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

// Public route: Get all active service centers
router.get("/", getServiceCenters);

// Public route: Get a service center by ID
router.get("/:id", getServiceCenterById);

// Admin-only routes
router.post("/", protect, adminOnly, createServiceCenter);
router.put("/:id", protect, adminOnly, updateServiceCenter);

module.exports = router;
