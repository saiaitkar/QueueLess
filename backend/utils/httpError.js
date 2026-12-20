// Small helper so controllers can `throw httpError(404, "...")`
// and the central error handler sends the right status code.
const httpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

module.exports = httpError;
