const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const ServiceCenter = require("../models/ServiceCenter");
const Service = require("../models/Service");
const Counter = require("../models/Counter");
const Token = require("../models/Token");
const ServiceHistory = require("../models/ServiceHistory");
const httpError = require("../utils/httpError");
const { dayKey } = require("../utils/date");
const { getCounterCurrentToken } = require("../services/queueService");
const { emitQueueUpdate } = require("../sockets/queueSocket");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const round1 = (n) => Math.round((n || 0) * 10) / 10;

// ---------------------------------------------------------------- stats

const getStats = async (req, res) => {
  const today = dayKey();

  // Last 7 local days, oldest first
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    days.push(dayKey(new Date(Date.now() - i * 24 * 60 * 60 * 1000)));
  }

  const [
    centers,
    services,
    counters,
    staff,
    customers,
    statusRows,
    serviceRows,
    timeRows,
    dailyRows
  ] = await Promise.all([
    ServiceCenter.countDocuments({ isActive: true }),
    Service.countDocuments({ isActive: true }),
    Counter.countDocuments({ isActive: true }),
    User.countDocuments({ role: "staff", isActive: { $ne: false } }),
    User.countDocuments({ role: "customer" }),
    Token.aggregate([
      { $match: { serviceDate: today } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    Token.aggregate([
      { $match: { serviceDate: today } },
      {
        $group: {
          _id: "$service",
          issued: { $sum: 1 },
          waiting: { $sum: { $cond: [{ $eq: ["$status", "WAITING"] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          skipped: { $sum: { $cond: [{ $eq: ["$status", "SKIPPED"] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0] } }
        }
      }
    ]),
    ServiceHistory.aggregate([
      { $match: { serviceDate: today, status: "COMPLETED" } },
      {
        $group: {
          _id: "$service",
          avgWait: { $avg: "$waitingTime" },
          avgService: { $avg: "$serviceDuration" },
          served: { $sum: 1 }
        }
      }
    ]),
    Token.aggregate([
      { $match: { serviceDate: { $in: days } } },
      {
        $group: {
          _id: "$serviceDate",
          issued: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } }
        }
      }
    ])
  ]);

  const byStatus = Object.fromEntries(statusRows.map((r) => [r._id, r.count]));
  const timeMap = new Map(timeRows.map((r) => [String(r._id), r]));

  const serviceDocs = await Service.find({
    _id: { $in: serviceRows.map((r) => r._id) }
  }).populate("serviceCenter", "name");
  const serviceMap = new Map(serviceDocs.map((s) => [String(s._id), s]));

  const perService = serviceRows
    .map((row) => {
      const service = serviceMap.get(String(row._id));
      const times = timeMap.get(String(row._id));
      return {
        serviceId: row._id,
        serviceName: service ? service.name : "Deleted service",
        centerName: service && service.serviceCenter ? service.serviceCenter.name : "",
        issued: row.issued,
        waiting: row.waiting,
        completed: row.completed,
        skipped: row.skipped,
        cancelled: row.cancelled,
        avgWait: times ? round1(times.avgWait) : 0,
        avgService: times ? round1(times.avgService) : 0
      };
    })
    .sort((a, b) => b.issued - a.issued);

  const servedCount = timeRows.reduce((sum, r) => sum + r.served, 0);
  const weighted = (field) =>
    servedCount
      ? round1(timeRows.reduce((sum, r) => sum + r[field] * r.served, 0) / servedCount)
      : 0;

  const dailyMap = new Map(dailyRows.map((r) => [r._id, r]));

  res.status(200).json({
    date: today,
    totals: { centers, services, counters, staff, customers },
    today: {
      issued: Object.values(byStatus).reduce((a, b) => a + b, 0),
      waiting: byStatus.WAITING || 0,
      atCounters: (byStatus.CALLED || 0) + (byStatus.IN_SERVICE || 0),
      completed: byStatus.COMPLETED || 0,
      skipped: byStatus.SKIPPED || 0,
      cancelled: byStatus.CANCELLED || 0,
      avgWait: weighted("avgWait"),
      avgService: weighted("avgService")
    },
    perService,
    last7Days: days.map((day) => ({
      date: day,
      issued: dailyMap.get(day) ? dailyMap.get(day).issued : 0,
      completed: dailyMap.get(day) ? dailyMap.get(day).completed : 0
    }))
  });
};

const getHistory = async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 200);

  const history = await ServiceHistory.find()
    .populate("token", "displayNumber")
    .populate("customer", "name email")
    .populate("service", "name")
    .populate("serviceCenter", "name")
    .populate("counter", "name")
    .sort({ createdAt: -1 })
    .limit(limit);

  res.status(200).json({ count: history.length, history });
};

// ---------------------------------------------------- centers & services

const getAllCenters = async (req, res) => {
  const serviceCenters = await ServiceCenter.find().sort({ createdAt: -1 });
  res.status(200).json({ count: serviceCenters.length, serviceCenters });
};

const getAllServices = async (req, res) => {
  const filter = {};
  if (req.query.centerId) {
    if (!mongoose.isValidObjectId(req.query.centerId)) {
      return res.status(200).json({ count: 0, services: [] });
    }
    filter.serviceCenter = req.query.centerId;
  }

  const services = await Service.find(filter)
    .populate("serviceCenter", "name")
    .sort({ serviceCenter: 1, name: 1 });

  res.status(200).json({ count: services.length, services });
};

// --------------------------------------------------------------- counters

const getCounters = async (req, res) => {
  const filter = {};
  if (req.query.centerId) {
    if (!mongoose.isValidObjectId(req.query.centerId)) {
      return res.status(200).json({ count: 0, counters: [] });
    }
    filter.serviceCenter = req.query.centerId;
  }

  const counters = await Counter.find(filter)
    .populate("serviceCenter", "name")
    .populate("service", "name")
    .populate("assignedStaff", "name email")
    .sort({ serviceCenter: 1, counterNumber: 1 });

  res.status(200).json({ count: counters.length, counters });
};

// Checks a staff id and frees that person from any other counter
const prepareStaffAssignment = async (staffId, exceptCounterId) => {
  if (!staffId) return null;

  if (!mongoose.isValidObjectId(staffId)) {
    throw httpError(400, "Invalid staff member");
  }

  const staff = await User.findById(staffId);

  if (!staff || staff.role !== "staff" || !staff.isActive) {
    throw httpError(400, "Assigned user must be an active staff member");
  }

  await Counter.updateMany(
    { assignedStaff: staffId, _id: { $ne: exceptCounterId } },
    { $set: { assignedStaff: null } }
  );

  return staff._id;
};

const createCounter = async (req, res) => {
  const { serviceCenter, service, name, assignedStaff } = req.body || {};
  let { counterNumber } = req.body || {};

  if (!serviceCenter || !service) {
    throw httpError(400, "Service center and service are required");
  }

  if (!mongoose.isValidObjectId(serviceCenter) || !mongoose.isValidObjectId(service)) {
    throw httpError(404, "Service not found in this center");
  }

  const serviceDoc = await Service.findOne({ _id: service, serviceCenter });

  if (!serviceDoc) {
    throw httpError(404, "Service not found in this center");
  }

  if (counterNumber === undefined || counterNumber === null || counterNumber === "") {
    const last = await Counter.findOne({ serviceCenter }).sort({ counterNumber: -1 });
    counterNumber = last ? last.counterNumber + 1 : 1;
  }

  counterNumber = Number(counterNumber);

  if (!Number.isInteger(counterNumber) || counterNumber < 1) {
    throw httpError(400, "Counter number must be a positive whole number");
  }

  const newId = new mongoose.Types.ObjectId();
  const staffId = await prepareStaffAssignment(assignedStaff, newId);

  try {
    const counter = await Counter.create({
      _id: newId,
      serviceCenter,
      service,
      counterNumber,
      name: name && String(name).trim() ? String(name).trim() : `Counter ${counterNumber}`,
      assignedStaff: staffId
    });

    emitQueueUpdate(serviceCenter, { reason: "counter-created" });

    res.status(201).json({ message: "Counter created successfully", counter });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, `Counter number ${counterNumber} already exists in this center`);
    }
    throw error;
  }
};

const updateCounter = async (req, res) => {
  const counter = await Counter.findById(req.params.id);

  if (!counter) {
    throw httpError(404, "Counter not found");
  }

  const { name, service, counterNumber, assignedStaff, isActive } = req.body || {};
  const current = await getCounterCurrentToken(counter._id);

  if (service !== undefined && String(service) !== String(counter.service)) {
    if (current) {
      throw httpError(400, `Finish token ${current.displayNumber} before changing the service`);
    }
    if (!mongoose.isValidObjectId(service)) {
      throw httpError(404, "Service not found in this center");
    }
    const serviceDoc = await Service.findOne({
      _id: service,
      serviceCenter: counter.serviceCenter
    });
    if (!serviceDoc) {
      throw httpError(404, "Service not found in this center");
    }
    counter.service = service;
  }

  if (isActive !== undefined) {
    if (!isActive && current) {
      throw httpError(400, `Finish token ${current.displayNumber} before closing the counter`);
    }
    counter.isActive = Boolean(isActive);
  }

  if (name !== undefined) {
    if (!String(name).trim()) throw httpError(400, "Counter name cannot be empty");
    counter.name = String(name).trim();
  }

  if (counterNumber !== undefined) {
    const number = Number(counterNumber);
    if (!Number.isInteger(number) || number < 1) {
      throw httpError(400, "Counter number must be a positive whole number");
    }
    counter.counterNumber = number;
  }

  if (assignedStaff !== undefined) {
    counter.assignedStaff = assignedStaff
      ? await prepareStaffAssignment(assignedStaff, counter._id)
      : null;
  }

  try {
    await counter.save();
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, `Counter number ${counter.counterNumber} already exists in this center`);
    }
    throw error;
  }

  emitQueueUpdate(counter.serviceCenter, { reason: "counter-updated" });

  const populated = await Counter.findById(counter._id)
    .populate("serviceCenter", "name")
    .populate("service", "name")
    .populate("assignedStaff", "name email");

  res.status(200).json({ message: "Counter updated successfully", counter: populated });
};

