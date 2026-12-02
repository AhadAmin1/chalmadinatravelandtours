const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { AppError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const extractAccessToken = (req) => {
  if (req.cookies && req.cookies.accessToken) {
    return req.cookies.accessToken;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
};

const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractAccessToken(req);
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtAccessSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Access token expired', 401);
    }
    throw new AppError('Invalid access token', 401);
  }

  if (payload.type !== 'access' || !payload.sub) {
    throw new AppError('Invalid token payload', 401);
  }

  const user = await User.findById(payload.sub).lean();
  if (!user || !user.isActive) {
    throw new AppError('Account is inactive or not found', 401);
  }

  if (payload.tokenVersion !== user.refreshTokenVersion) {
    throw new AppError('Session has been revoked. Please sign in again.', 401);
  }

  req.user = user;
  req.authMethod = req.cookies?.accessToken ? 'cookie' : 'bearer';
  next();
});

const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new AppError('Forbidden: insufficient role permissions', 403));
  }
  return next();
};

module.exports = { requireAuth, requireRole, extractAccessToken };
