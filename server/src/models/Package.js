const mongoose = require('mongoose');
const { imageSchema } = require('./sharedSchemas');

const itineraryStepSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const departureDateSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    returnDate: { type: Date, default: null },
    seatsTotal: { type: Number, default: 40, min: 0 },
    seatsAvailable: { type: Number, default: 40, min: 0 },
    status: { type: String, enum: ['Open', 'Filling Fast', 'Closed'], default: 'Open' },
    notes: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const packageHotelSchema = new mongoose.Schema(
  {
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', default: null },
    name: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: '' },
    nights: { type: Number, default: 0, min: 0 },
    distanceFromHaram: { type: String, trim: true, default: '' },
    stars: { type: Number, min: 1, max: 5, default: 5 },
  },
  { _id: false }
);

const packageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['umrah', 'hajj', 'ziyarat', 'flights', 'visa'],
      index: true,
    },
    shortDescription: { type: String, trim: true, default: '', maxlength: 400 },
    description: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true, trim: true },
    duration: {
      days: { type: Number, default: 14, min: 1 },
      nights: { type: Number, default: 13, min: 0 },
      label: { type: String, trim: true, default: '' },
    },
    hotels: { type: [packageHotelSchema], default: [] },
    inclusions: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    itinerary: { type: [itineraryStepSchema], default: [] },
    departureDates: { type: [departureDateSchema], default: [] },
    images: { type: [imageSchema], default: [] },
    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    order: { type: Number, default: 0, index: true },
    seoTitle: { type: String, trim: true, default: '' },
    metaDescription: { type: String, trim: true, default: '' },
    ogImage: { type: imageSchema, default: () => ({}) },
  },
  { timestamps: true }
);

packageSchema.index({ category: 1, status: 1, isActive: 1, order: 1 });
packageSchema.index({ featured: 1, status: 1, isActive: 1 });
packageSchema.index({ title: 'text', shortDescription: 'text', description: 'text' });

module.exports = mongoose.model('Package', packageSchema);
