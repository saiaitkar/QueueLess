const mongoose = require("mongoose");
const Token = require("../models/Token");
const Service = require("../models/Service");
const ServiceCenter = require("../models/ServiceCenter");
const httpError = require("../utils/httpError");
const { dayKey } = require("../utils/date");
const {
  ACTIVE_STATUSES,
  formatDisplayNumber,
  nextTokenNumber,
  activeCounterCount,
  estimateWait,
  recordHistory,
  getQueuePosition
} = require("../services/queueService");
const { emitQueueUpdate } = require("../sockets/queueSocket");

// Adds live queue position and a fresh wait estimate to a waiting token
const withLiveInfo = async (token) => {
  const data = token.toObject();

  if (token.status === "WAITING" && token.service) {
    const position = await getQueuePosition(token);
    const counters = await activeCounterCount(token.service._id);
    data.position = position;
    data.peopleAhead = position - 1;
    data.estimatedWaitTime = estimateWait(
      position - 1,
      token.service.averageServiceTime || 15,
      counters
    );
  }

  return data;
};

// Book a new token
const bookToken = async (req, res) => {
  const { serviceCenter, service } = req.body || {};

  if (!serviceCenter || !service) {
    return res.status(400).json({
      message: "Service center and service are required"
    });
  }

  if (
    !mongoose.isValidObjectId(serviceCenter) ||
    !mongoose.isValidObjectId(service)
  ) {
    throw httpError(404, "Service not found");
  }

  const center = await ServiceCenter.findOne({
    _id: serviceCenter,
    isActive: true
  });

  if (!center) {
    return res.status(404).json({
      message: "Service center not found"
    });
  }

  const selectedService = await Service.findOne({
    _id: service,
    serviceCenter,
    isActive: true
  });

  if (!selectedService) {
    return res.status(404).json({
      message: "Service not found"
    });
  }

  const today = dayKey();

  // One active token per customer per service
  const existing = await Token.findOne({
    customer: req.user.id,
    service,
    serviceDate: today,
    status: { $in: ACTIVE_STATUSES }
  });

  if (existing) {
    return res.status(409).json({
      message: `You already have an active token (${existing.displayNumber}) for this service`
    });
  }

  const tokenNumber = await nextTokenNumber(selectedService._id, today);

  const peopleAhead = await Token.countDocuments({
    service,
    serviceDate: today,
    status: "WAITING"
  });

  const counters = await activeCounterCount(selectedService._id);

  const token = await Token.create({
    tokenNumber,
    displayNumber: formatDisplayNumber(selectedService.prefix, tokenNumber),
    serviceDate: today,
    customer: req.user.id,
    serviceCenter,
    service,
    estimatedWaitTime: estimateWait(
      peopleAhead,
      selectedService.averageServiceTime,
      counters
    )
  });

  emitQueueUpdate(serviceCenter, {
    reason: "token-booked",
    serviceId: String(service)
  });

  const populated = await Token.findById(token._id)
    .populate("service", "name prefix averageServiceTime")
    .populate("serviceCenter", "name address");

  res.status(201).json({
    message: "Token booked successfully",
    token: await withLiveInfo(populated)
  });
};

// Get logged-in customer's tokens (active ones include live position)
const getMyTokens = async (req, res) => {
  const tokens = await Token.find({
    customer: req.user.id
  })
    .populate("service", "name prefix averageServiceTime")
    .populate("serviceCenter", "name address")
    .populate("counter", "name counterNumber")
    .sort({ createdAt: -1 })
    .limit(100);

  const result = await Promise.all(tokens.map(withLiveInfo));

  res.status(200).json({
    count: result.length,
    tokens: result
  });
};

// Get one of my tokens
const getTokenById = async (req, res) => {
  const token = await Token.findOne({
    _id: req.params.id,
    customer: req.user.id
  })
    .populate("service", "name prefix averageServiceTime")
    .populate("serviceCenter", "name address")
    .populate("counter", "name counterNumber");

  if (!token) {
    throw httpError(404, "Token not found");
  }

  res.status(200).json({ token: await withLiveInfo(token) });
};

// Cancel a booked token
const cancelToken = async (req, res) => {
  const token = await Token.findOne({
    _id: req.params.id,
    customer: req.user.id
  });

  if (!token) {
    return res.status(404).json({
      message: "Token not found"
    });
  }

  if (token.status !== "WAITING") {
    return res.status(400).json({
      message: "Only waiting tokens can be cancelled"
    });
  }

  token.status = "CANCELLED";
  token.closedAt = new Date();

  await token.save();
  await recordHistory(token, "CANCELLED");

  emitQueueUpdate(token.serviceCenter, {
    reason: "token-cancelled",
    serviceId: String(token.service)
  });

  res.status(200).json({
    message: "Token cancelled successfully",
    token
  });
};

module.exports = {
  bookToken,
  getMyTokens,
  getTokenById,
  cancelToken
};
