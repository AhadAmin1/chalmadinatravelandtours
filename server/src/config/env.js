const crypto = require('crypto');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Ephemeral in-memory fallback secrets for local development/testing when env vars are unset.
// In production, explicit secrets should always be configured via environment variables.
const ephemeralAccessSecret = crypto.randomBytes(32).toString('hex');
const ephemeralRefreshSecret = crypto.randomBytes(32).toString('hex');

const parseOrigins = (raw) => {
  if (!raw || typeof raw !== 'string') {
    return ['http://localhost:3000', 'http://localhost:3001'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin && origin !== '*');
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  appName: process.env.APP_NAME || 'Madina Travel and Tours',
  studioName: process.env.AGENCY_STUDIO || 'Zyralume Studio',
  publicSiteUrl: (process.env.PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  adminSiteUrl: (process.env.ADMIN_SITE_URL || 'http://localhost:3001').replace(/\/$/, ''),
  apiBaseUrl: (process.env.API_BASE_URL || 'http://localhost:5000').replace(/\/$/, ''),

  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/madina_travel',
  mongoMaxRetries: Math.max(1, Number(process.env.MONGODB_MAX_RETRIES) || 5),
  mongoRetryDelayMs: Math.max(500, Number(process.env.MONGODB_RETRY_DELAY_MS) || 3000),

  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || ephemeralAccessSecret,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || ephemeralRefreshSecret,
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,

  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),

  cacheDriver: (process.env.CACHE_DRIVER || 'memory').toLowerCase() === 'redis' ? 'redis' : 'memory',
  cacheTtlSeconds: Math.max(10, Number(process.env.CACHE_TTL_SECONDS) || 300),
  redisUrl: process.env.REDIS_URL || '',

  storageDriver: (process.env.STORAGE || 'local').toLowerCase() === 'cloudinary' ? 'cloudinary' : 'local',
  uploadDir: path.resolve(__dirname, '../../', process.env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: Math.min(10, Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 5)) * 1024 * 1024,

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'madina-travel',
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    fromName: process.env.SMTP_FROM_NAME || 'Madina Travel and Tours',
    fromEmail: process.env.SMTP_FROM_EMAIL || '',
    adminNotificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || '',
  },

  whatsappDefaultNumber: (process.env.WHATSAPP_DEFAULT_NUMBER || '923001234567').replace(/\D/g, ''),

  seedAdmin: {
    name: process.env.SEED_ADMIN_NAME || 'Super Admin',
    email: process.env.SEED_ADMIN_EMAIL || '',
    password: process.env.SEED_ADMIN_PASSWORD || '',
  },

  backupDir: path.resolve(__dirname, '../../', process.env.BACKUP_DIR || 'backups'),
  backupRetentionDays: Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS) || 14),
};

module.exports = env;
