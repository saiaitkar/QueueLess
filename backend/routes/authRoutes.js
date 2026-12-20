const express = require("express");

const router = express.Router();

const {
  registerUser,
  loginUser,
  getMe
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);

// Logged-in user's profile ("/profile" kept for older clients)
router.get("/me", protect, getMe);
router.get("/profile", protect, getMe);

module.exports = router;
