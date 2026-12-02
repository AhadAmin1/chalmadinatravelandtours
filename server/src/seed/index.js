const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const {
  User,
  SiteSettings,
  PageContent,
  Hotel,
  Package,
  Service,
  GalleryItem,
  Testimonial,
  FAQ,
} = require('../models');
const {
  getDefaultSiteSettings,
  getDefaultPages,
  getDefaultHotels,
  getDefaultPackages,
  getDefaultServices,
  getDefaultGallery,
  getDefaultTestimonials,
  getDefaultFaqs,
} = require('./defaults');
const cacheService = require('../services/cacheService');

/**
 * Seeds default CMS content, 6 packages, hotels, services, gallery, testimonials, FAQs,
 * and the initial SuperAdmin user from environment variables.
 */
const seedDatabase = async ({ adminEmail, adminPassword, adminName, forceReset = false } = {}) => {
  const email = (adminEmail || env.seedAdmin.email || '').trim().toLowerCase();
  const password = adminPassword || env.seedAdmin.password || '';
  const name = (adminName || env.seedAdmin.name || 'Super Admin').trim();

  if (!email || !password) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured in .env before running the seed script.'
    );
  }

  // 1. Seed or preserve SuperAdmin
  let superadmin = await User.findOne({ email });
  if (!superadmin) {
    const passwordHash = await User.hashPassword(password);
    superadmin = await User.create({
      name,
      email,
      passwordHash,
      role: 'superadmin',
      isActive: true,
    });
  }

  // 2. SiteSettings singleton
  const existingSettings = await SiteSettings.findOne({ singletonKey: 'site_settings' });
  if (!existingSettings || forceReset) {
    await SiteSettings.findOneAndUpdate(
      { singletonKey: 'site_settings' },
      { $set: getDefaultSiteSettings() },
      { upsert: true, new: true }
    );
  }

  // 3. Pages
  const defaultPages = getDefaultPages();
  for (const page of defaultPages) {
    if (forceReset) {
      await PageContent.findOneAndUpdate({ key: page.key }, { $set: page }, { upsert: true });
    } else {
      await PageContent.findOneAndUpdate({ key: page.key }, { $setOnInsert: page }, { upsert: true });
    }
  }

  // 4. Hotels
  const defaultHotels = getDefaultHotels();
  const hotelIdsBySlug = {};
  for (const hotel of defaultHotels) {
    const doc = forceReset
      ? await Hotel.findOneAndUpdate({ slug: hotel.slug }, { $set: hotel }, { upsert: true, new: true })
      : await Hotel.findOneAndUpdate({ slug: hotel.slug }, { $setOnInsert: hotel }, { upsert: true, new: true });
    hotelIdsBySlug[doc.slug] = doc._id;
  }

  // 5. Packages (6 packages)
  const defaultPackages = getDefaultPackages(new Date(), hotelIdsBySlug);
  for (const pkg of defaultPackages) {
    if (forceReset) {
      await Package.findOneAndUpdate({ slug: pkg.slug }, { $set: pkg }, { upsert: true });
    } else {
      await Package.findOneAndUpdate({ slug: pkg.slug }, { $setOnInsert: pkg }, { upsert: true });
    }
  }

  // 6. Services
  for (const svc of getDefaultServices()) {
    if (forceReset) {
      await Service.findOneAndUpdate({ slug: svc.slug }, { $set: svc }, { upsert: true });
    } else {
      await Service.findOneAndUpdate({ slug: svc.slug }, { $setOnInsert: svc }, { upsert: true });
    }
  }

  // 7. Gallery
  if (forceReset || (await GalleryItem.countDocuments()) === 0) {
    if (forceReset) await GalleryItem.deleteMany({});
    await GalleryItem.insertMany(getDefaultGallery());
  }

  // 8. Testimonials
  if (forceReset || (await Testimonial.countDocuments()) === 0) {
    if (forceReset) await Testimonial.deleteMany({});
    await Testimonial.insertMany(getDefaultTestimonials());
  }

  // 9. FAQs
  if (forceReset || (await FAQ.countDocuments()) === 0) {
    if (forceReset) await FAQ.deleteMany({});
    await FAQ.insertMany(getDefaultFaqs());
  }

  await cacheService.invalidatePublicContent();

  return {
    superadminEmail: superadmin.email,
    pagesCount: await PageContent.countDocuments(),
    packagesCount: await Package.countDocuments(),
    hotelsCount: await Hotel.countDocuments(),
    servicesCount: await Service.countDocuments(),
    galleryCount: await GalleryItem.countDocuments(),
    testimonialsCount: await Testimonial.countDocuments(),
    faqsCount: await FAQ.countDocuments(),
  };
};

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const forceReset = process.argv.includes('--reset');
      const summary = await seedDatabase({ forceReset });
      console.log('[Seed] Completed successfully:', summary);
      await disconnectDB();
      await cacheService.close();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Failed:', err.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase };
