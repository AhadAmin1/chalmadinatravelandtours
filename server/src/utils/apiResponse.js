/**
 * Unified API response wrapper matching `{ success, data, message }`.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

const sendResponse = (res, { statusCode = 200, success = true, data = null, message = 'OK' } = {}) => {
  return res.status(statusCode).json({
    success,
    data,
    message,
  });
};

const sendSuccess = (res, data = null, message = 'Success', statusCode = 200) => {
  return sendResponse(res, { statusCode, success: true, data, message });
};

const sendError = (res, message = 'Request failed', statusCode = 500, data = null) => {
  return sendResponse(res, { statusCode, success: false, data, message });
};

module.exports = { AppError, sendResponse, sendSuccess, sendError };
