const logger = require('../utils/logger');

/**
 * Centralized error handler — must be registered LAST in Express middleware chain.
 * Catches errors thrown with next(err) or unhandled promise rejections in async routes.
 */
const errorHandler = (err, req, res, next) => {
  // Determine status code
  const statusCode = err.statusCode || err.status || 500;

  // Log all 5xx errors as errors, 4xx as warnings
  const logFn = statusCode >= 500 ? logger.error.bind(logger) : logger.warn.bind(logger);
  logFn('Request error', {
    message: err.message,
    stack: statusCode >= 500 ? err.stack : undefined,
    method: req.method,
    url: req.originalUrl,
    user_id: req.user?.id,
    status: statusCode,
  });

  // Don't leak internal error details in production
  const message = process.env.NODE_ENV === 'production' && statusCode >= 500
    ? 'Internal server error'
    : err.message || 'Something went wrong';

  res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV !== 'production' && statusCode >= 500 && { stack: err.stack }),
  });
};

/**
 * Async wrapper — eliminates try/catch boilerplate in route handlers.
 * Usage: router.get('/path', asyncHandler(async (req, res) => { ... }))
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = { errorHandler, asyncHandler };
