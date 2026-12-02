const express = require('express');
const mongoose = require('mongoose');
const env = require('../config/env');
const { sendSuccess } = require('../utils/apiResponse');
const { getDualCalendarDate } = require('../utils/hijriDate');
const cacheService = require('../services/cacheService');
const authRoutes = require('./authRoutes');
const publicRoutes = require('./publicRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/health', (_req, res) => {
  const dbStateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  const readyState = mongoose.connection.readyState;

  return sendSuccess(
    res,
    {
      service: env.appName,
      studio: env.studioName,
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      database: dbStateMap[readyState] || 'unknown',
      storage: env.storageDriver,
      cache: cacheService.getInfo(),
      calendar: getDualCalendarDate(new Date()),
    },
    'API is healthy'
  );
});

router.use('/auth', authRoutes);
router.use('/public', publicRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
