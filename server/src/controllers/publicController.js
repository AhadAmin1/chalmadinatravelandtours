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
const { buildSafeRegex } = require('../utils/crudFactory');
const cacheService = require('../services/cacheService');
const { getDualCalendarDate } = require('../utils/hijriDate');
const {
  buildTravelAgencyJsonLd,
  buildPackageProductJsonLd,
  buildSitemapXml,
  buildRobotsTxt,
} = require('../services/seoService');

const PUBLIC_CACHE_HEADER = 'public, max-age=60, stale-while-revalidate=300';

const normalizePackageDepartures = (pkg, hidePast = false) => {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const normalizedDates = [];
  for (const dep of pkg.departureDates || []) {
    const depDate = new Date(dep.date);
    const isPast = depDate < startOfToday;
    if (hidePast && isPast) {
      continue;
    }
    normalizedDates.push({
      ...dep,
      status: isPast ? 'Closed' : dep.status,
      isPast,
    });
  }

  return {
    ...pkg,
    departureDates: normalizedDates,
  };
};

const getSettings = asyncHandler(async (_req, res) => {
  const cacheKey = 'public:settings';
  const cached = await cacheService.get(cacheKey);
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  if (cached) {
    return sendSuccess(res, cached, 'Site settings fetched');
  }

  const settings = await SiteSettings.findOne({ singletonKey: 'site_settings', status: 'published' }).lean();
  const payload = {
    settings: settings || null,
    calendar: getDualCalendarDate(new Date()),
    jsonLd: buildTravelAgencyJsonLd({ settings }),
  };

  await cacheService.set(cacheKey, payload);
  return sendSuccess(res, payload, 'Site settings fetched');
});

const getPageByKey = asyncHandler(async (req, res) => {
  const key = String(req.params.key || '').toLowerCase();
  const cacheKey = `public:page:${key}`;
  const cached = await cacheService.get(cacheKey);
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  if (cached) {
    return sendSuccess(res, cached, 'Page content fetched');
  }

  const [page, settings] = await Promise.all([
    PageContent.findOne({ key, status: 'published', isActive: true }).lean(),
    SiteSettings.findOne({ singletonKey: 'site_settings' }).lean(),
  ]);

  if (!page) {
    throw new AppError(`Page '${key}' not found`, 404);
  }

  // Filter visible flexible sections sorted by order
  const visibleSections = (page.sections || [])
    .filter((sec) => sec.isVisible !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const payload = {
    ...page,
    sections: visibleSections,
    seo: {
      title: page.seoTitle || page.title || settings?.defaultSeo?.title || '',
      metaDescription: page.metaDescription || settings?.defaultSeo?.metaDescription || '',
      ogImage: page.ogImage?.url ? page.ogImage : settings?.defaultSeo?.ogImage || null,
    },
    jsonLd: buildTravelAgencyJsonLd({ settings }),
  };

  await cacheService.set(cacheKey, payload);
  return sendSuccess(res, payload, 'Page content fetched');
});

const getPackages = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const hidePast = req.query.hidePast === 'true';
  const cacheKey = `public:packages:${JSON.stringify({
    page,
    limit,
    category: req.query.category || '',
    featured: req.query.featured || '',
    search: req.query.search || '',
    sort: req.query.sort || '',
    hidePast,
  })}`;

  const cached = await cacheService.get(cacheKey);
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  if (cached) {
    return sendSuccess(res, cached, 'Packages fetched');
  }

  const filter = { status: 'published', isActive: true };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.featured === 'false') filter.featured = false;
  if (req.query.search) {
    const regex = buildSafeRegex(req.query.search);
    filter.$or = [{ title: regex }, { shortDescription: regex }, { description: regex }];
  }

  const sortSpec = (req.query.sort || 'order -createdAt').split(',').join(' ');
  const skip = (page - 1) * limit;

  const [rawItems, total] = await Promise.all([
    Package.find(filter).sort(sortSpec).skip(skip).limit(limit).lean(),
    Package.countDocuments(filter),
  ]);

  const items = rawItems.map((pkg) => normalizePackageDepartures(pkg, hidePast));

  const payload = {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };

  await cacheService.set(cacheKey, payload);
  return sendSuccess(res, payload, 'Packages fetched');
});

const getPackageBySlug = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const hidePast = req.query.hidePast === 'true';
  const cacheKey = `public:package:${slug}:hidePast=${hidePast}`;
  const cached = await cacheService.get(cacheKey);
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  if (cached) {
    return sendSuccess(res, cached, 'Package fetched');
  }

  const [rawPkg, settings] = await Promise.all([
    Package.findOne({ slug, status: 'published', isActive: true })
      .populate('hotels.hotel', 'name slug city starRating distanceFromHaram amenities images')
      .lean(),
    SiteSettings.findOne({ singletonKey: 'site_settings' }).lean(),
  ]);

  if (!rawPkg) {
    throw new AppError('Package not found', 404);
  }

  const pkg = normalizePackageDepartures(rawPkg, hidePast);
  const payload = {
    ...pkg,
    seo: {
      title: pkg.seoTitle || pkg.title,
      metaDescription: pkg.metaDescription || pkg.shortDescription || settings?.defaultSeo?.metaDescription || '',
      ogImage: pkg.ogImage?.url ? pkg.ogImage : pkg.images?.[0] || settings?.defaultSeo?.ogImage || null,
    },
    jsonLd: [buildTravelAgencyJsonLd({ settings }), buildPackageProductJsonLd({ pkg, settings })],
  };

  await cacheService.set(cacheKey, payload);
  return sendSuccess(res, payload, 'Package fetched');
});

