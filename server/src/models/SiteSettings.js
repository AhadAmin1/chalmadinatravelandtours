const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const navLinkSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    href: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    isExternal: { type: Boolean, default: false },
  },
  { _id: false }
);

const footerLinkSchema = new mongoose.Schema(
  {
    group: { type: String, default: 'Quick Links', trim: true },
    label: { type: String, required: true, trim: true },
    href: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    isExternal: { type: Boolean, default: false },
  },
  { _id: false }
);

const siteSettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: 'site_settings', unique: true },
    logo: { type: imageSchema, default: () => ({}) },
    favicon: { type: imageSchema, default: () => ({}) },
    brandName: { type: String, required: true, trim: true, default: 'Madina Travel and Tours' },
    tagline: { type: String, trim: true, default: 'Sacred Journeys Crafted with Trust & Care' },
    phone: { type: String, trim: true, default: '' },
    whatsapp: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    mapLink: { type: String, trim: true, default: '' },
    licenseNumber: { type: String, trim: true, default: '' },
    socials: {
      facebook: { type: String, trim: true, default: '' },
      instagram: { type: String, trim: true, default: '' },
      youtube: { type: String, trim: true, default: '' },
      twitter: { type: String, trim: true, default: '' },
      tiktok: { type: String, trim: true, default: '' },
      linkedin: { type: String, trim: true, default: '' },
    },
    themeColors: {
      primary: { type: String, trim: true, default: '#0F5132' },
      secondary: { type: String, trim: true, default: '#C9A227' },
      accent: { type: String, trim: true, default: '#142454' },
      background: { type: String, trim: true, default: '#FFFFFF' },
      surface: { type: String, trim: true, default: '#F8FAF9' },
      text: { type: String, trim: true, default: '#111827' },
    },
    navbarLinks: { type: [navLinkSchema], default: [] },
    footerLinks: { type: [footerLinkSchema], default: [] },
    footerText: { type: String, trim: true, default: 'Madina Travel and Tours — Built by Zyralume Studio.' },
    defaultSeo: {
      title: { type: String, trim: true, default: 'Madina Travel and Tours | Umrah, Hajj & Ziyarat' },
      metaDescription: { type: String, trim: true, default: '' },
      ogImage: { type: imageSchema, default: () => ({}) },
    },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