const deleteCounter = async (req, res) => {
  const counter = await Counter.findById(req.params.id);

  if (!counter) {
    throw httpError(404, "Counter not found");
  }

  const current = await getCounterCurrentToken(counter._id);
  if (current) {
    throw httpError(400, `Finish token ${current.displayNumber} before deleting the counter`);
  }

  await counter.deleteOne();
  emitQueueUpdate(counter.serviceCenter, { reason: "counter-deleted" });

  res.status(200).json({ message: "Counter deleted successfully" });
};

// ------------------------------------------------------------------ users

const getUsers = async (req, res) => {
  const filter = {};
  if (["customer", "staff", "admin"].includes(req.query.role)) {
    filter.role = req.query.role;
  }

  const users = await User.find(filter).select("-password").sort({ createdAt: -1 }).lean();

  // Show which counter each staff member works at
  const counters = await Counter.find({
    assignedStaff: { $in: users.map((u) => u._id) }
  })
    .populate("serviceCenter", "name")
    .lean();

  const counterByStaff = new Map(counters.map((c) => [String(c.assignedStaff), c]));

  const result = users.map((user) => {
    const counter = counterByStaff.get(String(user._id));
    return {
      ...user,
      counter: counter
        ? {
            _id: counter._id,
            name: counter.name,
            centerName: counter.serviceCenter ? counter.serviceCenter.name : ""
          }
        : null
    };
  });

  res.status(200).json({ count: result.length, users: result });
};

