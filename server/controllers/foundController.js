import { ITEM_CATEGORIES } from '../config/campusLocations.js';
import { processNewFoundItem } from '../agents/orchestratorAgent.js';
import { processAndSaveImage } from '../middleware/upload.js';
import { FoundItem } from '../models/FoundItem.js';
import { isValidUuid } from '../models/repository.js';
import { User } from '../models/User.js';
import { cleanText, serializeFoundItem } from '../utils/sanitize.js';

export async function createFoundItem(req, res, next) {
  try {
    const category = cleanText(req.body.category, 60);
    const description = cleanText(req.body.description, 1200);
    const colour = cleanText(req.body.colour, 60);
    const brand = cleanText(req.body.brand, 80);
    const foundLocation = cleanText(req.body.foundLocation, 150);
    const foundAt = req.body.foundAt ? new Date(req.body.foundAt) : null;
    const privateCharacteristics = cleanText(
      req.body.privateCharacteristics,
      1000
    );

    if (
      !category ||
      !description ||
      !colour ||
      !foundLocation ||
      !foundAt ||
      Number.isNaN(foundAt.getTime())
    ) {
      return res.status(400).json({
        error:
          'category, description, colour, foundLocation, and valid foundAt date/time are required',
      });
    }

    if (!ITEM_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid item category selected' });
    }

    const { imageUrl, imageHash } = await processAndSaveImage(req.file);

    const foundItem = await FoundItem.create({
      finderId: req.user.id,
      category,
      description,
      colour,
      brand,
      imageUrl,
      imageHash,
      foundLocation,
      foundAt,
      privateCharacteristics,
    });

    const workflow = await processNewFoundItem(foundItem);
    const freshItem = (await FoundItem.findById(foundItem.id)) || foundItem;

    return res.status(201).json({
      item: serializeFoundItem(freshItem, req.user),
      workflowId: workflow.workflowId,
      matchesFound: workflow.matches.length,
      matches: workflow.matches,
    });
  } catch (err) {
    next(err);
  }
}

export async function getFoundItems(req, res, next) {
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
      FoundItem.findMany({ category, status, search, isFlagged: false, limit, page }),
      FoundItem.count({ is_flagged: false }),
    ]);

    return res.json({
      items: items.map((doc) => serializeFoundItem(doc, req.user)),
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

export async function getMyFoundItems(req, res, next) {
  try {
    const items = await FoundItem.findByFinderId(req.user.id);
    return res.json({
      items: items.map((doc) => serializeFoundItem(doc, req.user)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getFoundItemById(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid found item ID' });
    }
    const item = await FoundItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Found item report not found' });
    }
    const finder = await User.findById(item.finderId);
    const enriched = {
      ...item,
      finderId: finder
        ? { _id: finder.id, id: finder.id, name: finder.name, department: finder.department }
        : item.finderId,
    };
    return res.json({ item: serializeFoundItem(enriched, req.user) });
  } catch (err) {
    next(err);
  }
}
