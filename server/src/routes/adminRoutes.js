const express = require('express');
const { z } = require('zod');
const { requireAuth, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const adminContent = require('../controllers/adminContentController');
const userController = require('../controllers/userController');
const mediaController = require('../controllers/mediaController');
const inquiryController = require('../controllers/inquiryController');
const dashboardController = require('../controllers/dashboardController');
const {
  objectIdParamSchema,
  paginationQuerySchema,
  createUserSchema,
  updateUserSchema,
  siteSettingsSchema,
  pageContentSchema,
  packageSchema,
  hotelSchema,
  serviceSchema,
  gallerySchema,
  testimonialSchema,
  faqSchema,
  reorderSchema,
  bulkDeleteSchema,
} = require('../utils/validators');

const router = express.Router();

// All admin endpoints require valid JWT auth and an admin/editor role
router.use(requireAuth, requireRole('superadmin', 'editor'));

const registerCrudRoutes = (basePath, crudController, bodySchema) => {
  const sub = express.Router();
  sub.get('/', validate({ query: paginationQuerySchema }), crudController.list);
  sub.post('/', validate({ body: bodySchema }), crudController.create);
  sub.patch('/reorder', validate({ body: reorderSchema }), crudController.reorder);
  sub.post('/bulk-delete', requireRole('superadmin'), validate({ body: bulkDeleteSchema }), crudController.bulkDelete);
  sub.get('/:id', validate({ params: objectIdParamSchema }), crudController.getById);
  sub.put('/:id', validate({ params: objectIdParamSchema, body: bodySchema }), crudController.update);
  sub.patch('/:id', validate({ params: objectIdParamSchema, body: bodySchema.partial() }), crudController.update);
  sub.post('/:id/duplicate', validate({ params: objectIdParamSchema }), crudController.duplicate);
  sub.patch(
    '/:id/status',
    validate({
      params: objectIdParamSchema,
      body: z.object({ status: z.enum(['draft', 'published']).optional(), isActive: z.boolean().optional() }).default({}),
    }),
    crudController.toggleStatus
  );
  sub.delete('/:id', requireRole('superadmin'), validate({ params: objectIdParamSchema }), crudController.remove);
  router.use(basePath, sub);
};

// Dashboard & Activity Logs
router.get('/dashboard', dashboardController.getDashboardStats);
router.get('/activity-logs', requireRole('superadmin'), dashboardController.listActivityLogs);
router.get('/activity-logs/export', requireRole('superadmin'), dashboardController.exportActivityLogs);

// Users (Superadmin only)
router.get('/users', requireRole('superadmin'), userController.listUsers);
router.post('/users', requireRole('superadmin'), validate({ body: createUserSchema }), userController.createUser);
router.patch(
  '/users/:id',
  requireRole('superadmin'),
  validate({ params: objectIdParamSchema, body: updateUserSchema }),
  userController.updateUser
);
router.delete(
  '/users/:id',
  requireRole('superadmin'),
  validate({ params: objectIdParamSchema }),
  userController.deleteUser
);

// SiteSettings (Superadmin updates settings; editor can read)
router.get('/settings', adminContent.getSiteSettings);
router.put('/settings', requireRole('superadmin'), validate({ body: siteSettingsSchema }), adminContent.updateSiteSettings);
router.patch('/settings', requireRole('superadmin'), validate({ body: siteSettingsSchema }), adminContent.updateSiteSettings);

// Pages (section-wise updates + reset-to-default)
const pageKeyParam = z.object({ key: z.string().trim().min(1).max(60) });
router.get('/pages', adminContent.listPages);
router.get('/pages/:key', validate({ params: pageKeyParam }), adminContent.getPageByKey);
router.put('/pages/:key', validate({ params: pageKeyParam, body: pageContentSchema }), adminContent.upsertPageByKey);
router.patch(
  '/pages/:key/sections/:sectionKey',
  validate({
    params: z.object({ key: z.string().trim().min(1).max(60), sectionKey: z.string().trim().min(1).max(80) }),
    body: z.record(z.string(), z.any()),
  }),
  adminContent.updatePageSection
);
router.post(
  '/pages/:key/reset',
  validate({
    params: pageKeyParam,
    body: z.object({ section: z.string().trim().max(40).optional() }).default({}),
  }),
  adminContent.resetPageToDefault
);

// Content Modules via CRUD factory
registerCrudRoutes('/packages', adminContent.packageCrud, packageSchema);
registerCrudRoutes('/hotels', adminContent.hotelCrud, hotelSchema);
registerCrudRoutes('/services', adminContent.serviceCrud, serviceSchema);
registerCrudRoutes('/gallery', adminContent.galleryCrud, gallerySchema);
registerCrudRoutes('/testimonials', adminContent.testimonialCrud, testimonialSchema);
registerCrudRoutes('/faqs', adminContent.faqCrud, faqSchema);

// Media Library
router.get('/media', validate({ query: paginationQuerySchema.extend({ folder: z.string().optional(), storage: z.string().optional() }) }), mediaController.listMedia);
router.post('/media', upload.array('files', 10), mediaController.uploadMedia);
router.patch(
  '/media/:id',
  validate({
    params: objectIdParamSchema,
    body: z.object({ alt: z.string().trim().max(200).optional(), folder: z.string().trim().max(60).optional() }),
  }),
  mediaController.updateMedia
);
router.delete(
  '/media/:id',
  requireRole('superadmin'),
  validate({ params: objectIdParamSchema }),
  mediaController.deleteMedia
);

// Inquiries & Bookings
router.get('/inquiries', inquiryController.listInquiries);
router.get('/inquiries/export/csv', inquiryController.exportInquiriesCsv);
router.get('/inquiries/:id', validate({ params: objectIdParamSchema }), inquiryController.getInquiryById);
router.patch(
  '/inquiries/:id/status',
  validate({
    params: objectIdParamSchema,
    body: z.object({ status: z.enum(['New', 'Contacted', 'Confirmed', 'Closed']) }),
  }),
  inquiryController.updateInquiryStatus
);
router.post(
  '/inquiries/:id/notes',
  validate({
    params: objectIdParamSchema,
    body: z.object({ text: z.string().trim().min(1).max(1500) }),
  }),
  inquiryController.addInquiryNote
);
router.delete(
  '/inquiries/:id',
  requireRole('superadmin'),
  validate({ params: objectIdParamSchema }),
  inquiryController.deleteInquiry
);

module.exports = router;
