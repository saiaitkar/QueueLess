const mongoose = require("mongoose");

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: Number,
      required: true
    },

    // Human readable number shown on screens, e.g. "A-007"
    displayNumber: {
      type: String,
      required: true
    },

    // Local calendar day the token belongs to ("2026-12-20").
    // Numbers restart from 1 every day for each service.
    serviceDate: {
      type: String,
      required: true,
      index: true
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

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

    counter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Counter",
      default: null
    },

    status: {
      type: String,
      enum: [
        "WAITING",
        "CALLED",
        "IN_SERVICE",
        "COMPLETED",
        "CANCELLED",
        "SKIPPED",
        "EXPIRED"
      ],
      default: "WAITING"
    },

    issuedAt: {
      type: Date,
      default: Date.now
    },

    calledAt: {
      type: Date,
      default: null
    },

    serviceStartedAt: {
      type: Date,
      default: null
    },

    completedAt: {
      type: Date,
      default: null
    },

    // Set when a token is cancelled, skipped or expires
    closedAt: {
      type: Date,
      default: null
    },

    estimatedWaitTime: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

// Helps retrieve waiting tokens in FIFO order
tokenSchema.index({
  service: 1,
  serviceDate: 1,
  status: 1,
  tokenNumber: 1
});

// A token number is never handed out twice for the same service and day.
// (Partial so that older tokens created before serviceDate existed
// don't stop the index from being built.)
tokenSchema.index(
  { service: 1, serviceDate: 1, tokenNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { serviceDate: { $type: "string" } }
  }
);

tokenSchema.index({
  counter: 1,
  status: 1
});

tokenSchema.index({
  customer: 1,
  createdAt: -1
});

module.exports = mongoose.model("Token", tokenSchema);