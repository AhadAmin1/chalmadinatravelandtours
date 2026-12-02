const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const galleryItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['umrah', 'hajj', 'ziyarat', 'hotels', 'events'],
      default: 'umrah',
      index: true,
    },
    caption: { type: String, trim: true, default: '' },
    image: { type: imageSchema, required: true },
    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

galleryItemSchema.index({ category: 1, status: 1, isActive: 1, order: 1 });

module.exports = mongoose.model('GalleryItem', galleryItemSchema);
