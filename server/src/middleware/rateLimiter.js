const rateLimit = require('express-rate-limit');

const stores = [];

const createStore = () => {
  const store = new rateLimit.MemoryStore();
  stores.push(store);
  return store;
};

const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: createStore(),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        data: null,
        message,
      });
    },
  });

const loginRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts from this IP. Please try again after 15 minutes.',
});

const forgotPasswordRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password reset requests. Please try again after 15 minutes.',
});

const inquiryRateLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'You have submitted too many inquiries. Please try again in an hour.',
});

const apiRateLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 400,
  message: 'Too many requests from this IP. Please slow down.',
});

const resetRateLimitersForTests = () => {
  for (const store of stores) {
    if (typeof store.resetAll === 'function') {
      store.resetAll();
    }
  }
};

module.exports = {
  loginRateLimiter,
  forgotPasswordRateLimiter,
  inquiryRateLimiter,
  apiRateLimiter,
  resetRateLimitersForTests,
};
