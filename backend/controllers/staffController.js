const mongoose = require("mongoose");
const Counter = require("../models/Counter");
const Token = require("../models/Token");
const httpError = require("../utils/httpError");
const { dayKey } = require("../utils/date");
const {
  recordHistory,
  getCounterCurrentToken
} = require("../services/queueService");
const {
  emitQueueUpdate,
  emitAnnouncement,
  notifyUser
} = require("../sockets/queueSocket");

// Stops a double-click from calling two tokens to the same counter
const busyCounters = new Set();

const populateCounter = (query) =>
  query
    .populate("serviceCenter", "name address isActive")
    .populate("service", "name prefix averageServiceTime isActive")
    .populate("assignedStaff", "name email");

// Load a counter and make sure the logged-in user may operate it:
// staff only their assigned counter, admins any counter.
const loadCounterForUser = async (req) => {
  const { counterId } = req.params;

  if (!mongoose.isValidObjectId(counterId)) {
    throw httpError(404, "Counter not found");
  }

  const counter = await populateCounter(Counter.findById(counterId));

  if (!counter) {
    throw httpError(404, "Counter not found");
  }

  if (
    req.user.role === "staff" &&
    (!counter.assignedStaff || String(counter.assignedStaff._id) !== req.user.id)
  ) {
    throw httpError(403, "This counter is not assigned to you");
  }

  return counter;
};

const requireOpenCounter = (counter) => {
  if (!counter.isActive) {
    throw httpError(400, "This counter is closed. Ask the admin to activate it.");
  }
  if (!counter.service) {
    throw httpError(400, "This counter has no service assigned");
  }
};

const tokenPayload = (token, counter) => ({
  tokenId: String(token._id),
  displayNumber: token.displayNumber,
  status: token.status,
  serviceName: counter.service ? counter.service.name : "",
  counterName: counter.name,
  counterNumber: counter.counterNumber,
  centerId: String(counter.serviceCenter._id || counter.serviceCenter),
  centerName: counter.serviceCenter.name || ""
});

const broadcast = (counter, reason) => {
  emitQueueUpdate(counter.serviceCenter._id || counter.serviceCenter, {
    reason,
    serviceId: counter.service ? String(counter.service._id) : undefined,
    counterId: String(counter._id)
  });
};

// Counters the user can operate
const getMyCounters = async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { assignedStaff: req.user.id };

  const counters = await populateCounter(
    Counter.find(filter).sort({ serviceCenter: 1, counterNumber: 1 })
  );

  res.status(200).json({ count: counters.length, counters });
};

// Full state of one counter for the staff console
const getCounterDetails = async (req, res) => {
  const counter = await loadCounterForUser(req);
  const today = dayKey();

  const serviceId = counter.service ? counter.service._id : null;

  const [currentToken, waiting, waitingCount, servedToday, skippedToday] =
    await Promise.all([
      getCounterCurrentToken(counter._id),
      serviceId
        ? Token.find({ service: serviceId, serviceDate: today, status: "WAITING" })
            .populate("customer", "name")
            .select("displayNumber tokenNumber issuedAt customer")
            .sort({ tokenNumber: 1 })
            .limit(15)
        : [],
      serviceId
        ? Token.countDocuments({ service: serviceId, serviceDate: today, status: "WAITING" })
        : 0,
      Token.countDocuments({ counter: counter._id, serviceDate: today, status: "COMPLETED" }),
      Token.countDocuments({ counter: counter._id, serviceDate: today, status: "SKIPPED" })
    ]);

  res.status(200).json({
    counter,
    currentToken,
    waiting,
    stats: {
      waitingCount,
      servedToday,
      skippedToday
    }
  });
};

