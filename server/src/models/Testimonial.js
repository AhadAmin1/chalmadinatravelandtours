const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const testimonialSchema = new mongoose.Schema(
  {
    pilgrimName: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: '' },
    packageTitle: { type: String, trim: true, default: '' },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    quote: { type: String, required: true, trim: true },
    travelMonth: { type: String, trim: true, default: '' },
    avatar: { type: imageSchema, default: () => ({}) },
    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

testimonialSchema.index({ status: 1, isActive: 1, order: 1 });

module.exports = mongoose.model('Testimonial', testimonialSchema);
