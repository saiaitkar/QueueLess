// 404 for unknown API routes
const notFound = (req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
};

// Central error handler. Express 5 forwards errors thrown in async
// controllers here automatically.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON" });
  }

  // Bad ObjectId in a URL or body, e.g. /api/services/abc
  if (err.name === "CastError") {
    return res.status(400).json({ message: `Invalid ${err.path}: ${err.value}` });
  }

  if (err.name === "ValidationError") {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
    return res.status(400).json({ message });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {}).join(", ") || "value";
    return res.status(409).json({ message: `Duplicate ${field}` });
  }

  const status = err.statusCode || err.status || 500;

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  res.status(status).json({
    message: status >= 500 ? "Something went wrong on the server" : err.message
  });
};

module.exports = { notFound, errorHandler };
