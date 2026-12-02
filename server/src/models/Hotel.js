const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const hotelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    city: {
      type: String,
      required: true,
      enum: ['Makkah', 'Madinah', 'Karbala', 'Najaf', 'Jerusalem', 'Jeddah', 'Other'],
      index: true,
    },
    starRating: { type: Number, min: 1, max: 5, default: 5 },
    distanceFromHaram: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    amenities: { type: [String], default: [] },
    images: { type: [imageSchema], default: [] },
    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

hotelSchema.index({ city: 1, status: 1, isActive: 1, order: 1 });

module.exports = mongoose.model('Hotel', hotelSchema);
