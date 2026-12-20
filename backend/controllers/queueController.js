const mongoose = require("mongoose");
const httpError = require("../utils/httpError");
const { buildCenterSnapshot } = require("../services/queueService");

// Public live view of a center's queue (used by the center page,
// the TV display board and the staff console)
const getCenterQueue = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.centerId)) {
    throw httpError(404, "Service center not found");
  }

  const snapshot = await buildCenterSnapshot(req.params.centerId);

  if (!snapshot || !snapshot.center.isActive) {
    throw httpError(404, "Service center not found");
  }

  res.status(200).json(snapshot);
};

module.exports = { getCenterQueue };