const createPublicListHandler = (Model, entityKey, { filterFields = [], searchFields = [] } = {}) =>
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const cacheKey = `public:${entityKey}:${JSON.stringify(req.query)}`;

    const cached = await cacheService.get(cacheKey);
    res.set('Cache-Control', PUBLIC_CACHE_HEADER);
    if (cached) {
      return sendSuccess(res, cached, `${entityKey} fetched`);
    }

    const filter = { status: 'published', isActive: true };
    for (const field of filterFields) {
      if (req.query[field] !== undefined && req.query[field] !== '') {
        filter[field] = req.query[field] === 'true' ? true : req.query[field] === 'false' ? false : req.query[field];
      }
    }
    if (req.query.search && searchFields.length > 0) {
      const regex = buildSafeRegex(req.query.search);
      filter.$or = searchFields.map((f) => ({ [f]: regex }));
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Model.find(filter).sort('order -createdAt').skip(skip).limit(limit).lean(),
      Model.countDocuments(filter),
    ]);

    const payload = {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };

    await cacheService.set(cacheKey, payload);
    return sendSuccess(res, payload, `${entityKey} fetched`);
  });

const getHotels = createPublicListHandler(Hotel, 'hotels', {
  filterFields: ['city', 'featured'],
  searchFields: ['name', 'city', 'description'],
});

const getServices = createPublicListHandler(Service, 'services', {
  filterFields: ['featured'],
  searchFields: ['title', 'shortDescription'],
});

const getGallery = createPublicListHandler(GalleryItem, 'gallery', {
  filterFields: ['category', 'featured'],
  searchFields: ['title', 'caption'],
});

const getTestimonials = createPublicListHandler(Testimonial, 'testimonials', {
  filterFields: ['featured'],
  searchFields: ['pilgrimName', 'location', 'quote'],
});

const getFaqs = createPublicListHandler(FAQ, 'faqs', {
  filterFields: ['category'],
  searchFields: ['question', 'answer'],
});

const getSitemapData = asyncHandler(async (_req, res) => {
  const cacheKey = 'public:sitemap-data';
  const cached = await cacheService.get(cacheKey);
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  if (cached) {
    return sendSuccess(res, cached, 'Sitemap data fetched');
  }

  const [pages, packages, settings] = await Promise.all([
    PageContent.find({ status: 'published', isActive: true })
      .select('key title seoTitle metaDescription ogImage updatedAt')
      .lean(),
    Package.find({ status: 'published', isActive: true })
      .select('slug title category updatedAt featured')
      .lean(),
    SiteSettings.findOne({ singletonKey: 'site_settings' }).lean(),
  ]);

  const payload = {
    pages,
    packages,
    schemaOrg: buildTravelAgencyJsonLd({ settings }),
    calendar: getDualCalendarDate(new Date()),
  };

  await cacheService.set(cacheKey, payload);
  return sendSuccess(res, payload, 'Sitemap data fetched');
});

const getPageSeo = asyncHandler(async (req, res) => {
  const key = String(req.params.key || '').toLowerCase();
  const cacheKey = `public:seo:${key}`;
  const cached = await cacheService.get(cacheKey);
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  if (cached) {
    return sendSuccess(res, cached, 'SEO metadata fetched');
  }

  const [page, settings] = await Promise.all([
    PageContent.findOne({ key, status: 'published', isActive: true })
      .select('key title seoTitle metaDescription ogImage')
      .lean(),
    SiteSettings.findOne({ singletonKey: 'site_settings' }).lean(),
  ]);

  if (!page) {
    throw new AppError(`SEO data not found for page '${key}'`, 404);
  }

  const payload = {
    key: page.key,
    seoTitle: page.seoTitle || page.title || settings?.defaultSeo?.title || '',
    metaDescription: page.metaDescription || settings?.defaultSeo?.metaDescription || '',
    ogImage: page.ogImage?.url ? page.ogImage : settings?.defaultSeo?.ogImage || null,
    jsonLd: buildTravelAgencyJsonLd({ settings }),
  };

  await cacheService.set(cacheKey, payload);
  return sendSuccess(res, payload, 'SEO metadata fetched');
});

const getSitemapXml = asyncHandler(async (_req, res) => {
  const cacheKey = 'public:sitemap-xml';
  let xml = await cacheService.get(cacheKey);
  if (!xml) {
    const [pages, packages] = await Promise.all([
      PageContent.find({ status: 'published', isActive: true }).select('key updatedAt').lean(),
      Package.find({ status: 'published', isActive: true }).select('slug featured updatedAt').lean(),
    ]);
    xml = buildSitemapXml({ pages, packages });
    await cacheService.set(cacheKey, xml);
  }
  res.set('Content-Type', 'application/xml; charset=utf-8');
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  return res.status(200).send(xml);
});

const getRobotsTxt = (_req, res) => {
  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.set('Cache-Control', PUBLIC_CACHE_HEADER);
  return res.status(200).send(buildRobotsTxt());
};

module.exports = {
  getSettings,
  getPageByKey,
  getPackages,
  getPackageBySlug,
  getHotels,
  getServices,
  getGallery,
  getTestimonials,
  getFaqs,
  getSitemapData,
  getPageSeo,
  getSitemapXml,
  getRobotsTxt,
};
