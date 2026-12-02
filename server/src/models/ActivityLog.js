const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    userEmail: { type: String, trim: true, default: 'system' },
    userRole: { type: String, trim: true, default: 'system' },
    action: {
      type: String,
      required: true,
      enum: [
        'create',
        'update',
        'delete',
        'bulk_delete',
        'duplicate',
        'reorder',
        'status_toggle',
        'reset',
        'auth',
        'export',
      ],
      index: true,
    },
    entity: { type: String, required: true, trim: true, index: true },
    entityId: { type: String, trim: true, default: '', index: true },
    summary: { type: String, trim: true, default: '' },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
    ip: { type: String, trim: true, default: '' },
    userAgent: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1, entity: 1, action: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
