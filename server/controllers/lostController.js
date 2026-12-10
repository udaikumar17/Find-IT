import { ITEM_CATEGORIES } from '../config/campusLocations.js';
import { processNewLostItem } from '../agents/orchestratorAgent.js';
import { processAndSaveImage } from '../middleware/upload.js';
import { LostItem } from '../models/LostItem.js';
import { isValidUuid } from '../models/repository.js';
import { User } from '../models/User.js';
import { cleanText, serializeLostItem } from '../utils/sanitize.js';

export async function createLostItem(req, res, next) {
  try {
    const itemName = cleanText(req.body.itemName, 120);
    const category = cleanText(req.body.category, 60);
    const description = cleanText(req.body.description, 1200);
    const colour = cleanText(req.body.colour, 60);
    const brand = cleanText(req.body.brand, 80);
    const lastSeenLocation = cleanText(req.body.lastSeenLocation, 150);
    const lostAt = req.body.lostAt ? new Date(req.body.lostAt) : null;
    const privateVerificationFacts = cleanText(
      req.body.privateVerificationFacts,
      1000
    );

    if (
      !itemName ||
      !category ||
      !description ||
      !colour ||
      !lastSeenLocation ||
      !lostAt ||
      Number.isNaN(lostAt.getTime())
    ) {
      return res.status(400).json({
        error:
          'itemName, category, description, colour, lastSeenLocation, and valid lostAt date/time are required',
      });
    }

    if (!ITEM_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid item category selected' });
    }

    const { imageUrl, imageHash } = await processAndSaveImage(req.file);

    const lostItem = await LostItem.create({
      userId: req.user.id,
      itemName,
      category,
      description,
      colour,
      brand,
      imageUrl,
      imageHash,
      lastSeenLocation,
      lostAt,
      privateVerificationFacts,
    });

    const workflow = await processNewLostItem(lostItem);
    const freshItem = (await LostItem.findById(lostItem.id)) || lostItem;

    return res.status(201).json({
      item: serializeLostItem(freshItem, req.user),
      workflowId: workflow.workflowId,
      matchesFound: workflow.matches.length,
      matches: workflow.matches,
    });
  } catch (err) {
    next(err);
  }
}

export async function getLostItems(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const category =
      req.query.category && ITEM_CATEGORIES.includes(req.query.category)
        ? req.query.category
        : undefined;
    const status = req.query.status || undefined;
    const search = req.query.search ? cleanText(req.query.search, 80) : undefined;

    const [items, total] = await Promise.all([
      LostItem.findMany({ category, status, search, isFlagged: false, limit, page }),
      LostItem.count({ is_flagged: false }),
    ]);

    return res.json({
      items: items.map((doc) => serializeLostItem(doc, req.user)),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyLostItems(req, res, next) {
  try {
    const items = await LostItem.findByUserId(req.user.id);
    return res.json({
      items: items.map((doc) => serializeLostItem(doc, req.user)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getLostItemById(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lost item ID' });
    }
    const item = await LostItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Lost item report not found' });
    }
    const owner = await User.findById(item.userId);
    const enriched = {
      ...item,
      userId: owner
        ? { _id: owner.id, id: owner.id, name: owner.name, department: owner.department, year: owner.year }
        : item.userId,
    };
    return res.json({ item: serializeLostItem(enriched, req.user) });
  } catch (err) {
    next(err);
  }
}

export async function updateLostItem(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lost item ID' });
    }
    const item = await LostItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Lost item report not found' });
    }

    const isOwner = item.userId === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to update this report' });
    }

    const updates = {};
    const updatable = [
      'itemName',
      'description',
      'colour',
      'brand',
      'lastSeenLocation',
      'privateVerificationFacts',
    ];
    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        updates[field] = cleanText(req.body[field], 1200);
      }
    }
    if (req.body.status && ['open', 'recovered', 'closed'].includes(req.body.status)) {
      updates.status = req.body.status;
    }

    const updated = await LostItem.updateById(item.id, updates);
    return res.json({ item: serializeLostItem(updated, req.user) });
  } catch (err) {
    next(err);
  }
}

export async function deleteLostItem(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid lost item ID' });
    }
    const item = await LostItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Lost item report not found' });
    }

    const isOwner = item.userId === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this report' });
    }

    await LostItem.deleteById(item.id);
    return res.json({ message: 'Lost item report deleted' });
  } catch (err) {
    next(err);
  }
}
