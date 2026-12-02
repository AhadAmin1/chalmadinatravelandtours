const mongoose = require('mongoose');

const inquiryNoteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    authorEmail: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const inquirySchema = new mongoose.Schema(
  {
    referenceCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['inquiry', 'booking'], default: 'inquiry', index: true },
    status: {
      type: String,
      enum: ['New', 'Contacted', 'Confirmed', 'Closed'],
      default: 'New',
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsapp: { type: String, trim: true, default: '' },
    travelersCount: { type: Number, min: 1, max: 100, default: 1 },
    preferredDepartureDate: { type: Date, default: null },
    message: { type: String, trim: true, default: '' },
    notes: { type: [inquiryNoteSchema], default: [] },
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', default: null, index: true },
    packageSnapshot: {
      title: { type: String, default: '' },
      slug: { type: String, default: '' },
      category: { type: String, default: '' },
      price: { type: Number, default: null },
      currency: { type: String, default: '' },
    },
    whatsappLink: { type: String, trim: true, default: '' },
    sourceIp: { type: String, trim: true, default: '' },
    sourcePage: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

inquirySchema.index({ status: 1, type: 1, createdAt: -1 });
inquirySchema.index({ name: 'text', email: 'text', phone: 'text', referenceCode: 'text' });

module.exports = mongoose.model('Inquiry', inquirySchema);
