import {
  processNewFoundItem,
  processNewLostItem,
} from '../agents/orchestratorAgent.js';
import { FoundItem } from '../models/FoundItem.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
import { serializeFoundItem, serializeLostItem } from '../utils/sanitize.js';

function serializeMatch(match, requester) {
  const obj = match.toObject ? match.toObject() : { ...match };
  if (obj.lostItemId && typeof obj.lostItemId === 'object') {
    obj.lostItemId = serializeLostItem(obj.lostItemId, requester);
  }
  if (obj.foundItemId && typeof obj.foundItemId === 'object') {
    obj.foundItemId = serializeFoundItem(obj.foundItemId, requester);
  }
  return obj;
}

export async function analyzeReport(req, res, next) {
  try {
    const { reportId } = req.params;
    const lostItem = await LostItem.findById(reportId);
    if (lostItem) {
      const isOwner = lostItem.userId.toString() === req.user._id.toString();
      if (!isOwner && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized to analyze this report' });
      }
      const result = await processNewLostItem(lostItem);
      return res.json({ reportType: 'lost', ...result });
    }

    const foundItem = await FoundItem.findById(reportId);
    if (foundItem) {
      const isFinder = foundItem.finderId.toString() === req.user._id.toString();
      if (!isFinder && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized to analyze this report' });
      }
      const result = await processNewFoundItem(foundItem);
      return res.json({ reportType: 'found', ...result });
    }

    return res.status(404).json({ error: 'Report not found' });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid report ID' });
    }
    next(err);
  }
}

export async function getAllMatches(req, res, next) {
  try {
    let query = {};
    if (req.user.role !== 'admin') {
      const [myLost, myFound] = await Promise.all([
        LostItem.find({ userId: req.user._id }).select('_id'),
        FoundItem.find({ finderId: req.user._id }).select('_id'),
      ]);
      query = {
        $or: [
          { lostItemId: { $in: myLost.map((i) => i._id) } },
          { foundItemId: { $in: myFound.map((i) => i._id) } },
        ],
      };
    }

    const matches = await Match.find(query)
      .populate('lostItemId')
      .populate('foundItemId')
      .sort({ overallScore: -1, createdAt: -1 })
      .limit(50);

    return res.json({
      matches: matches.map((m) => serializeMatch(m, req.user)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyMatches(req, res, next) {
  try {
    const [myLost, myFound] = await Promise.all([
      LostItem.find({ userId: req.user._id }).select('_id'),
      FoundItem.find({ finderId: req.user._id }).select('_id'),
    ]);

    const matches = await Match.find({
      $or: [
        { lostItemId: { $in: myLost.map((i) => i._id) } },
        { foundItemId: { $in: myFound.map((i) => i._id) } },
      ],
    })
      .populate('lostItemId')
      .populate('foundItemId')
      .sort({ overallScore: -1, createdAt: -1 });

    return res.json({
      matches: matches.map((m) => serializeMatch(m, req.user)),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchById(req, res, next) {
  try {
    const match = await Match.findById(req.params.id)
      .populate('lostItemId')
      .populate('foundItemId');
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    return res.json({ match: serializeMatch(match, req.user) });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid match ID' });
    }
    next(err);
  }
}

export async function rejectMatch(req, res, next) {
  try {
    const match = await Match.findById(req.params.id)
      .populate('lostItemId')
      .populate('foundItemId');
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const isOwner =
      match.lostItemId?.userId?.toString() === req.user._id.toString();
    const isFinder =
      match.foundItemId?.finderId?.toString() === req.user._id.toString();

    if (!isOwner && !isFinder && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to reject this match' });
    }

    match.status = 'rejected';
    await match.save();

    return res.json({ match: serializeMatch(match, req.user) });
  } catch (err) {
    next(err);
  }
}
