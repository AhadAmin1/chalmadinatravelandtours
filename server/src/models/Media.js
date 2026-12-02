const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true },
    originalName: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, required: true, unique: true, trim: true },
    thumbnailUrl: { type: String, default: '', trim: true },
    thumbnailPublicId: { type: String, default: '', trim: true },
    alt: { type: String, default: '', trim: true },
    mimeType: { type: String, default: 'image/webp', trim: true },
    sizeBytes: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    storage: { type: String, enum: ['cloudinary', 'local'], required: true },
    folder: { type: String, default: 'general', trim: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

mediaSchema.index({ originalName: 'text', alt: 'text', folder: 'text' });

module.exports = mongoose.model('Media', mediaSchema);
