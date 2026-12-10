import { ITEM_CATEGORIES } from '../config/campusLocations.js';
import { processNewFoundItem } from '../agents/orchestratorAgent.js';
import { processAndSaveImage } from '../middleware/upload.js';
import { FoundItem } from '../models/FoundItem.js';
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
      finderId: req.user._id,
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

    return res.status(201).json({
      item: serializeFoundItem(foundItem, req.user),
      workflowId: workflow.workflowId,
      matchesFound: workflow.matches.length,
      matches: workflow.matches,
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
}

export async function getFoundItems(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const filter = { isFlagged: false };

    if (req.query.category && ITEM_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const q = cleanText(req.query.search, 80);
      filter.$or = [
        { description: { $regex: q, $options: 'i' } },
        { foundLocation: { $regex: q, $options: 'i' } },
        { colour: { $regex: q, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      FoundItem.find(filter)
        .populate('finderId', 'name department')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      FoundItem.countDocuments(filter),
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
    const items = await FoundItem.find({ finderId: req.user._id }).sort({
      createdAt: -1,
    });
    return res.json({
      items: items.map((doc) => serializeFoundItem(doc, req.user)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getFoundItemById(req, res, next) {
  try {
    const item = await FoundItem.findById(req.params.id).populate(
      'finderId',
      'name department'
    );
    if (!item) {
      return res.status(404).json({ error: 'Found item report not found' });
    }
    return res.json({ item: serializeFoundItem(item, req.user) });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid found item ID' });
    }
    next(err);
  }
}
