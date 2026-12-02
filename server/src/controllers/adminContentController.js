const {
  SiteSettings,
  PageContent,
  Package,
  Hotel,
  Service,
  GalleryItem,
  Testimonial,
  FAQ,
} = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { createCrudController } = require('../utils/crudFactory');
const cacheService = require('../services/cacheService');
const { recordActivity } = require('../services/activityLogService');
const { getDefaultPages } = require('../seed/defaults');

// Site Settings (Singleton)
const getSiteSettings = asyncHandler(async (_req, res) => {
  let settings = await SiteSettings.findOne({ singletonKey: 'site_settings' }).lean();
  if (!settings) {
    settings = await SiteSettings.create({ singletonKey: 'site_settings' });
  }
  return sendSuccess(res, settings, 'Site settings fetched');
});

const updateSiteSettings = asyncHandler(async (req, res) => {
  const existing = await SiteSettings.findOne({ singletonKey: 'site_settings' });
  const before = existing ? existing.toObject() : null;

  const updated = await SiteSettings.findOneAndUpdate(
    { singletonKey: 'site_settings' },
    { $set: { ...req.body, singletonKey: 'site_settings' } },
    { upsert: true, new: true, runValidators: true }
  );

  await cacheService.invalidatePublicContent();
  await recordActivity({
    req,
    action: 'update',
    entity: 'SiteSettings',
    entityId: updated._id,
    summary: 'Updated global SiteSettings',
    before,
    after: updated,
  });

  return sendSuccess(res, updated, 'Site settings updated');
});

// Page Content (Key-based + Section-wise + Reset-to-default)
const listPages = asyncHandler(async (_req, res) => {
  const pages = await PageContent.find().sort('key').lean();
  return sendSuccess(res, { items: pages }, 'Pages fetched');
});

const getPageByKey = asyncHandler(async (req, res) => {
  const key = String(req.params.key || '').toLowerCase();
  const page = await PageContent.findOne({ key }).lean();
  if (!page) {
    throw new AppError(`Page '${key}' not found`, 404);
  }
  return sendSuccess(res, page, 'Page fetched');
});

const upsertPageByKey = asyncHandler(async (req, res) => {
  const key = String(req.params.key || '').toLowerCase();
  const existing = await PageContent.findOne({ key });
  const before = existing ? existing.toObject() : null;

  const updated = await PageContent.findOneAndUpdate(
    { key },
    { $set: { ...req.body, key } },
    { upsert: true, new: true, runValidators: true }
  );

  await cacheService.invalidatePublicContent();
  await recordActivity({
    req,
    action: existing ? 'update' : 'create',
    entity: 'PageContent',
    entityId: updated._id,
    summary: `${existing ? 'Updated' : 'Created'} page '${key}'`,
    before,
    after: updated,
  });

  return sendSuccess(res, updated, `Page '${key}' saved`);
});

const updatePageSection = asyncHandler(async (req, res) => {
  const key = String(req.params.key || '').toLowerCase();
  const sectionKey = String(req.params.sectionKey || '').trim();

  const page = await PageContent.findOne({ key });
  if (!page) {
    throw new AppError(`Page '${key}' not found`, 404);
  }

  const before = page.toObject();
  const directFields = new Set(['hero', 'stats', 'aboutText', 'mission', 'vision', 'team', 'seo']);

  if (directFields.has(sectionKey)) {
    if (sectionKey === 'seo') {
      if (req.body.seoTitle !== undefined) page.seoTitle = req.body.seoTitle;
      if (req.body.metaDescription !== undefined) page.metaDescription = req.body.metaDescription;
      if (req.body.ogImage !== undefined) page.ogImage = req.body.ogImage;
    } else {
      page[sectionKey] = req.body[sectionKey] !== undefined ? req.body[sectionKey] : req.body;
    }
  } else {
    const idx = page.sections.findIndex((s) => s.sectionKey === sectionKey);
    const nextSection = { ...req.body, sectionKey };
    if (idx >= 0) {
      page.sections[idx] = { ...page.sections[idx].toObject(), ...nextSection };
    } else {
      page.sections.push(nextSection);
    }
  }

  await page.save();
  await cacheService.invalidatePublicContent();
  await recordActivity({
    req,
    action: 'update',
    entity: 'PageContent',
    entityId: page._id,
    summary: `Updated section '${sectionKey}' on page '${key}'`,
    before,
    after: page,
  });

  return sendSuccess(res, page, `Section '${sectionKey}' updated`);
});

