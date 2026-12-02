const {
  Media,
  SiteSettings,
  PageContent,
  Package,
  Hotel,
  Service,
  GalleryItem,
  Testimonial,
} = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { buildSafeRegex } = require('../utils/crudFactory');
const { processAndStoreImage, deleteStoredImage } = require('../services/storageService');
const { recordActivity } = require('../services/activityLogService');
const cacheService = require('../services/cacheService');
const { sanitizeText } = require('../utils/sanitize');

const matchesMediaRef = (img, publicId, url) => {
  if (!img) return false;
  return (publicId && img.publicId === publicId) || (url && img.url === url);
};

/**
 * Finds all CMS entities currently referencing a given Media document so deletion
 * can be blocked with clear location context unless `?force=true` is passed.
 */
const findMediaReferences = async ({ publicId, url }) => {
  const references = [];

  const [settings, pages, packages, hotels, services, gallery, testimonials] = await Promise.all([
    SiteSettings.findOne({ singletonKey: 'site_settings' }).lean(),
    PageContent.find().lean(),
    Package.find().select('title slug images ogImage').lean(),
    Hotel.find().select('name slug images').lean(),
    Service.find().select('title slug image').lean(),
    GalleryItem.find().select('title image').lean(),
    Testimonial.find().select('pilgrimName avatar').lean(),
  ]);

  if (settings) {
    if (matchesMediaRef(settings.logo, publicId, url)) {
      references.push({ entity: 'SiteSettings', id: String(settings._id), field: 'logo', label: 'Brand Logo' });
    }
    if (matchesMediaRef(settings.favicon, publicId, url)) {
      references.push({ entity: 'SiteSettings', id: String(settings._id), field: 'favicon', label: 'Favicon' });
    }
    if (matchesMediaRef(settings.defaultSeo?.ogImage, publicId, url)) {
      references.push({ entity: 'SiteSettings', id: String(settings._id), field: 'defaultSeo.ogImage', label: 'Default OG Image' });
    }
  }

  for (const page of pages) {
    if (matchesMediaRef(page.hero?.media, publicId, url)) {
      references.push({ entity: 'PageContent', id: String(page._id), field: 'hero.media', label: `Page: ${page.key}` });
    }
    if (matchesMediaRef(page.ogImage, publicId, url)) {
      references.push({ entity: 'PageContent', id: String(page._id), field: 'ogImage', label: `Page: ${page.key}` });
    }
    if ((page.team || []).some((m) => matchesMediaRef(m.image, publicId, url))) {
      references.push({ entity: 'PageContent', id: String(page._id), field: 'team.image', label: `Page: ${page.key}` });
    }
    if ((page.sections || []).some((s) => matchesMediaRef(s.media, publicId, url))) {
      references.push({ entity: 'PageContent', id: String(page._id), field: 'sections.media', label: `Page: ${page.key}` });
    }
  }

  for (const pkg of packages) {
    if ((pkg.images || []).some((img) => matchesMediaRef(img, publicId, url)) || matchesMediaRef(pkg.ogImage, publicId, url)) {
      references.push({ entity: 'Package', id: String(pkg._id), field: 'images', label: pkg.title });
    }
  }

  for (const hotel of hotels) {
    if ((hotel.images || []).some((img) => matchesMediaRef(img, publicId, url))) {
      references.push({ entity: 'Hotel', id: String(hotel._id), field: 'images', label: hotel.name });
    }
  }

  for (const svc of services) {
    if (matchesMediaRef(svc.image, publicId, url)) {
      references.push({ entity: 'Service', id: String(svc._id), field: 'image', label: svc.title });
    }
  }

  for (const item of gallery) {
    if (matchesMediaRef(item.image, publicId, url)) {
      references.push({ entity: 'GalleryItem', id: String(item._id), field: 'image', label: item.title });
    }
  }

  for (const item of testimonials) {
    if (matchesMediaRef(item.avatar, publicId, url)) {
      references.push({ entity: 'Testimonial', id: String(item._id), field: 'avatar', label: item.pilgrimName });
    }
  }

  return references;
};

