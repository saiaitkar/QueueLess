const Token = require("../models/Token");
const Service = require("../models/Service");
const Counter = require("../models/Counter");
const ServiceCenter = require("../models/ServiceCenter");
const ServiceHistory = require("../models/ServiceHistory");
const Sequence = require("../models/Sequence");
const { dayKey, minutesBetween } = require("../utils/date");

const ACTIVE_STATUSES = ["WAITING", "CALLED", "IN_SERVICE"];
const AT_COUNTER_STATUSES = ["CALLED", "IN_SERVICE"];

// "A" + 7 -> "A-007", "" + 7 -> "007"
const formatDisplayNumber = (prefix, number) => {
  const padded = String(number).padStart(3, "0");
  return prefix ? `${prefix}-${padded}` : padded;
};

// Default prefix for a new service: first letter of its name
const defaultPrefix = (name = "") => {
  const letter = name.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(letter) ? letter : "T";
};

// Atomically get the next token number for a service today
const nextTokenNumber = async (serviceId, day = dayKey()) => {
  const key = `${serviceId}:${day}`;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const sequence = await Sequence.findOneAndUpdate(
        { key },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: "after" }
      );
      return sequence.seq;
    } catch (error) {
      // Two first-bookings of the day can race on the upsert; retry.
      if (error.code !== 11000) throw error;
    }
  }

  throw new Error("Could not generate a token number, please try again");
};

const activeCounterCount = async (serviceId) => {
  const count = await Counter.countDocuments({
    service: serviceId,
    isActive: true
  });
  return Math.max(count, 1);
};

// Minutes until the customer is likely to be called
const estimateWait = (peopleAhead, averageServiceTime, counters) => {
  if (peopleAhead <= 0) return 0;
  return Math.ceil((peopleAhead * averageServiceTime) / Math.max(counters, 1));
};

// Tokens from previous days that were never served are closed as EXPIRED,
// so they don't sit in today's queue.
const expireStaleTokens = async () => {
  const today = dayKey();

  const result = await Token.updateMany(
    {
      status: { $in: ACTIVE_STATUSES },
      $or: [
        { serviceDate: { $lt: today } },
        { serviceDate: { $exists: false } }
      ]
    },
    {
      $set: { status: "EXPIRED", closedAt: new Date() }
    }
  );

  return result.modifiedCount || 0;
};

const recordHistory = async (token, status) => {
  try {
    await ServiceHistory.create({
      token: token._id,
      customer: token.customer,
      serviceCenter: token.serviceCenter,
      service: token.service,
      counter: token.counter || null,
      status,
      waitingTime: minutesBetween(token.issuedAt, token.calledAt || new Date()),
      serviceDuration:
        status === "COMPLETED"
          ? minutesBetween(token.serviceStartedAt || token.calledAt, token.completedAt)
          : 0,
      serviceDate: token.serviceDate || dayKey(token.issuedAt),
      servedAt: new Date()
    });
  } catch (error) {
    // History is for reports only; never fail the queue action because of it
    console.error("Could not record service history:", error.message);
  }
};

// Position of a waiting token in its service queue (1 = next to be called)
const getQueuePosition = async (token) => {
  if (token.status !== "WAITING") return null;

  const ahead = await Token.countDocuments({
    service: token.service._id || token.service,
    serviceDate: token.serviceDate,
    status: "WAITING",
    tokenNumber: { $lt: token.tokenNumber }
  });

  return ahead + 1;
};

// The token currently at a counter (called or being served), if any
const getCounterCurrentToken = (counterId) =>
  Token.findOne({
    counter: counterId,
    status: { $in: AT_COUNTER_STATUSES }
  })
    .populate("customer", "name email phone")
    .populate("service", "name prefix averageServiceTime");

