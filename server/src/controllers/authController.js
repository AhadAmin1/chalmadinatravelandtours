const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getCookieOptions, issueCsrfToken } = require('../middleware/csrf');
const { recordActivity } = require('../services/activityLogService');
const { sendPasswordResetEmail } = require('../services/emailService');

const parseDurationToMs = (spec, fallbackMs) => {
  const match = String(spec || '').match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return amount * (multipliers[unit] || 60000);
};

const signTokens = (user) => {
  const accessToken = jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      type: 'access',
      tokenVersion: user.refreshTokenVersion || 0,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );

  const refreshToken = jwt.sign(
    {
      sub: String(user._id),
      type: 'refresh',
      tokenVersion: user.refreshTokenVersion || 0,
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );

  return { accessToken, refreshToken };
};

const setAuthCookies = (req, res, { accessToken, refreshToken }) => {
  const accessMaxAge = parseDurationToMs(env.jwtAccessExpiresIn, 15 * 60 * 1000);
  const refreshMaxAge = parseDurationToMs(env.jwtRefreshExpiresIn, 7 * 24 * 60 * 60 * 1000);

  res.cookie('accessToken', accessToken, getCookieOptions(req, { httpOnly: true, maxAgeMs: accessMaxAge }));
  res.cookie('refreshToken', refreshToken, getCookieOptions(req, { httpOnly: true, maxAgeMs: refreshMaxAge }));
  return issueCsrfToken(req, res);
};

const clearAuthCookies = (req, res) => {
  const opts = getCookieOptions(req, { httpOnly: true });
  res.clearCookie('accessToken', opts);
  res.clearCookie('refreshToken', opts);
  res.clearCookie('XSRF-TOKEN', getCookieOptions(req, { httpOnly: false }));
};

const getCsrfToken = asyncHandler(async (req, res) => {
  const csrfToken = issueCsrfToken(req, res);
  return sendSuccess(res, { csrfToken }, 'CSRF token issued');
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account has been deactivated. Contact a superadmin.', 403);
  }

  if (user.isLocked) {
    const minutesRemaining = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000));
    throw new AppError(
      `Account temporarily locked due to failed login attempts. Try again in ${minutesRemaining} minute(s).`,
      423
    );
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    await user.recordFailedLogin();
    await recordActivity({
      req,
      user,
      action: 'auth',
      entity: 'User',
      entityId: user._id,
      summary: `Failed login attempt (${user.loginAttempts}/5) for ${user.email}`,
    });

    if (user.isLocked) {
      throw new AppError('Account locked for 15 minutes after 5 failed login attempts.', 423);
    }
    throw new AppError('Invalid email or password', 401);
  }

  await user.resetLoginAttempts();
  const tokens = signTokens(user);
  const csrfToken = setAuthCookies(req, res, tokens);

  await recordActivity({
    req,
    user,
    action: 'auth',
    entity: 'User',
    entityId: user._id,
    summary: `Signed in: ${user.email} (${user.role})`,
  });

  return sendSuccess(
    res,
    {
      user: user.toJSON(),
      accessToken: tokens.accessToken,
      csrfToken,
    },
    'Signed in successfully'
  );
});

const refresh = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken) {
    throw new AppError('Refresh token missing', 401);
  }

  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    clearAuthCookies(req, res);
    throw new AppError('Invalid or expired refresh token', 401);
  }

  if (payload.type !== 'refresh' || !payload.sub) {
    throw new AppError('Invalid refresh token payload', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    clearAuthCookies(req, res);
    throw new AppError('Account not found or inactive', 401);
  }

  if (payload.tokenVersion !== user.refreshTokenVersion) {
    clearAuthCookies(req, res);
    throw new AppError('Refresh token has been revoked', 401);
  }

  const tokens = signTokens(user);
  const csrfToken = setAuthCookies(req, res, tokens);

  return sendSuccess(
    res,
    {
      user: user.toJSON(),
      accessToken: tokens.accessToken,
      csrfToken,
    },
    'Session refreshed'
  );
});

const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await User.findByIdAndUpdate(req.user._id, { $inc: { refreshTokenVersion: 1 } });
    await recordActivity({
      req,
      action: 'auth',
      entity: 'User',
      entityId: req.user._id,
      summary: `Signed out: ${req.user.email}`,
    });
  }
  clearAuthCookies(req, res);
  return sendSuccess(res, null, 'Signed out successfully');
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user }, 'Profile fetched');
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const isValid = await user.comparePassword(currentPassword);
  if (!isValid) {
    throw new AppError('Current password is incorrect', 400);
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.refreshTokenVersion += 1;
  await user.save();

  const tokens = signTokens(user);
  const csrfToken = setAuthCookies(req, res, tokens);

  await recordActivity({
    req,
    user,
    action: 'auth',
    entity: 'User',
    entityId: user._id,
    summary: `Password changed for ${user.email}`,
  });

  return sendSuccess(
    res,
    {
      accessToken: tokens.accessToken,
      csrfToken,
    },
    'Password updated successfully'
  );
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true });

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    await sendPasswordResetEmail({ user, resetToken: rawToken }).catch((err) => {
      console.warn('[Auth] Failed sending reset email:', err.message);
    });

    await recordActivity({
      req,
      user,
      action: 'auth',
      entity: 'User',
      entityId: user._id,
      summary: `Password reset requested for ${user.email}`,
    });
  }

  // Always return generic confirmation to avoid account enumeration
  return sendSuccess(
    res,
    null,
    'If an account with that email exists, a password reset link valid for 15 minutes has been sent.'
  );
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired', 400);
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  user.loginAttempts = 0;
  user.lockUntil = null;
  user.refreshTokenVersion += 1;
  await user.save();

  await recordActivity({
    req,
    user,
    action: 'auth',
    entity: 'User',
    entityId: user._id,
    summary: `Password reset completed for ${user.email}`,
  });

  return sendSuccess(res, null, 'Password reset successful. You may now sign in.');
});

module.exports = {
  getCsrfToken,
  login,
  refresh,
  logout,
  me,
  changePassword,
  forgotPassword,
  resetPassword,
};
