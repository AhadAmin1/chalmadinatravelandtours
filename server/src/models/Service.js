const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const serviceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    icon: { type: String, trim: true, default: '' },
    shortDescription: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    features: { type: [String], default: [] },
    image: { type: imageSchema, default: () => ({}) },
    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

serviceSchema.index({ status: 1, isActive: 1, order: 1 });

module.exports = mongoose.model('Service', serviceSchema);
