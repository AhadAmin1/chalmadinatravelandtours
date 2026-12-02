const mongoose = require('mongoose');

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['umrah', 'hajj', 'ziyarat', 'visa', 'flights', 'general'],
      default: 'general',
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['draft', 'published'], default: 'published', index: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

faqSchema.index({ category: 1, status: 1, isActive: 1, order: 1 });

module.exports = mongoose.model('FAQ', faqSchema);
