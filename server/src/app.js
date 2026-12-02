const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const morgan = require('morgan');
const fs = require('fs');

const env = require('./config/env');
const apiRoutes = require('./routes');
const publicController = require('./controllers/publicController');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { verifyCsrf } = require('./middleware/csrf');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);
  app.set('etag', 'strong');
  app.disable('x-powered-by');

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Strict origin allowlist CORS (never wildcard with credentials)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token', 'X-XSRF-TOKEN', 'X-Requested-With'],
    })
  );

  app.use(compression());
  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  // Body size limits & parsers
  app.use(express.json({ limit: '250kb' }));
  app.use(express.urlencoded({ extended: true, limit: '250kb' }));
  app.use(cookieParser());

  // NoSQL injection & HTTP Parameter Pollution hardening
  app.use(mongoSanitize({ replaceWith: '_' }));
  app.use(hpp());

  // Static local uploads directory (active fallback when STORAGE=local)
  if (!fs.existsSync(env.uploadDir)) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }
  app.use(
    '/uploads',
    express.static(env.uploadDir, {
      maxAge: '7d',
      etag: true,
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // SEO root endpoints
  app.get('/sitemap.xml', publicController.getSitemapXml);
  app.get('/robots.txt', publicController.getRobotsTxt);

  // API rate limiting + CSRF check on cookie-authenticated mutations
  app.use('/api', apiRateLimiter, verifyCsrf, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = { createApp };