const resetPageToDefault = asyncHandler(async (req, res) => {
  const key = String(req.params.key || '').toLowerCase();
  const section = req.body?.section || req.query?.section || null;

  const defaults = getDefaultPages();
  const defaultPage = defaults.find((p) => p.key === key);
  if (!defaultPage) {
    throw new AppError(`No default template exists for page '${key}'`, 404);
  }

  const existing = await PageContent.findOne({ key });
  const before = existing ? existing.toObject() : null;

  let updated;
  if (!section || section === 'all' || !existing) {
    updated = await PageContent.findOneAndUpdate(
      { key },
      { $set: defaultPage },
      { upsert: true, new: true, runValidators: true }
    );
  } else {
    const allowedResetFields = ['hero', 'stats', 'aboutText', 'mission', 'vision', 'team', 'sections', 'seo'];
    if (!allowedResetFields.includes(section)) {
      throw new AppError(`Invalid reset section '${section}'`, 400);
    }

    if (section === 'seo') {
      existing.seoTitle = defaultPage.seoTitle;
      existing.metaDescription = defaultPage.metaDescription;
      existing.ogImage = defaultPage.ogImage;
    } else {
      existing[section] = defaultPage[section];
    }
    updated = await existing.save();
  }

  await cacheService.invalidatePublicContent();
  await recordActivity({
    req,
    action: 'reset',
    entity: 'PageContent',
    entityId: updated._id,
    summary: `Reset ${section ? `section '${section}' of ` : ''}page '${key}' to default`,
    before,
    after: updated,
  });

  return sendSuccess(res, updated, `Page '${key}' reset to default`);
});

const packageCrud = createCrudController(Package, {
  entityName: 'Package',
  searchFields: ['title', 'slug', 'shortDescription', 'description'],
  filterFields: ['category', 'status', 'featured', 'isActive'],
  slugSourceField: 'title',
});

const hotelCrud = createCrudController(Hotel, {
  entityName: 'Hotel',
  searchFields: ['name', 'slug', 'city', 'description'],
  filterFields: ['city', 'status', 'featured', 'isActive'],
  slugSourceField: 'name',
});

const serviceCrud = createCrudController(Service, {
  entityName: 'Service',
  searchFields: ['title', 'slug', 'shortDescription'],
  filterFields: ['status', 'featured', 'isActive'],
  slugSourceField: 'title',
});

const galleryCrud = createCrudController(GalleryItem, {
  entityName: 'GalleryItem',
  searchFields: ['title', 'caption'],
  filterFields: ['category', 'status', 'featured', 'isActive'],
});

const testimonialCrud = createCrudController(Testimonial, {
  entityName: 'Testimonial',
  searchFields: ['pilgrimName', 'location', 'packageTitle', 'quote'],
  filterFields: ['status', 'featured', 'isActive'],
});

const faqCrud = createCrudController(FAQ, {
  entityName: 'FAQ',
  searchFields: ['question', 'answer'],
  filterFields: ['category', 'status', 'isActive'],
});

module.exports = {
  getSiteSettings,
  updateSiteSettings,
  listPages,
  getPageByKey,
  upsertPageByKey,
  updatePageSection,
  resetPageToDefault,
  packageCrud,
  hotelCrud,
  serviceCrud,
  galleryCrud,
  testimonialCrud,
  faqCrud,
};
