import {
  completeRecoveryHandover,
  initiateClaimVerification,
  processVerificationSubmission,
} from '../agents/orchestratorAgent.js';
import { Claim } from '../models/Claim.js';
import { FoundItem } from '../models/FoundItem.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
import { isValidUuid } from '../models/repository.js';
import { cleanText, serializeClaim, serializeFoundItem, serializeLostItem } from '../utils/sanitize.js';

async function hydrateClaim(claim, requester) {
  const match = await Match.findById(claim.matchId);
  let hydratedMatch = claim.matchId;
  if (match) {
    const [lost, found] = await Promise.all([
      LostItem.findById(match.lostItemId),
      FoundItem.findById(match.foundItemId),
    ]);
    hydratedMatch = {
      ...match,
      lostItemId: lost ? serializeLostItem(lost, requester) : match.lostItemId,
      foundItemId: found ? serializeFoundItem(found, requester) : match.foundItemId,
    };
  }
  return serializeClaim({ ...claim, matchId: hydratedMatch }, requester);
}

export async function createClaim(req, res, next) {
  try {
    const { matchId } = req.body;
    if (!matchId || !isValidUuid(matchId)) {
      return res.status(400).json({ error: 'Valid matchId is required' });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match record not found' });
    }

    if (match.status === 'rejected') {
      return res.status(400).json({ error: 'Cannot claim a rejected match' });
    }

    const lostItem = await LostItem.findById(match.lostItemId);
    const isOwner = lostItem?.userId === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Only the student who reported the lost item can initiate a claim on this match',
      });
    }

    const claim = await initiateClaimVerification({
      match,
      claimant: req.user,
    });

    return res.status(201).json({
      claim: serializeClaim(claim, req.user),
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyClaim(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid claim ID' });
    }
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    const isClaimant = claim.claimantId === req.user.id;
    if (!isClaimant && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to verify this claim' });
    }

    if (
      claim.status === 'approved_pending_handover' ||
      claim.status === 'recovered'
    ) {
      return res.status(400).json({
        error: `Claim is already in status: ${claim.status}`,
      });
    }

    const rawAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
    if (rawAnswers.length === 0) {
      return res
        .status(400)
        .json({ error: 'Please answer all verification questions' });
    }

    const answers = rawAnswers.map((a) => ({
      questionId: cleanText(a.questionId, 40),
      answer: cleanText(a.answer, 500),
    }));

    const { claim: updatedClaim, rateLimited } =
      await processVerificationSubmission({
        claim,
        answers,
      });

    if (rateLimited) {
      return res.status(429).json({
        error:
          'Maximum automated verification attempts reached. Claim escalated to administrator review.',
        claim: serializeClaim(updatedClaim, req.user),
      });
    }

    return res.json({
      claim: serializeClaim(updatedClaim, req.user),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyClaims(req, res, next) {
  try {
    const claims = await Claim.findByClaimantId(req.user.id);
    const hydrated = await Promise.all(
      claims.map((c) => hydrateClaim(c, req.user))
    );
    return res.json({ claims: hydrated });
  } catch (err) {
    next(err);
  }
}

export async function getClaimById(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid claim ID' });
    }
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    const isClaimant = claim.claimantId === req.user.id;
    if (!isClaimant && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to view this claim' });
    }

    return res.json({ claim: await hydrateClaim(claim, req.user) });
  } catch (err) {
    next(err);
  }
}

export async function confirmHandover(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid claim ID' });
    }
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    const isClaimant = claim.claimantId === req.user.id;
    if (!isClaimant && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to confirm handover' });
    }

    if (claim.status !== 'approved_pending_handover' && req.user.role !== 'admin') {
      return res.status(400).json({
        error: 'Claim must be approved before recovery confirmation',
      });
    }

    const updated = await completeRecoveryHandover({
      claim,
      adminNotes: cleanText(req.body.adminNotes, 300),
    });

    return res.json({ claim: serializeClaim(updated, req.user) });
  } catch (err) {
    next(err);
  }
}
