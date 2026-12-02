const crypto = require('crypto');
const { Inquiry, Package, SiteSettings } = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { buildSafeRegex } = require('../utils/crudFactory');
const { buildInquiryWhatsAppLink } = require('../services/whatsappService');
const { sendInquiryNotifications } = require('../services/emailService');
const { recordActivity } = require('../services/activityLogService');
const { escapeCsvCell } = require('../utils/sanitize');

const generateReferenceCode = () => `MTT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const submitPublicInquiry = asyncHandler(async (req, res) => {
  // Honeypot anti-spam check
  if (req.body.website || req.body._hp) {
    throw new AppError('Spam submission rejected', 400);
  }

  let packageDoc = null;
  if (req.body.packageId) {
    packageDoc = await Package.findOne({
      _id: req.body.packageId,
      status: 'published',
      isActive: true,
    })
      .select('title slug category price currency')
      .lean();
  }

  const settings = await SiteSettings.findOne({ singletonKey: 'site_settings' }).lean();
  const referenceCode = generateReferenceCode();

  const inquiryDraft = {
    referenceCode,
    type: req.body.type,
    status: 'New',
    name: req.body.name,
    email: req.body.email.toLowerCase(),
    phone: req.body.phone,
    whatsapp: req.body.whatsapp || req.body.phone,
    travelersCount: req.body.travelersCount || 1,
    preferredDepartureDate: req.body.preferredDepartureDate || null,
    message: req.body.message || '',
    packageId: packageDoc ? packageDoc._id : null,
    packageSnapshot: packageDoc
      ? {
          title: packageDoc.title,
          slug: packageDoc.slug,
          category: packageDoc.category,
          price: packageDoc.price,
          currency: packageDoc.currency,
        }
      : {},
    sourceIp: req.ip || '',
    sourcePage: req.body.sourcePage || '',
  };

  inquiryDraft.whatsappLink = buildInquiryWhatsAppLink({ inquiry: inquiryDraft, settings });
  const created = await Inquiry.create(inquiryDraft);

  // Fire email notifications without blocking HTTP response on SMTP latency
  sendInquiryNotifications({ inquiry: created.toObject(), settings }).catch((err) => {
    console.warn('[Inquiry] Email dispatch warning:', err.message);
  });

  return sendSuccess(
    res,
    {
      id: created._id,
      referenceCode: created.referenceCode,
      type: created.type,
      status: created.status,
      whatsappLink: created.whatsappLink,
    },
    'Inquiry submitted successfully',
    201
  );
});

const buildInquiryFilter = (query) => {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.packageId) filter.packageId = query.packageId;

  if (query.dateFrom || query.dateTo) {
    filter.createdAt = {};
    if (query.dateFrom) filter.createdAt.$gte = new Date(query.dateFrom);
    if (query.dateTo) {
      const end = new Date(query.dateTo);
      end.setUTCHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  if (query.search) {
    const regex = buildSafeRegex(query.search);
    filter.$or = [
      { referenceCode: regex },
      { name: regex },
      { email: regex },
      { phone: regex },
      { 'packageSnapshot.title': regex },
    ];
  }
  return filter;
};

const listInquiries = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;
  const filter = buildInquiryFilter(req.query);

  const [items, total] = await Promise.all([
    Inquiry.find(filter)
      .populate('packageId', 'title slug category price currency')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .lean(),
    Inquiry.countDocuments(filter),
  ]);

  return sendSuccess(
    res,
    {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
    'Inquiries fetched'
  );
});

const getInquiryById = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id)
    .populate('packageId', 'title slug category price currency')
    .lean();
  if (!inquiry) {
    throw new AppError('Inquiry not found', 404);
  }
  return sendSuccess(res, inquiry, 'Inquiry fetched');
});

const updateInquiryStatus = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) {
    throw new AppError('Inquiry not found', 404);
  }

  const before = { status: inquiry.status };
  inquiry.status = req.body.status;
  await inquiry.save();

  await recordActivity({
    req,
    action: 'update',
    entity: 'Inquiry',
    entityId: inquiry._id,
    summary: `Updated inquiry ${inquiry.referenceCode} status to ${inquiry.status}`,
    before,
    after: { status: inquiry.status },
  });

  return sendSuccess(res, inquiry, 'Inquiry status updated');
});

const addInquiryNote = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) {
    throw new AppError('Inquiry not found', 404);
  }

  inquiry.notes.push({
    text: req.body.text,
    authorEmail: req.user.email,
    createdAt: new Date(),
  });
  await inquiry.save();

  await recordActivity({
    req,
    action: 'update',
    entity: 'Inquiry',
    entityId: inquiry._id,
    summary: `Added internal note to inquiry ${inquiry.referenceCode}`,
    after: { noteText: req.body.text },
  });

  return sendSuccess(res, inquiry, 'Internal note added');
});

const deleteInquiry = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) {
    throw new AppError('Inquiry not found', 404);
  }

  const before = inquiry.toObject();
  await inquiry.deleteOne();

  await recordActivity({
    req,
    action: 'delete',
    entity: 'Inquiry',
    entityId: before._id,
    summary: `Deleted inquiry ${before.referenceCode}`,
    before,
  });

  return sendSuccess(res, { id: String(before._id) }, 'Inquiry deleted');
});

const exportInquiriesCsv = asyncHandler(async (req, res) => {
  const filter = buildInquiryFilter(req.query);
  const rows = await Inquiry.find(filter).sort('-createdAt').limit(5000).lean();

  const headers = [
    'ReferenceCode',
    'Type',
    'Status',
    'Name',
    'Email',
    'Phone',
    'Travelers',
    'Package',
    'PreferredDate',
    'Message',
    'WhatsAppLink',
    'CreatedAt',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.referenceCode,
        r.type,
        r.status,
        r.name,
        r.email,
        r.phone,
        r.travelersCount,
        r.packageSnapshot?.title || '',
        r.preferredDepartureDate ? new Date(r.preferredDepartureDate).toISOString().slice(0, 10) : '',
        r.message || '',
        r.whatsappLink || '',
        r.createdAt ? new Date(r.createdAt).toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  await recordActivity({
    req,
    action: 'export',
    entity: 'Inquiry',
    summary: `Exported ${rows.length} inquiries to CSV`,
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="inquiries-${Date.now()}.csv"`);
  return res.status(200).send(lines.join('\n'));
});

module.exports = {
  submitPublicInquiry,
  listInquiries,
  getInquiryById,
  updateInquiryStatus,
  addInquiryNote,
  deleteInquiry,
  exportInquiriesCsv,
};
