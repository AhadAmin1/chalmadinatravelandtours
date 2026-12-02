const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const statItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
    suffix: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const teamMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    bio: { type: String, trim: true, default: '' },
    image: { type: imageSchema, default: () => ({}) },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const flexibleSectionSchema = new mongoose.Schema(
  {
    sectionKey: { type: String, required: true, trim: true },
    title: { type: String, trim: true, default: '' },
    subtitle: { type: String, trim: true, default: '' },
    content: { type: String, trim: true, default: '' },
    ctaLabel: { type: String, trim: true, default: '' },
    ctaHref: { type: String, trim: true, default: '' },
    media: { type: imageSchema, default: () => ({}) },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
    order: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const pageContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    hero: {
      title: { type: String, trim: true, default: '' },
      subtitle: { type: String, trim: true, default: '' },
      ctaLabel: { type: String, trim: true, default: '' },
      ctaHref: { type: String, trim: true, default: '' },
      secondaryCtaLabel: { type: String, trim: true, default: '' },
      secondaryCtaHref: { type: String, trim: true, default: '' },
      media: { type: imageSchema, default: () => ({}) },
    },
    stats: { type: [statItemSchema], default: [] },
    aboutText: { type: String, trim: true, default: '' },
    mission: { type: String, trim: true, default: '' },
    vision: { type: String, trim: true, default: '' },
    team: { type: [teamMemberSchema], default: [] },
    sections: { type: [flexibleSectionSchema], default: [] },
    seoTitle: { type: String, trim: true, default: '' },
    metaDescription: { type: String, trim: true, default: '' },
    ogImage: { type: imageSchema, default: () => ({}) },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

pageContentSchema.index({ key: 1, status: 1 });

module.exports = mongoose.model('PageContent', pageContentSchema);
