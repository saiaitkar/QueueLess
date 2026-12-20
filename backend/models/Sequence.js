const mongoose = require("mongoose");

// Atomic counters used to hand out token numbers.
// One document per service per day, e.g. key "<serviceId>:2026-12-20".
// Using $inc on a single document means two customers booking at the
// same moment can never receive the same token number.
const sequenceSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true
    },

    seq: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Sequence", sequenceSchema);
