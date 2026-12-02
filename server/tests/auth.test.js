const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const { User, ActivityLog } = require('../src/models');
const { seedDatabase } = require('../src/seed');
const { resetRateLimitersForTests } = require('../src/middleware/rateLimiter');
const cacheService = require('../src/services/cacheService');

const extractCookies = (setCookieHeaders = []) => {
  const map = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      map[pair.slice(0, eqIndex).trim()] = pair.slice(eqIndex + 1).trim();
    }
  }
  return map;
};

describe('Auth, Security & RBAC', () => {
  const app = createApp();
  const adminEmail = 'superadmin@madinatravel.test';
  const adminPassword = 'StrongPassword123';
  const editorEmail = 'editor@madinatravel.test';
  const editorPassword = 'EditorPassword123';

  beforeEach(async () => {
    resetRateLimitersForTests();
    await cacheService.flush();
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }

    await seedDatabase({
      adminEmail,
      adminPassword,
      adminName: 'Test Superadmin',
    });

    const editorHash = await User.hashPassword(editorPassword);
    await User.create({
      name: 'Content Editor',
      email: editorEmail,
      passwordHash: editorHash,
      role: 'editor',
      isActive: true,
    });
  });

  test('logs in superadmin, sets httpOnly cookies, and exposes /api/auth/me', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(adminEmail);
    expect(res.body.data.user.role).toBe('superadmin');
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.csrfToken).toBeTruthy();

    const cookies = res.headers['set-cookie'];
    expect(cookies.some((c) => c.startsWith('accessToken=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.data.accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(adminEmail);
  });

  test('rejects wrong password with 401 and locks account after 5 failed attempts (423)', async () => {
    for (let i = 1; i <= 4; i += 1) {
      const failRes = await request(app)
        .post('/api/auth/login')
        .send({ email: adminEmail, password: 'WrongPassword999' });
      expect(failRes.status).toBe(401);
    }

    // 5th attempt triggers account lock (423 Locked)
    const lockRes = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: 'WrongPassword999' });
    expect(lockRes.status).toBe(423);

    // 6th attempt from same IP hits rate limiter (429 Too Many Requests)
    const rateRes = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword });
    expect(rateRes.status).toBe(429);

    // Reset IP limiter to confirm account remains locked even with correct password
    resetRateLimitersForTests();
    const stillLocked = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword });
    expect(stillLocked.status).toBe(423);
  });

  test('enforces role restrictions: editor can edit content but cannot manage users/settings/delete/activity logs', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: editorEmail, password: editorPassword });

    const editorToken = loginRes.body.data.accessToken;

    // Editor CAN list and create packages
    const listPkg = await request(app)
      .get('/api/admin/packages')
      .set('Authorization', `Bearer ${editorToken}`);
    expect(listPkg.status).toBe(200);
    const firstPkgId = listPkg.body.data.items[0]._id;

    const updatePkg = await request(app)
      .patch(`/api/admin/packages/${firstPkgId}`)
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ shortDescription: 'Updated by authorized editor' });
    expect(updatePkg.status).toBe(200);

    // Editor CANNOT access superadmin routes
    const usersRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${editorToken}`);
    expect(usersRes.status).toBe(403);

    const settingsUpdateRes = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${editorToken}`)
      .send({ brandName: 'Unauthorized Brand Change' });
    expect(settingsUpdateRes.status).toBe(403);

    const logsRes = await request(app)
      .get('/api/admin/activity-logs')
      .set('Authorization', `Bearer ${editorToken}`);
    expect(logsRes.status).toBe(403);

    const deletePkgRes = await request(app)
      .delete(`/api/admin/packages/${firstPkgId}`)
      .set('Authorization', `Bearer ${editorToken}`);
    expect(deletePkgRes.status).toBe(403);
  });

  test('refreshes access token via httpOnly refreshToken cookie + CSRF token and rejects CSRF mismatch', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword });

    expect(loginRes.status).toBe(200);
    const cookies = extractCookies(loginRes.headers['set-cookie']);
    const csrfToken = cookies['XSRF-TOKEN'];

    // Missing CSRF header on cookie-authenticated mutation must be blocked
    const blockedRefresh = await agent.post('/api/auth/refresh');
    expect(blockedRefresh.status).toBe(403);

    // Valid CSRF header + httpOnly refreshToken cookie succeeds
    const refreshRes = await agent
      .post('/api/auth/refresh')
      .set('X-CSRF-Token', csrfToken);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.success).toBe(true);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Logout revokes tokenVersion
    const nextCookies = extractCookies(refreshRes.headers['set-cookie']);
    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', nextCookies['XSRF-TOKEN'] || csrfToken);
    expect(logoutRes.status).toBe(200);

    // Old Bearer accessToken is now rejected due to incremented refreshTokenVersion
    const revokedRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    expect(revokedRes.status).toBe(401);

    const logsCount = await ActivityLog.countDocuments({ action: 'auth' });
    expect(logsCount).toBeGreaterThanOrEqual(2);
  });
});