const uploadMedia = asyncHandler(async (req, res) => {
  const files = req.files && req.files.length > 0 ? req.files : req.file ? [req.file] : [];
  if (files.length === 0) {
    throw new AppError('At least one image file is required under field "files" or "file".', 400);
  }

  const folder = req.body.folder || 'general';
  const defaultAlt = sanitizeText(req.body.alt || '');
  const altsArray = Array.isArray(req.body.alts) ? req.body.alts : [];

  const createdItems = [];
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const processed = await processAndStoreImage({
      buffer: file.buffer,
      originalName: file.originalname,
      folder,
    });

    const alt = sanitizeText(altsArray[i] || defaultAlt || file.originalname.replace(/\.[^.]+$/, ''));
    const mediaDoc = await Media.create({
      ...processed,
      alt,
      uploadedBy: req.user._id,
    });
    createdItems.push(mediaDoc);
  }

  await recordActivity({
    req,
    action: 'create',
    entity: 'Media',
    entityId: createdItems.map((m) => String(m._id)).join(','),
    summary: `Uploaded ${createdItems.length} optimized WebP image(s) to ${folder}`,
    after: createdItems.map((m) => ({ id: m._id, url: m.url, publicId: m.publicId })),
  });

  return sendSuccess(res, { items: createdItems }, `${createdItems.length} image(s) uploaded`, 201);
});

const listMedia = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.folder) filter.folder = req.query.folder;
  if (req.query.storage) filter.storage = req.query.storage;
  if (req.query.search) {
    const regex = buildSafeRegex(req.query.search);
    filter.$or = [{ originalName: regex }, { alt: regex }, { folder: regex }];
  }

  const [items, total] = await Promise.all([
    Media.find(filter).sort('-createdAt').skip(skip).limit(limit).lean(),
    Media.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
    'Media library fetched'
  );
});

const updateMedia = asyncHandler(async (req, res) => {
  const media = await Media.findById(req.params.id);
  if (!media) {
    throw new AppError('Media asset not found', 404);
  }

  const before = media.toObject();
  if (req.body.alt !== undefined) media.alt = sanitizeText(req.body.alt);
  if (req.body.folder !== undefined) media.folder = sanitizeText(req.body.folder) || media.folder;
  await media.save();

  await cacheService.invalidatePublicContent();
  await recordActivity({
    req,
    action: 'update',
    entity: 'Media',
    entityId: media._id,
    summary: `Updated media metadata for ${media.filename}`,
    before,
    after: media,
  });

  return sendSuccess(res, media, 'Media updated');
});

const deleteMedia = asyncHandler(async (req, res) => {
  const media = await Media.findById(req.params.id);
  if (!media) {
    throw new AppError('Media asset not found', 404);
  }

  const force = req.query.force === 'true';
  const references = await findMediaReferences({ publicId: media.publicId, url: media.url });

  if (references.length > 0 && !force) {
    return res.status(409).json({
      success: false,
      data: { inUse: true, references },
      message: `Cannot delete media because it is currently used in ${references.length} place(s). Pass ?force=true to override.`,
    });
  }

  const before = media.toObject();
  await deleteStoredImage({
    publicId: media.publicId,
    thumbnailPublicId: media.thumbnailPublicId,
    storage: media.storage,
  });
  await media.deleteOne();

  await cacheService.invalidatePublicContent();
  await recordActivity({
    req,
    action: 'delete',
    entity: 'Media',
    entityId: before._id,
    summary: `Deleted media ${before.filename}${force ? ' (forced)' : ''}`,
    before,
  });

  return sendSuccess(res, { id: String(before._id), forced: force, clearedReferences: references }, 'Media deleted');
});

module.exports = { uploadMedia, listMedia, updateMedia, deleteMedia, findMediaReferences };
