const mongoose = require("mongoose");

const serviceHistorySchema = new mongoose.Schema(
  {
    token: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Token",
      required: true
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
      enum: ["COMPLETED", "CANCELLED", "SKIPPED"],
      required: true
    },

    waitingTime: {
      type: Number,
      default: 0,
      min: 0
    },

    serviceDuration: {
      type: Number,
      default: 0,
      min: 0
    },

    serviceDate: {
      type: String,
      index: true
    },

    servedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "ServiceHistory",
  serviceHistorySchema
);