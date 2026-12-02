const { AppError } = require('../utils/apiResponse');
const { sanitizeDeep } = require('../utils/sanitize');

/**
 * Validates `req.body`, `req.query`, and `req.params` against Zod schemas
 * and applies deep HTML/operator sanitization to body payloads.
 */
const validate = (schemas = {}) => (req, _res, next) => {
  const errors = [];

  if (schemas.params) {
    const parsed = schemas.params.safeParse(req.params);
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((i) => ({ location: 'params', path: i.path.join('.'), message: i.message })));
    } else {
      req.params = parsed.data;
    }
  }

  if (schemas.query) {
    const parsed = schemas.query.safeParse(req.query);
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((i) => ({ location: 'query', path: i.path.join('.'), message: i.message })));
    } else {
      req.query = parsed.data;
    }
  }

  if (schemas.body) {
    const sanitizedBody = sanitizeDeep(req.body || {});
    const parsed = schemas.body.safeParse(sanitizedBody);
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((i) => ({ location: 'body', path: i.path.join('.'), message: i.message })));
    } else {
      req.body = parsed.data;
    }
  }

  if (errors.length > 0) {
    return next(new AppError('Validation failed', 400, { errors }));
  }

  return next();
};

module.exports = validate;
