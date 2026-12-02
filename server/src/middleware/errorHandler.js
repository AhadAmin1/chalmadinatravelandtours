const env = require('../config/env');

const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    data: null,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let data = err.details || null;

  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = `File too large. Maximum size is ${Math.round(env.maxUploadBytes / (1024 * 1024))}MB.`;
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Maximum 10 files can be uploaded at once.';
    } else {
      message = err.message;
    }
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for field '${err.path}'`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || {});
    message = `Duplicate value for ${duplicateFields.join(', ') || 'unique field'}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const fieldErrors = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    message = 'Database validation failed';
    data = { errors: fieldErrors };
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token expired';
  }

  if (!env.isProduction && statusCode >= 500) {
    console.error('[Error]', err);
  }

  const responseBody = {
    success: false,
    data: env.isProduction && statusCode >= 500 ? null : data,
    message: env.isProduction && statusCode >= 500 ? 'Internal server error' : message,
  };

  if (!env.isProduction && err.stack && statusCode >= 500) {
    responseBody.stack = err.stack;
  }

  res.status(statusCode).json(responseBody);
};

module.exports = { notFoundHandler, errorHandler };
