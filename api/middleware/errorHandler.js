function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || "Server error";
  if (err.name === "ValidationError") status = 400;
  if (err.name === "CastError") { status = 400; message = `Invalid ${err.path}: ${err.value}`; }
  if (err.code === 11000) { status = 409; message = `Duplicate value for ${Object.keys(err.keyValue).join(", ")}`; }
  res.status(status).json({ success: false, message });
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

module.exports = { notFound, errorHandler, httpError };
