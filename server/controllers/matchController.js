import {
  processNewFoundItem,
  processNewLostItem,
} from '../agents/orchestratorAgent.js';
import { FoundItem } from '../models/FoundItem.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
import { isValidUuid } from '../models/repository.js';
import { serializeFoundItem, serializeLostItem } from '../utils/sanitize.js';

async function hydrateAndSerializeMatch(match, requester) {
  const [lostItem, foundItem] = await Promise.all([
    LostItem.findById(match.lostItemId),
    FoundItem.findById(match.foundItemId),
  ]);
  return {
    ...match,
    lostItemId: lostItem ? serializeLostItem(lostItem, requester) : match.lostItemId,
    foundItemId: foundItem ? serializeFoundItem(foundItem, requester) : match.foundItemId,
  };
}

export async function analyzeReport(req, res, next) {
  try {
    const { reportId } = req.params;
    if (!isValidUuid(reportId)) {
      return res.status(400).json({ error: 'Invalid report ID' });
    }

    const lostItem = await LostItem.findById(reportId);
    if (lostItem) {
      const isOwner = lostItem.userId === req.user.id;
      if (!isOwner && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized to analyze this report' });
      }
      const result = await processNewLostItem(lostItem);
      return res.json({ reportType: 'lost', ...result });
    }

    const foundItem = await FoundItem.findById(reportId);
    if (foundItem) {
      const isFinder = foundItem.finderId === req.user.id;
      if (!isFinder && req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Not authorized to analyze this report' });
      }
      const result = await processNewFoundItem(foundItem);
      return res.json({ reportType: 'found', ...result });
    }

    return res.status(404).json({ error: 'Report not found' });
  } catch (err) {
    next(err);
  }
}

export async function getAllMatches(req, res, next) {
  try {
    let matches;
    if (req.user.role === 'admin') {
      matches = await Match.findAll({ limit: 50 });
    } else {
      const [myLost, myFound] = await Promise.all([
        LostItem.findByUserId(req.user.id),
        FoundItem.findByFinderId(req.user.id),
      ]);
      matches = await Match.findByItemIds(
        myLost.map((i) => i.id),
        myFound.map((i) => i.id)
      );
    }

    const serialized = await Promise.all(
      matches.map((m) => hydrateAndSerializeMatch(m, req.user))
    );
    return res.json({ matches: serialized });
  } catch (err) {
    next(err);
  }
}

export async function getMyMatches(req, res, next) {
  try {
    const [myLost, myFound] = await Promise.all([
      LostItem.findByUserId(req.user.id),
      FoundItem.findByFinderId(req.user.id),
    ]);

    const matches = await Match.findByItemIds(
      myLost.map((i) => i.id),
      myFound.map((i) => i.id)
    );

    const serialized = await Promise.all(
      matches.map((m) => hydrateAndSerializeMatch(m, req.user))
    );
    return res.json({ matches: serialized });
  } catch (err) {
    next(err);
  }
}

export async function getMatchById(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid match ID' });
    }
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    return res.json({ match: await hydrateAndSerializeMatch(match, req.user) });
  } catch (err) {
    next(err);
  }
}

export async function rejectMatch(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid match ID' });
    }
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const [lostItem, foundItem] = await Promise.all([
      LostItem.findById(match.lostItemId),
      FoundItem.findById(match.foundItemId),
    ]);

    const isOwner = lostItem?.userId === req.user.id;
    const isFinder = foundItem?.finderId === req.user.id;

    if (!isOwner && !isFinder && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to reject this match' });
    }

    const updated = await Match.updateById(match.id, { status: 'rejected' });
    return res.json({ match: await hydrateAndSerializeMatch(updated, req.user) });
  } catch (err) {
    next(err);
  }
}
