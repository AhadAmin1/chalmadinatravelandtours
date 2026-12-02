const {
  Inquiry,
  Package,
  Media,
  Hotel,
  Service,
  FAQ,
  ActivityLog,
} = require('../models');
const { sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { buildSafeRegex } = require('../utils/crudFactory');
const { getDualCalendarDate } = require('../utils/hijriDate');
const { recordActivity } = require('../services/activityLogService');
const { escapeCsvCell } = require('../utils/sanitize');

const getDashboardStats = asyncHandler(async (_req, res) => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

  const [
    inquiryStatusCounts,
    packagesTotal,
    packagesPublished,
    packageCategoryCounts,
    mediaCount,
    hotelsCount,
    servicesCount,
    faqsCount,
    dailySeries,
    recentInquiries,
    recentActivity,
  ] = await Promise.all([
    Inquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Package.countDocuments(),
    Package.countDocuments({ status: 'published', isActive: true }),
    Package.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Media.countDocuments(),
    Hotel.countDocuments(),
    Service.countDocuments(),
    FAQ.countDocuments(),
    Inquiry.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          inquiries: { $sum: { $cond: [{ $eq: ['$type', 'inquiry'] }, 1, 0] } },
          bookings: { $sum: { $cond: [{ $eq: ['$type', 'booking'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Inquiry.find().sort('-createdAt').limit(8).select('referenceCode type status name phone packageSnapshot.title createdAt').lean(),
    ActivityLog.find().sort('-createdAt').limit(12).select('userEmail userRole action entity summary createdAt').lean(),
  ]);

  const byStatus = { New: 0, Contacted: 0, Confirmed: 0, Closed: 0 };
  let totalInquiries = 0;
  for (const row of inquiryStatusCounts) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
    totalInquiries += row.count;
  }

  // Fill every day in the last 30 days for clean frontend charts
  const seriesMap = new Map(dailySeries.map((d) => [d._id, d]));
  const last30DaysChart = [];
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(thirtyDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const row = seriesMap.get(key);
    last30DaysChart.push({
      date: key,
      inquiries: row ? row.inquiries : 0,
      bookings: row ? row.bookings : 0,
      total: row ? row.total : 0,
    });
  }

  return sendSuccess(
    res,
    {
      counts: {
        inquiries: { total: totalInquiries, byStatus },
        packages: {
          total: packagesTotal,
          published: packagesPublished,
          byCategory: Object.fromEntries(packageCategoryCounts.map((c) => [c._id, c.count])),
        },
        media: mediaCount,
        hotels: hotelsCount,
        services: servicesCount,
        faqs: faqsCount,
      },
      last30DaysChart,
      recentInquiries,
      recentActivity,
      calendar: getDualCalendarDate(now),
    },
    'Dashboard overview fetched'
  );
});

const buildActivityFilter = (query) => {
  const filter = {};
  if (query.action) filter.action = query.action;
  if (query.entity) filter.entity = query.entity;
  if (query.userId) filter.user = query.userId;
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
    filter.$or = [{ userEmail: regex }, { entity: regex }, { summary: regex }];
  }
  return filter;
};

const listActivityLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const skip = (page - 1) * limit;
  const filter = buildActivityFilter(req.query);

  const [items, total] = await Promise.all([
    ActivityLog.find(filter).sort('-createdAt').skip(skip).limit(limit).lean(),
    ActivityLog.countDocuments(filter),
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
    'Activity logs fetched'
  );
});

const exportActivityLogs = asyncHandler(async (req, res) => {
  const filter = buildActivityFilter(req.query);
  const format = String(req.query.format || 'csv').toLowerCase();
  const rows = await ActivityLog.find(filter).sort('-createdAt').limit(5000).lean();

  await recordActivity({
    req,
    action: 'export',
    entity: 'ActivityLog',
    summary: `Exported ${rows.length} activity log entries (${format})`,
  });

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="activity-logs-${Date.now()}.json"`);
    return res.status(200).send(JSON.stringify(rows, null, 2));
  }

  const headers = ['Timestamp', 'UserEmail', 'Role', 'Action', 'Entity', 'EntityId', 'Summary', 'IP'];
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.createdAt ? new Date(r.createdAt).toISOString() : '',
        r.userEmail,
        r.userRole,
        r.action,
        r.entity,
        r.entityId,
        r.summary,
        r.ip,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="activity-logs-${Date.now()}.csv"`);
  return res.status(200).send(lines.join('\n'));
});

module.exports = { getDashboardStats, listActivityLogs, exportActivityLogs };
