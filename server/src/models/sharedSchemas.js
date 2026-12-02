const mongoose = require('mongoose');

/**
 * Standard media reference embedded across all CMS models.
 * Every image field stores `{ url, publicId, alt }`.
 */
const imageSchema = new mongoose.Schema(
  {
    url: { type: String, default: '', trim: true },
    publicId: { type: String, default: '', trim: true },
    alt: { type: String, default: '', trim: true },
  },
  { _id: false }
);

module.exports = { imageSchema };
