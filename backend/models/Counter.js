const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  {
    serviceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCenter",
      required: true
    },

    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true
    },

    counterNumber: {
      type: Number,
      required: true,
      min: 1
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Counter numbers must be unique within a service center
// (the display board shows "Counter 2" for the whole center)
counterSchema.index(
  { serviceCenter: 1, counterNumber: 1 },
  { unique: true }
);

module.exports = mongoose.model("Counter", counterSchema);