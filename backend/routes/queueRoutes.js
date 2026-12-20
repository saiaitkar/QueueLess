const express = require("express");

const router = express.Router();

const { getCenterQueue } = require("../controllers/queueController");

// Public: live queue of one service center
router.get("/center/:centerId", getCenterQueue);

module.exports = router;