// Call the next waiting customer to this counter
const callNext = async (req, res) => {
  const counter = await loadCounterForUser(req);
  requireOpenCounter(counter);

  const lockKey = String(counter._id);
  if (busyCounters.has(lockKey)) {
    throw httpError(429, "Already calling the next token, please wait");
  }
  busyCounters.add(lockKey);

  try {
    const current = await getCounterCurrentToken(counter._id);

    if (current) {
      throw httpError(
        400,
        `Finish token ${current.displayNumber} before calling the next one`
      );
    }

    // Atomic: two counters of the same service can never get the same token
    const token = await Token.findOneAndUpdate(
      {
        service: counter.service._id,
        serviceDate: dayKey(),
        status: "WAITING"
      },
      {
        $set: {
          status: "CALLED",
          counter: counter._id,
          calledAt: new Date()
        }
      },
      {
        sort: { tokenNumber: 1 },
        returnDocument: "after"
      }
    );

    if (!token) {
      return res.status(200).json({
        message: "No customers are waiting right now",
        token: null
      });
    }

    const payload = tokenPayload(token, counter);

    notifyUser(token.customer, "token:called", payload);
    emitAnnouncement(payload.centerId, payload);
    broadcast(counter, "token-called");

    res.status(200).json({
      message: `Token ${token.displayNumber} called to ${counter.name}`,
      token: await getCounterCurrentToken(counter._id)
    });
  } finally {
    busyCounters.delete(lockKey);
  }
};

// Customer arrived at the counter: start serving
const startService = async (req, res) => {
  const counter = await loadCounterForUser(req);
  const current = await getCounterCurrentToken(counter._id);

  if (!current) {
    throw httpError(400, "There is no token at this counter");
  }

  if (current.status !== "CALLED") {
    throw httpError(400, `Token ${current.displayNumber} is already being served`);
  }

  current.status = "IN_SERVICE";
  current.serviceStartedAt = new Date();
  await current.save();

  notifyUser(current.customer._id, "token:updated", tokenPayload(current, counter));
  broadcast(counter, "service-started");

  res.status(200).json({
    message: `Serving token ${current.displayNumber}`,
    token: current
  });
};

// Finished serving the customer
const completeService = async (req, res) => {
  const counter = await loadCounterForUser(req);
  const current = await getCounterCurrentToken(counter._id);

  if (!current) {
    throw httpError(400, "There is no token at this counter");
  }

  const now = new Date();
  current.status = "COMPLETED";
  current.serviceStartedAt = current.serviceStartedAt || current.calledAt || now;
  current.completedAt = now;
  await current.save();

  await recordHistory(current, "COMPLETED");

  notifyUser(current.customer._id, "token:updated", tokenPayload(current, counter));
  broadcast(counter, "service-completed");

  res.status(200).json({
    message: `Token ${current.displayNumber} completed`,
    token: current
  });
};

// Customer did not turn up
const skipToken = async (req, res) => {
  const counter = await loadCounterForUser(req);
  const current = await getCounterCurrentToken(counter._id);

  if (!current) {
    throw httpError(400, "There is no token at this counter");
  }

  if (current.status !== "CALLED") {
    throw httpError(400, "Only a called token that has not started can be skipped");
  }

  current.status = "SKIPPED";
  current.closedAt = new Date();
  await current.save();

  await recordHistory(current, "SKIPPED");

  notifyUser(current.customer._id, "token:updated", tokenPayload(current, counter));
  broadcast(counter, "token-skipped");

  res.status(200).json({
    message: `Token ${current.displayNumber} skipped`,
    token: current
  });
};

// Announce the current token again
const recallToken = async (req, res) => {
  const counter = await loadCounterForUser(req);
  const current = await getCounterCurrentToken(counter._id);

  if (!current || current.status !== "CALLED") {
    throw httpError(400, "There is no called token to recall");
  }

  const payload = { ...tokenPayload(current, counter), recall: true };

  notifyUser(current.customer._id, "token:called", payload);
  emitAnnouncement(payload.centerId, payload);

  res.status(200).json({
    message: `Token ${current.displayNumber} announced again`,
    token: current
  });
};

module.exports = {
  getMyCounters,
  getCounterDetails,
  callNext,
  startService,
  completeService,
  skipToken,
  recallToken
};
