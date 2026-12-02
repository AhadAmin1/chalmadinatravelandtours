const request = require('supertest');
const mongoose = require('mongoose');
const sharp = require('sharp');
const { createApp } = require('../src/app');
const { Package, Media, Inquiry } = require('../src/models');
const { seedDatabase } = require('../src/seed');
const { resetRateLimitersForTests } = require('../src/middleware/rateLimiter');
const cacheService = require('../src/services/cacheService');

describe('Content, Cache Invalidation, Media Upload, Inquiries & SEO APIs', () => {
  const app = createApp();
  const adminEmail = 'superadmin@madinatravel.test';
  const adminPassword = 'StrongPassword123';
  let adminToken = '';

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

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: adminEmail, password: adminPassword });
    adminToken = loginRes.body.data.accessToken;
  });

  test('GET /api/health returns database status, storage, cache and dynamic Hijri calendar', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.calendar.gregorian.year).toBe(new Date().getUTCFullYear());
    expect(res.body.data.calendar.hijri.calendar).toBe('islamic-umalqura');
  });

  test('public endpoints serve seeded published data and invalidate cache immediately on admin edit', async () => {
    const pubBefore = await request(app).get('/api/public/packages?category=umrah');
    expect(pubBefore.status).toBe(200);
    expect(pubBefore.body.data.items.length).toBeGreaterThanOrEqual(2);

    const targetPkg = pubBefore.body.data.items[0];
    const originalTitle = targetPkg.title;

    // Warm single-package cache as well
    const slugBefore = await request(app).get(`/api/public/packages/${targetPkg.slug}`);
    expect(slugBefore.status).toBe(200);
    expect(slugBefore.body.data.title).toBe(originalTitle);

    // Admin updates title -> must invalidate public cache immediately
    const updatedTitle = `${originalTitle} - Verified Instant Update`;
    const adminUpdate = await request(app)
      .patch(`/api/admin/packages/${targetPkg._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: updatedTitle });
    expect(adminUpdate.status).toBe(200);

    const pubAfter = await request(app).get(`/api/public/packages/${targetPkg.slug}`);
    expect(pubAfter.status).toBe(200);
    expect(pubAfter.body.data.title).toBe(updatedTitle);
  });

  test('past departure dates auto-close on public package queries and hide when ?hidePast=true', async () => {
    const pkg = await Package.findOne({ category: 'umrah' });
    const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const futureDate = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);

    pkg.departureDates = [
      { date: pastDate, seatsTotal: 30, seatsAvailable: 10, status: 'Open', notes: 'Expired group' },
      { date: futureDate, seatsTotal: 30, seatsAvailable: 20, status: 'Open', notes: 'Upcoming group' },
    ];
    await pkg.save();
    await cacheService.invalidatePublicContent();

    const defaultRes = await request(app).get(`/api/public/packages/${pkg.slug}`);
    expect(defaultRes.status).toBe(200);
    expect(defaultRes.body.data.departureDates[0].status).toBe('Closed');
    expect(defaultRes.body.data.departureDates[0].isPast).toBe(true);
    expect(defaultRes.body.data.departureDates[1].status).toBe('Open');

    const hiddenRes = await request(app).get(`/api/public/packages/${pkg.slug}?hidePast=true`);
    expect(hiddenRes.status).toBe(200);
    expect(hiddenRes.body.data.departureDates.length).toBe(1);
    expect(hiddenRes.body.data.departureDates[0].notes).toBe('Upcoming group');
  });

  test('uploads real PNG -> converts to WebP + thumbnail, rejects fake magic bytes, blocks delete if in use', async () => {
    // Reject spoofed non-image bytes claiming to be image/png
    const fakeRes = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('files', Buffer.from('not-actually-an-image'), {
        filename: 'spoof.png',
        contentType: 'image/png',
      });
    expect(fakeRes.status).toBe(400);

    // Create genuine 64x64 PNG via sharp
    const pngBuffer = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 3,
        background: { r: 15, g: 81, b: 50 },
      },
    })
      .png()
      .toBuffer();

    const uploadRes = await request(app)
      .post('/api/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('folder', 'packages')
      .field('alt', 'Masjid al-Haram test asset')
      .attach('files', pngBuffer, {
        filename: 'haram-sample.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    const uploaded = uploadRes.body.data.items[0];
    expect(uploaded.mimeType).toBe('image/webp');
    expect(uploaded.url).toMatch(/\.webp$/);
    expect(uploaded.thumbnailUrl).toMatch(/thumb-.*\.webp$/);

    // Attach media to a package -> delete should return 409 Conflict
    const pkg = await Package.findOne();
    pkg.images.push({ url: uploaded.url, publicId: uploaded.publicId, alt: uploaded.alt });
    await pkg.save();

    const blockedDelete = await request(app)
      .delete(`/api/admin/media/${uploaded._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.data.inUse).toBe(true);
    expect(blockedDelete.body.data.references.length).toBeGreaterThan(0);

    // Force delete succeeds
    const forceDelete = await request(app)
      .delete(`/api/admin/media/${uploaded._id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(forceDelete.status).toBe(200);
    expect(await Media.findById(uploaded._id)).toBeNull();
  });

  test('handles public inquiries (honeypot + WhatsApp link), admin workflow, CSV export, dashboard, and SEO routes', async () => {
    // Honeypot bot blocked
    const botRes = await request(app)
      .post('/api/public/inquiries')
      .send({
        type: 'inquiry',
        name: 'Bot',
        email: 'bot@example.com',
        phone: '+923001112233',
        website: 'http://spam.example.com',
      });
    expect(botRes.status).toBe(400);

    const pkg = await Package.findOne({ category: 'umrah' }).lean();
    const inquiryRes = await request(app)
      .post('/api/public/inquiries')
      .send({
        type: 'booking',
        name: 'Bilal Ahmed',
        email: 'bilal@example.com',
        phone: '+92 300 9876543',
        travelersCount: 4,
        packageId: String(pkg._id),
        message: 'Looking for Quad room near Haram.',
      });

    expect(inquiryRes.status).toBe(201);
    expect(inquiryRes.body.data.referenceCode).toMatch(/^MTT-/);
    expect(inquiryRes.body.data.whatsappLink).toContain('https://wa.me/');

    const inquiryId = inquiryRes.body.data.id;

    // Admin updates status and adds note
    const statusRes = await request(app)
      .patch(`/api/admin/inquiries/${inquiryId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Confirmed' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.status).toBe('Confirmed');

    const noteRes = await request(app)
      .post(`/api/admin/inquiries/${inquiryId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Passport copies verified.' });
    expect(noteRes.status).toBe(200);
    expect(noteRes.body.data.notes.length).toBe(1);

    // CSV export
    const csvRes = await request(app)
      .get('/api/admin/inquiries/export/csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Bilal Ahmed');

    // Dashboard & SEO endpoints
    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.counts.inquiries.byStatus.Confirmed).toBe(1);
    expect(dashRes.body.data.last30DaysChart.length).toBe(30);

    const sitemapXmlRes = await request(app).get('/sitemap.xml');
    expect(sitemapXmlRes.status).toBe(200);
    expect(sitemapXmlRes.text).toContain('<urlset');

    const robotsRes = await request(app).get('/robots.txt');
    expect(robotsRes.status).toBe(200);
    expect(robotsRes.text).toContain('Sitemap:');

    // Page reset-to-default works
    await request(app)
      .patch('/api/admin/pages/home/sections/hero')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Temporary Modified Title' });

    const resetRes = await request(app)
      .post('/api/admin/pages/home/reset')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ section: 'hero' });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.hero.title).toContain('Sacred Journey');

    expect(await Inquiry.countDocuments()).toBe(1);
  });
});
