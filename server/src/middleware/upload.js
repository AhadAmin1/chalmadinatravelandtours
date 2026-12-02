const multer = require('multer');
const env = require('../config/env');
const { AppError } = require('../utils/apiResponse');

const ALLOWED_CLIENT_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadBytes,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_CLIENT_MIMES.has(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG, WebP, AVIF images or MP4/WebM hero videos are allowed.', 400));
    }
    return cb(null, true);
  },
});

module.exports = upload;
