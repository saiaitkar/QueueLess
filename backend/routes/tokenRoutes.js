const express = require("express");

const router = express.Router();

const {
  bookToken,
  getMyTokens,
  getTokenById,
  cancelToken
} = require("../controllers/tokenController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const customerOnly = authorizeRoles("customer");

// Book a new token
router.post("/book", protect, customerOnly, bookToken);

// Get logged-in customer's tokens
router.get("/my", protect, getMyTokens);

// One of my tokens
router.get("/:id", protect, getTokenById);

// Cancel a waiting token
router.patch("/:id/cancel", protect, cancelToken);

module.exports = router;
