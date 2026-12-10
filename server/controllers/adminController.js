import crypto from 'crypto';
import { completeRecoveryHandover } from '../agents/orchestratorAgent.js';
import { notifyUser } from '../agents/notificationAgent.js';
import { AgentLog } from '../models/AgentLog.js';
import { Claim } from '../models/Claim.js';
import { FoundItem } from '../models/FoundItem.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
import { isValidUuid } from '../models/repository.js';
import { User } from '../models/User.js';
import { cleanText } from '../utils/sanitize.js';

export async function getAdminDashboard(req, res, next) {
  try {
    const [
      totalUsers,
      totalLost,
      totalFound,
      totalMatches,
      successfulRecoveries,
      pendingClaims,
      flaggedLost,
      flaggedFound,
      recentLogs,
    ] = await Promise.all([
      User.count(),
      LostItem.count(),
      FoundItem.count(),
      Match.count(),
      Claim.count({ eq: { status: 'recovered' } }),
      Claim.count({
        inMap: {
          status: ['pending_questions', 'pending_review', 'approved_pending_handover'],
        },
      }),
      LostItem.count({ is_flagged: true }),
      FoundItem.count({ is_flagged: true }),
      AgentLog.findMany({ limit: 12 }),
    ]);

    return res.json({
      stats: {
        totalUsers,
        totalReports: totalLost + totalFound,
        totalLost,
        totalFound,
        totalMatches,
        successfulRecoveries,
        pendingClaims,
        flaggedReports: flaggedLost + flaggedFound,
      },
      recentLogs,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAllReportsAdmin(req, res, next) {
  try {
    const [lostRaw, foundRaw] = await Promise.all([
      LostItem.findMany({ isFlagged: undefined, limit: 100, page: 1 }),
      FoundItem.findMany({ isFlagged: undefined, limit: 100, page: 1 }),
    ]);

    const lostItems = await Promise.all(
      lostRaw.map(async (item) => {
        const owner = await User.findById(item.userId);
        return { ...item, userId: owner || item.userId };
      })
    );

    const foundItems = await Promise.all(
      foundRaw.map(async (item) => {
        const finder = await User.findById(item.finderId);
        return { ...item, finderId: finder || item.finderId };
      })
    );

    return res.json({ lostItems, foundItems });
  } catch (err) {
    next(err);
  }
}

export async function getAllClaimsAdmin(req, res, next) {
  try {
    const rawClaims = await Claim.findAll({ limit: 100 });
    const claims = await Promise.all(
      rawClaims.map(async (claim) => {
        const [claimant, match] = await Promise.all([
          User.findById(claim.claimantId),
          Match.findById(claim.matchId),
        ]);
        let hydratedMatch = claim.matchId;
        if (match) {
          const [lostItem, foundItem] = await Promise.all([
            LostItem.findById(match.lostItemId),
            FoundItem.findById(match.foundItemId),
          ]);
          hydratedMatch = { ...match, lostItemId: lostItem, foundItemId: foundItem };
        }
        return {
          ...claim,
          claimantId: claimant || claim.claimantId,
          matchId: hydratedMatch,
        };
      })
    );
    return res.json({ claims });
  } catch (err) {
    next(err);
  }
}

export async function getAgentLogsAdmin(req, res, next) {
  try {
    const logs = await AgentLog.findMany({
      agentName: req.query.agentName || undefined,
      limit: 100,
    });
    return res.json({ logs });
  } catch (err) {
    next(err);
  }
}

export async function decideClaimAdmin(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid claim ID' });
    }
    const { decision, adminNotes } = req.body;
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    let updated = claim;
    if (decision === 'approve') {
      const handoverCode =
        claim.handoverCode || crypto.randomBytes(3).toString('hex').toUpperCase();
      updated = await Claim.updateById(claim.id, {
        status: 'approved_pending_handover',
        handoverCode,
        adminNotes: cleanText(adminNotes, 400),
      });

      await Match.updateById(claim.matchId, { status: 'verified' });
      await notifyUser({
        userId: claim.claimantId,
        title: 'Claim approved by administrator',
        message: `An administrator approved your claim! Handover code: ${handoverCode}.`,
        type: 'claim_approved',
        link: `/verify/${claim.id}`,
        relatedClaimId: claim.id,
      });
    } else if (decision === 'reject') {
      updated = await Claim.updateById(claim.id, {
        status: 'rejected',
        adminNotes: cleanText(adminNotes, 400),
      });

      await notifyUser({
        userId: claim.claimantId,
        title: 'Claim rejected after review',
        message:
          adminNotes ||
          'An administrator could not verify ownership based on your submission.',
        type: 'claim_rejected',
        link: `/verify/${claim.id}`,
        relatedClaimId: claim.id,
      });
    } else if (decision === 'recover') {
      updated = await completeRecoveryHandover({
        claim,
        adminNotes: cleanText(adminNotes, 400),
      });
    } else {
      return res
        .status(400)
        .json({ error: 'Invalid decision. Use approve, reject, or recover.' });
    }

    return res.json({ claim: updated });
  } catch (err) {
    next(err);
  }
}

export async function flagReportAdmin(req, res, next) {
  try {
    const { type, id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ error: 'Invalid report ID' });
    }
    const { isFlagged, flagReason } = req.body;
    const Model = type === 'lost' ? LostItem : type === 'found' ? FoundItem : null;
    if (!Model) {
      return res.status(400).json({ error: 'Invalid report type (lost or found)' });
    }

    const report = await Model.updateById(id, {
      isFlagged: Boolean(isFlagged),
      flagReason: cleanText(flagReason, 300),
      status: isFlagged ? 'flagged' : 'open',
    });

    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    return res.json({ report });
  } catch (err) {
    next(err);
  }
}
