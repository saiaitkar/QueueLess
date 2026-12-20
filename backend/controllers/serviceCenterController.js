const mongoose = require("mongoose");
const ServiceCenter = require("../models/ServiceCenter");
const Service = require("../models/Service");
const Token = require("../models/Token");
const httpError = require("../utils/httpError");
const { dayKey } = require("../utils/date");
const { emitQueueUpdate } = require("../sockets/queueSocket");

const EDITABLE_FIELDS = [
  "name",
  "description",
  "address",
  "contactNumber",
  "email",
  "openingHours",
  "isActive"
];

const pick = (body, fields) =>
  fields.reduce((acc, field) => {
    if (body[field] !== undefined) acc[field] = body[field];
    return acc;
  }, {});

// Create a new service center
const createServiceCenter = async (req, res) => {
  const { name, address } = req.body || {};

  if (!name || !address) {
    return res.status(400).json({
      message: "Name and address are required"
    });
  }

  const serviceCenter = await ServiceCenter.create({
    ...pick(req.body, EDITABLE_FIELDS),
    createdBy: req.user.id
  });

  res.status(201).json({
    message: "Service center created successfully",
    serviceCenter
  });
};

// Get all active service centers, with live counts for the listing page
const getServiceCenters = async (req, res) => {
  const serviceCenters = await ServiceCenter.find({
    isActive: true
  })
    .sort({ createdAt: -1 })
    .lean();

  const ids = serviceCenters.map((c) => c._id);

  const [serviceCounts, waitingCounts] = await Promise.all([
    Service.aggregate([
      { $match: { serviceCenter: { $in: ids }, isActive: true } },
      { $group: { _id: "$serviceCenter", count: { $sum: 1 } } }
    ]),
    Token.aggregate([
      {
        $match: {
          serviceCenter: { $in: ids },
          serviceDate: dayKey(),
          status: "WAITING"
        }
      },
      { $group: { _id: "$serviceCenter", count: { $sum: 1 } } }
    ])
  ]);

  const toMap = (rows) => new Map(rows.map((r) => [String(r._id), r.count]));
  const servicesMap = toMap(serviceCounts);
  const waitingMap = toMap(waitingCounts);

  const withStats = serviceCenters.map((center) => ({
    ...center,
    servicesCount: servicesMap.get(String(center._id)) || 0,
    waitingCount: waitingMap.get(String(center._id)) || 0
  }));

  res.status(200).json({
    count: withStats.length,
    serviceCenters: withStats
  });
};

// Get one service center
const getServiceCenterById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw httpError(404, "Service center not found");
  }

  const serviceCenter = await ServiceCenter.findById(req.params.id);

  if (!serviceCenter || !serviceCenter.isActive) {
    return res.status(404).json({
      message: "Service center not found"
    });
  }

  res.status(200).json(serviceCenter);
};

// Update a service center (admin)
const updateServiceCenter = async (req, res) => {
  const updates = pick(req.body || {}, EDITABLE_FIELDS);

  if (updates.name !== undefined && !String(updates.name).trim()) {
    throw httpError(400, "Name cannot be empty");
  }

  if (updates.address !== undefined && !String(updates.address).trim()) {
    throw httpError(400, "Address cannot be empty");
  }

  const serviceCenter = await ServiceCenter.findByIdAndUpdate(
    req.params.id,
    updates,
    { returnDocument: "after", runValidators: true }
  );

  if (!serviceCenter) {
    throw httpError(404, "Service center not found");
  }

  emitQueueUpdate(serviceCenter._id, { reason: "center-updated" });

  res.status(200).json({
    message: "Service center updated successfully",
    serviceCenter
  });
};

module.exports = {
  createServiceCenter,
  getServiceCenters,
  getServiceCenterById,
  updateServiceCenter
};
