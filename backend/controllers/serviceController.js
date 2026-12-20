const mongoose = require("mongoose");
const Service = require("../models/Service");
const ServiceCenter = require("../models/ServiceCenter");
const Token = require("../models/Token");
const httpError = require("../utils/httpError");
const { dayKey } = require("../utils/date");
const { defaultPrefix } = require("../services/queueService");
const { emitQueueUpdate } = require("../sockets/queueSocket");

const parseServiceTime = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const minutes = Number(value);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 480) {
    throw httpError(400, "Average service time must be between 1 and 480 minutes");
  }
  return Math.round(minutes);
};

// Create a service
const createService = async (req, res) => {
  const {
    serviceCenter,
    name,
    description,
    averageServiceTime,
    prefix
  } = req.body || {};

  if (!serviceCenter || !name || !String(name).trim()) {
    return res.status(400).json({
      message: "Service center and service name are required"
    });
  }

  if (!mongoose.isValidObjectId(serviceCenter)) {
    throw httpError(404, "Active service center not found");
  }

  const center = await ServiceCenter.findById(serviceCenter);

  if (!center || !center.isActive) {
    return res.status(404).json({
      message: "Active service center not found"
    });
  }

  try {
    const service = await Service.create({
      serviceCenter,
      name: String(name).trim(),
      description,
      averageServiceTime: parseServiceTime(averageServiceTime),
      prefix: prefix ? String(prefix).trim() : defaultPrefix(name)
    });

    emitQueueUpdate(serviceCenter, { reason: "service-created" });

    res.status(201).json({
      message: "Service created successfully",
      service
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This service already exists in this center"
      });
    }
    throw error;
  }
};

// Get active services for a service center, with today's waiting counts
const getServicesByCenter = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.centerId)) {
    return res.status(200).json({ count: 0, services: [] });
  }

  const services = await Service.find({
    serviceCenter: req.params.centerId,
    isActive: true
  })
    .sort({ name: 1 })
    .lean();

  const waiting = await Token.aggregate([
    {
      $match: {
        service: { $in: services.map((s) => s._id) },
        serviceDate: dayKey(),
        status: "WAITING"
      }
    },
    { $group: { _id: "$service", count: { $sum: 1 } } }
  ]);

  const waitingMap = new Map(waiting.map((w) => [String(w._id), w.count]));

  const withCounts = services.map((service) => ({
    ...service,
    waitingCount: waitingMap.get(String(service._id)) || 0
  }));

  res.status(200).json({
    count: withCounts.length,
    services: withCounts
  });
};

// Update a service (admin)
const updateService = async (req, res) => {
  const { name, description, averageServiceTime, prefix, isActive } =
    req.body || {};

  const existing = await Service.findById(req.params.id);

  if (!existing) {
    throw httpError(404, "Service not found");
  }

  const updates = {};

  if (name !== undefined) {
    if (!String(name).trim()) throw httpError(400, "Service name cannot be empty");
    updates.name = String(name).trim();
  }
  if (description !== undefined) updates.description = description;
  if (prefix !== undefined) {
    // Empty prefix falls back to the first letter of the name
    updates.prefix = String(prefix).trim() || defaultPrefix(updates.name || existing.name);
  }
  if (isActive !== undefined) updates.isActive = Boolean(isActive);

  const minutes = parseServiceTime(averageServiceTime);
  if (minutes !== undefined) updates.averageServiceTime = minutes;

  try {
    const service = await Service.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true
    });

    if (!service) {
      throw httpError(404, "Service not found");
    }

    emitQueueUpdate(service.serviceCenter, { reason: "service-updated" });

    res.status(200).json({
      message: "Service updated successfully",
      service
    });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, "Another service with this name already exists in this center");
    }
    throw error;
  }
};

module.exports = {
  createService,
  getServicesByCenter,
  updateService
};