const createStaff = async (req, res) => {
  const { name, email, password, phone, role } = req.body || {};

  if (!name || !email || !password) {
    throw httpError(400, "Name, email and password are required");
  }

  if (String(password).length < 8) {
    throw httpError(400, "Password must contain at least 8 characters");
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    throw httpError(400, "Please provide a valid email address");
  }

  if (await User.findOne({ email: normalizedEmail })) {
    throw httpError(409, "Email already registered");
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    phone: phone ? String(phone).trim() : undefined,
    password: await bcrypt.hash(String(password), 12),
    role: role === "admin" ? "admin" : "staff"
  });

  res.status(201).json({
    message: `${user.role === "admin" ? "Admin" : "Staff"} account created successfully`,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive
    }
  });
};

const updateUser = async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw httpError(404, "User not found");
  }

  const { isActive, role, name, phone } = req.body || {};
  const isSelf = String(user._id) === req.user.id;

  if (isActive !== undefined) {
    if (isSelf && !isActive) {
      throw httpError(400, "You cannot disable your own account");
    }
    user.isActive = Boolean(isActive);
  }

  if (role !== undefined) {
    if (!["customer", "staff", "admin"].includes(role)) {
      throw httpError(400, "Invalid role");
    }
    if (isSelf && role !== "admin") {
      throw httpError(400, "You cannot remove your own admin role");
    }
    user.role = role;
  }

  if (name !== undefined && String(name).trim()) user.name = String(name).trim();
  if (phone !== undefined) user.phone = String(phone).trim();

  await user.save();

  // A disabled or re-roled staff member should not keep a counter
  if (!user.isActive || user.role !== "staff") {
    await Counter.updateMany({ assignedStaff: user._id }, { $set: { assignedStaff: null } });
  }

  res.status(200).json({
    message: "User updated successfully",
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive
    }
  });
};

module.exports = {
  getStats,
  getHistory,
  getAllCenters,
  getAllServices,
  getCounters,
  createCounter,
  updateCounter,
  deleteCounter,
  getUsers,
  createStaff,
  updateUser
};
