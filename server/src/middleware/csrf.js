const crypto = require('crypto');
const env = require('../config/env');
const { AppError } = require('../utils/apiResponse');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const isHttpsRequest = (req) => {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return env.isProduction;
};

const getCookieOptions = (req, { httpOnly = true, maxAgeMs } = {}) => ({
  httpOnly,
  secure: isHttpsRequest(req),
  sameSite: env.cookieSameSite,
  domain: env.cookieDomain || undefined,
  path: '/',
  ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
});

const issueCsrfToken = (req, res) => {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie('XSRF-TOKEN', token, getCookieOptions(req, { httpOnly: false, maxAgeMs: 7 * 24 * 60 * 60 * 1000 }));
  return token;
};

/**
 * Enforces CSRF protection (double-submit cookie + Origin/Host check) whenever
 * a state-changing request carries authentication cookies.
 */
const verifyCsrf = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const hasAuthCookie = Boolean(req.cookies?.accessToken || req.cookies?.refreshToken);
  if (!hasAuthCookie) {
    return next();
  }

  // Verify Origin if provided by browser
  const origin = req.headers.origin;
  if (origin) {
    const allowedSet = new Set([
      ...env.corsOrigins,
      env.publicSiteUrl,
      env.adminSiteUrl,
      `${req.protocol}://${req.get('host')}`,
    ]);
    if (!allowedSet.has(origin)) {
      return next(new AppError('CSRF validation failed: untrusted origin', 403));
    }
  }

  const cookieToken = req.cookies?.['XSRF-TOKEN'];
  const headerToken = req.headers['x-csrf-token'] || req.headers['x-xsrf-token'];

  if (!cookieToken || !headerToken || typeof headerToken !== 'string') {
    return next(new AppError('CSRF token missing', 403));
  }

  const cookieBuf = Buffer.from(cookieToken);
  const headerBuf = Buffer.from(headerToken);
  if (cookieBuf.length !== headerBuf.length || !crypto.timingSafeEqual(cookieBuf, headerBuf)) {
    return next(new AppError('Invalid CSRF token', 403));
  }

  return next();
};

module.exports = { getCookieOptions, issueCsrfToken, verifyCsrf, isHttpsRequest };
