const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    serviceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCenter",
      required: true,
      index: true
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      trim: true
    },

    // Letter(s) shown before the token number, e.g. "A" -> A-007
    prefix: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 3,
      default: ""
    },

    averageServiceTime: {
      type: Number,
      required: true,
      default: 15,
      min: 1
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

// Prevent duplicate service names within the same service center
serviceSchema.index(
  { serviceCenter: 1, name: 1 },
  { unique: true }
);

module.exports = mongoose.model("Service", serviceSchema);