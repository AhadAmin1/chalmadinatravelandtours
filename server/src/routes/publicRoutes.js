const express = require('express');
const { z } = require('zod');
const publicController = require('../controllers/publicController');
const inquiryController = require('../controllers/inquiryController');
const validate = require('../middleware/validate');
const { inquiryRateLimiter } = require('../middleware/rateLimiter');
const { paginationQuerySchema, publicInquirySchema } = require('../utils/validators');

const router = express.Router();

const keyParamSchema = z.object({ key: z.string().trim().min(1).max(60) });
const slugParamSchema = z.object({ slug: z.string().trim().min(1).max(200) });

router.get('/settings', publicController.getSettings);
router.get('/pages/:key', validate({ params: keyParamSchema }), publicController.getPageByKey);
router.get('/seo/:key', validate({ params: keyParamSchema }), publicController.getPageSeo);
router.get('/packages', validate({ query: paginationQuerySchema }), publicController.getPackages);
router.get(
  '/packages/:slug',
  validate({ params: slugParamSchema, query: paginationQuerySchema.partial() }),
  publicController.getPackageBySlug
);
router.get('/hotels', validate({ query: paginationQuerySchema }), publicController.getHotels);
router.get('/services', validate({ query: paginationQuerySchema }), publicController.getServices);
router.get('/gallery', validate({ query: paginationQuerySchema }), publicController.getGallery);
router.get('/testimonials', validate({ query: paginationQuerySchema }), publicController.getTestimonials);
router.get('/faqs', validate({ query: paginationQuerySchema }), publicController.getFaqs);
router.get('/sitemap-data', publicController.getSitemapData);

router.post('/inquiries', inquiryRateLimiter, validate({ body: publicInquirySchema }), inquiryController.submitPublicInquiry);

module.exports = router;
