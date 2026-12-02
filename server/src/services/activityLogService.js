const { ActivityLog } = require('../models');

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'currentPassword',
  'newPassword',
  'resetPasswordTokenHash',
  'refreshToken',
  'accessToken',
]);

const redactSnapshot = (value) => {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map(redactSnapshot);
  }
  if (typeof value === 'object' && !(value instanceof Date)) {
    const plain = typeof value.toObject === 'function' ? value.toObject() : value;
    const result = {};
    for (const [k, v] of Object.entries(plain)) {
      if (SENSITIVE_KEYS.has(k)) continue;
      result[k] = redactSnapshot(v);
    }
    return result;
  }
  return value;
};

/**
 * Records an immutable audit entry for every admin mutation and auth security event.
 */
const recordActivity = async ({
  req = null,
  user = null,
  action,
  entity,
  entityId = '',
  summary = '',
  before = null,
  after = null,
}) => {
  try {
    const actor = user || req?.user || null;
    await ActivityLog.create({
      user: actor?._id || actor?.id || null,
      userEmail: actor?.email || 'system',
      userRole: actor?.role || 'system',
      action,
      entity,
      entityId: entityId ? String(entityId) : '',
      summary,
      before: redactSnapshot(before),
      after: redactSnapshot(after),
      ip: req?.ip || '',
      userAgent: req?.get ? String(req.get('user-agent') || '').slice(0, 250) : '',
    });
  } catch (err) {
    // Activity logging should never break primary operations
    console.warn('[ActivityLog] Failed to record entry:', err.message);
  }
};

module.exports = { recordActivity, redactSnapshot };