// Everything a screen needs to show the live state of one center
const buildCenterSnapshot = async (centerId) => {
  const today = dayKey();

  const center = await ServiceCenter.findById(centerId);
  if (!center) return null;

  const [services, counters, activeTokens, recentCalls, servedToday] =
    await Promise.all([
      Service.find({ serviceCenter: centerId, isActive: true }).sort({ name: 1 }),
      Counter.find({ serviceCenter: centerId })
        .populate("service", "name prefix")
        .populate("assignedStaff", "name")
        .sort({ counterNumber: 1 }),
      Token.find({
        serviceCenter: centerId,
        serviceDate: today,
        status: { $in: ACTIVE_STATUSES }
      })
        .select("tokenNumber displayNumber status service counter calledAt issuedAt")
        .sort({ tokenNumber: 1 }),
      Token.find({
        serviceCenter: centerId,
        serviceDate: today,
        calledAt: { $ne: null }
      })
        .select("displayNumber status service counter calledAt")
        .populate("counter", "name counterNumber")
        .populate("service", "name")
        .sort({ calledAt: -1 })
        .limit(8),
      Token.countDocuments({
        serviceCenter: centerId,
        serviceDate: today,
        status: "COMPLETED"
      })
    ]);

  const countersById = new Map(counters.map((c) => [String(c._id), c]));

  const counterView = counters.map((counter) => {
    const current = activeTokens.find(
      (t) =>
        t.counter &&
        String(t.counter) === String(counter._id) &&
        AT_COUNTER_STATUSES.includes(t.status)
    );

    return {
      _id: counter._id,
      name: counter.name,
      counterNumber: counter.counterNumber,
      isActive: counter.isActive,
      service: counter.service
        ? { _id: counter.service._id, name: counter.service.name }
        : null,
      staffName: counter.assignedStaff ? counter.assignedStaff.name : null,
      currentToken: current
        ? {
            _id: current._id,
            displayNumber: current.displayNumber,
            status: current.status,
            calledAt: current.calledAt
          }
        : null
    };
  });

  const serviceView = services.map((service) => {
    const forService = activeTokens.filter(
      (t) => String(t.service) === String(service._id)
    );
    const waiting = forService.filter((t) => t.status === "WAITING");
    const atCounter = forService.filter((t) =>
      AT_COUNTER_STATUSES.includes(t.status)
    );
    const servingCounters = counters.filter(
      (c) => c.isActive && c.service && String(c.service._id) === String(service._id)
    ).length;

    return {
      _id: service._id,
      name: service.name,
      description: service.description,
      prefix: service.prefix,
      averageServiceTime: service.averageServiceTime,
      waitingCount: waiting.length,
      activeCounters: servingCounters,
      estimatedWaitForNew: estimateWait(
        waiting.length,
        service.averageServiceTime,
        servingCounters
      ),
      upNext: waiting.slice(0, 8).map((t) => t.displayNumber),
      nowServing: atCounter.map((t) => {
        const counter = countersById.get(String(t.counter));
        return {
          displayNumber: t.displayNumber,
          status: t.status,
          counterName: counter ? counter.name : null
        };
      })
    };
  });

  return {
    center,
    date: today,
    totals: {
      waiting: activeTokens.filter((t) => t.status === "WAITING").length,
      atCounters: activeTokens.filter((t) => AT_COUNTER_STATUSES.includes(t.status)).length,
      servedToday
    },
    services: serviceView,
    counters: counterView,
    recentCalls: recentCalls.map((t) => ({
      _id: t._id,
      displayNumber: t.displayNumber,
      status: t.status,
      serviceName: t.service ? t.service.name : null,
      counterName: t.counter ? t.counter.name : null,
      calledAt: t.calledAt
    }))
  };
};

module.exports = {
  ACTIVE_STATUSES,
  AT_COUNTER_STATUSES,
  formatDisplayNumber,
  defaultPrefix,
  nextTokenNumber,
  activeCounterCount,
  estimateWait,
  expireStaleTokens,
  recordHistory,
  getQueuePosition,
  getCounterCurrentToken,
  buildCenterSnapshot
};
