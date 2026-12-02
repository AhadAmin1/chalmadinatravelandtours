const mongoose = require('mongoose');
const { AppError } = require('./apiResponse');
const asyncHandler = require('./asyncHandler');
const { sendSuccess } = require('./apiResponse');
const cacheService = require('../services/cacheService');
const { recordActivity } = require('../services/activityLogService');

const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const buildSafeRegex = (search) => {
  const escaped = String(search || '')
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i');
};

/**
 * Generic CRUD controller factory with pagination, search, sort, filter,
 * reorder, duplicate, bulk delete, and draft/publish status toggle.
 */
const createCrudController = (
  Model,
  {
    entityName,
    searchFields = ['title', 'name'],
    filterFields = ['category', 'status', 'featured', 'isActive', 'city'],
    slugSourceField = null,
    defaultSort = 'order -createdAt',
    populate = null,
  }
) => {
  const list = asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    for (const field of filterFields) {
      if (req.query[field] !== undefined && req.query[field] !== '') {
        if (req.query[field] === 'true') filter[field] = true;
        else if (req.query[field] === 'false') filter[field] = false;
        else filter[field] = req.query[field];
      }
    }

    if (req.query.search && searchFields.length > 0) {
      const regex = buildSafeRegex(req.query.search);
      filter.$or = searchFields.map((field) => ({ [field]: regex }));
    }

    const sortSpec = (req.query.sort || defaultSort).split(',').join(' ');
    let query = Model.find(filter).sort(sortSpec).skip(skip).limit(limit);
    if (populate) query = query.populate(populate);

    const [items, total] = await Promise.all([query.lean(), Model.countDocuments(filter)]);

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
      `${entityName} list fetched`
    );
  });

  const getById = asyncHandler(async (req, res) => {
    let query = Model.findById(req.params.id);
    if (populate) query = query.populate(populate);
    const doc = await query.lean();
    if (!doc) {
      throw new AppError(`${entityName} not found`, 404);
    }
    return sendSuccess(res, doc, `${entityName} fetched`);
  });

  const create = asyncHandler(async (req, res) => {
    const payload = { ...req.body };

    if (slugSourceField && !payload.slug && payload[slugSourceField]) {
      payload.slug = slugify(payload[slugSourceField]);
    }
    if (payload.slug) {
      payload.slug = slugify(payload.slug);
    }

    const created = await Model.create(payload);
    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'create',
      entity: entityName,
      entityId: created._id,
      summary: `Created ${entityName}: ${created.title || created.name || created.question || created._id}`,
      after: created,
    });

    return sendSuccess(res, created, `${entityName} created`, 201);
  });

  const update = asyncHandler(async (req, res) => {
    const existing = await Model.findById(req.params.id);
    if (!existing) {
      throw new AppError(`${entityName} not found`, 404);
    }

    const before = existing.toObject();
    const payload = { ...req.body };
    if (payload.slug) {
      payload.slug = slugify(payload.slug);
    }

    Object.assign(existing, payload);
    await existing.save();

    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'update',
      entity: entityName,
      entityId: existing._id,
      summary: `Updated ${entityName}: ${existing.title || existing.name || existing.question || existing._id}`,
      before,
      after: existing,
    });

    return sendSuccess(res, existing, `${entityName} updated`);
  });

  const remove = asyncHandler(async (req, res) => {
    const existing = await Model.findById(req.params.id);
    if (!existing) {
      throw new AppError(`${entityName} not found`, 404);
    }

    const before = existing.toObject();
    await existing.deleteOne();

    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'delete',
      entity: entityName,
      entityId: before._id,
      summary: `Deleted ${entityName}: ${before.title || before.name || before.question || before._id}`,
      before,
    });

    return sendSuccess(res, { id: String(before._id) }, `${entityName} deleted`);
  });

  const bulkDelete = asyncHandler(async (req, res) => {
    const ids = req.body.ids.map((id) => new mongoose.Types.ObjectId(id));
    const existingDocs = await Model.find({ _id: { $in: ids } }).lean();
    if (existingDocs.length === 0) {
      throw new AppError(`No matching ${entityName} records found`, 404);
    }

    const result = await Model.deleteMany({ _id: { $in: ids } });
    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'bulk_delete',
      entity: entityName,
      entityId: ids.map(String).join(','),
      summary: `Bulk deleted ${result.deletedCount} ${entityName} record(s)`,
      before: existingDocs.map((d) => ({ _id: d._id, title: d.title || d.name || d.question })),
    });

    return sendSuccess(res, { deletedCount: result.deletedCount }, `${result.deletedCount} ${entityName}(s) deleted`);
  });

  const reorder = asyncHandler(async (req, res) => {
    const { ids } = req.body;
    const ops = ids.map((id, idx) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { order: idx + 1 } },
      },
    }));

    await Model.bulkWrite(ops);
    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'reorder',
      entity: entityName,
      entityId: ids.join(','),
      summary: `Reordered ${ids.length} ${entityName} item(s)`,
      after: { ids },
    });

    return sendSuccess(res, { ids }, `${entityName} order updated`);
  });

  const duplicate = asyncHandler(async (req, res) => {
    const existing = await Model.findById(req.params.id).lean();
    if (!existing) {
      throw new AppError(`${entityName} not found`, 404);
    }

    const clone = { ...existing };
    delete clone._id;
    delete clone.createdAt;
    delete clone.updatedAt;
    delete clone.__v;

    if (clone.title) clone.title = `${clone.title} (Copy)`;
    if (clone.name) clone.name = `${clone.name} (Copy)`;
    if (clone.question) clone.question = `${clone.question} (Copy)`;
    if (clone.slug) clone.slug = `${clone.slug}-copy-${Date.now().toString(36)}`;
    if ('status' in clone) clone.status = 'draft';

    const created = await Model.create(clone);
    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'duplicate',
      entity: entityName,
      entityId: created._id,
      summary: `Duplicated ${entityName} from ${existing._id}`,
      before: { sourceId: existing._id },
      after: created,
    });

    return sendSuccess(res, created, `${entityName} duplicated as draft`, 201);
  });

  const toggleStatus = asyncHandler(async (req, res) => {
    const existing = await Model.findById(req.params.id);
    if (!existing) {
      throw new AppError(`${entityName} not found`, 404);
    }

    const before = { status: existing.status, isActive: existing.isActive };
    const nextStatus =
      req.body?.status && ['draft', 'published'].includes(req.body.status)
        ? req.body.status
        : existing.status === 'published'
          ? 'draft'
          : 'published';

    existing.status = nextStatus;
    if (typeof req.body?.isActive === 'boolean') {
      existing.isActive = req.body.isActive;
    }
    await existing.save();

    await cacheService.invalidatePublicContent();
    await recordActivity({
      req,
      action: 'status_toggle',
      entity: entityName,
      entityId: existing._id,
      summary: `Toggled ${entityName} status to ${existing.status}`,
      before,
      after: { status: existing.status, isActive: existing.isActive },
    });

    return sendSuccess(res, existing, `${entityName} status updated to ${existing.status}`);
  });

  return {
    list,
    getById,
    create,
    update,
    remove,
    bulkDelete,
    reorder,
    duplicate,
    toggleStatus,
  };
};

module.exports = { createCrudController, slugify, buildSafeRegex };
