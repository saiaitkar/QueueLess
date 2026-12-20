const express = require("express");

const router = express.Router();

const {
  createService,
  getServicesByCenter,
  updateService
} = require("../controllers/serviceController");

const { protect } = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

// Public: Get services offered by a service center
router.get("/center/:centerId", getServicesByCenter);

// Admin only: Create / update a service
router.post("/", protect, adminOnly, createService);
router.put("/:id", protect, adminOnly, updateService);

module.exports = router;
