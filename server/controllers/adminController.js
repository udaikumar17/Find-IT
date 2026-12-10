import crypto from 'crypto';
import { completeRecoveryHandover } from '../agents/orchestratorAgent.js';
import { notifyUser } from '../agents/notificationAgent.js';
import { AgentLog } from '../models/AgentLog.js';
import { Claim } from '../models/Claim.js';
import { FoundItem } from '../models/FoundItem.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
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
      User.countDocuments(),
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      Match.countDocuments(),
      Claim.countDocuments({ status: 'recovered' }),
      Claim.countDocuments({
        status: { $in: ['pending_questions', 'pending_review', 'approved_pending_handover'] },
      }),
      LostItem.countDocuments({ isFlagged: true }),
      FoundItem.countDocuments({ isFlagged: true }),
      AgentLog.find().sort({ createdAt: -1 }).limit(12),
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
    const [lostItems, foundItems] = await Promise.all([
      LostItem.find()
        .populate('userId', 'name email studentId department')
        .sort({ createdAt: -1 })
        .limit(100),
      FoundItem.find()
        .populate('finderId', 'name email studentId department')
        .sort({ createdAt: -1 })
        .limit(100),
    ]);
    return res.json({ lostItems, foundItems });
  } catch (err) {
    next(err);
  }
}

export async function getAllClaimsAdmin(req, res, next) {
  try {
    const claims = await Claim.find()
      .populate('claimantId', 'name email studentId department')
      .populate({
        path: 'matchId',
        populate: [{ path: 'lostItemId' }, { path: 'foundItemId' }],
      })
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ claims });
  } catch (err) {
    next(err);
  }
}

export async function getAgentLogsAdmin(req, res, next) {
  try {
    const filter = {};
    if (req.query.agentName) {
      filter.agentName = req.query.agentName;
    }
    const logs = await AgentLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ logs });
  } catch (err) {
    next(err);
  }
}

export async function decideClaimAdmin(req, res, next) {
  try {
    const { decision, adminNotes } = req.body;
    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({ error: 'Claim not found' });
    }

    if (decision === 'approve') {
      claim.status = 'approved_pending_handover';
      claim.handoverCode =
        claim.handoverCode || crypto.randomBytes(3).toString('hex').toUpperCase();
      claim.adminNotes = cleanText(adminNotes, 400);
      await claim.save();

      await Match.findByIdAndUpdate(claim.matchId, { status: 'verified' });
      await notifyUser({
        userId: claim.claimantId,
        title: 'Claim approved by administrator',
        message: `An administrator approved your claim! Handover code: ${claim.handoverCode}.`,
        type: 'claim_approved',
        link: `/verify/${claim._id}`,
        relatedClaimId: claim._id,
      });
    } else if (decision === 'reject') {
      claim.status = 'rejected';
      claim.adminNotes = cleanText(adminNotes, 400);
      await claim.save();

      await notifyUser({
        userId: claim.claimantId,
        title: 'Claim rejected after review',
        message:
          adminNotes ||
          'An administrator could not verify ownership based on your submission.',
        type: 'claim_rejected',
        link: `/verify/${claim._id}`,
        relatedClaimId: claim._id,
      });
    } else if (decision === 'recover') {
      await completeRecoveryHandover({
        claim,
        adminNotes: cleanText(adminNotes, 400),
      });
    } else {
      return res
        .status(400)
        .json({ error: 'Invalid decision. Use approve, reject, or recover.' });
    }

    return res.json({ claim });
  } catch (err) {
    next(err);
  }
}

export async function flagReportAdmin(req, res, next) {
  try {
    const { type, id } = req.params;
    const { isFlagged, flagReason } = req.body;
    const Model = type === 'lost' ? LostItem : type === 'found' ? FoundItem : null;
    if (!Model) {
      return res.status(400).json({ error: 'Invalid report type (lost or found)' });
    }

    const report = await Model.findByIdAndUpdate(
      id,
      {
        $set: {
          isFlagged: Boolean(isFlagged),
          flagReason: cleanText(flagReason, 300),
          status: isFlagged ? 'flagged' : 'open',
        },
      },
      { new: true }
    );

    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    return res.json({ report });
  } catch (err) {
    next(err);
  }
}
