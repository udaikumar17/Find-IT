import crypto from 'crypto';
import { AgentLog } from '../models/AgentLog.js';
import { Claim } from '../models/Claim.js';
import { FoundItem } from '../models/FoundItem.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { evaluateContext } from './contextAgent.js';
import { compareDescriptions } from './descriptionAgent.js';
import { calculateMatch } from './matchingAgent.js';
import { notifyMatchIdentified, notifyUser } from './notificationAgent.js';
import {
  evaluateVerificationAnswers,
  generateVerificationQuestions,
} from './verificationAgent.js';
import { analyzeItemImage, compareImages } from './visionAgent.js';

async function recordAgentLog({
  workflowId,
  stage,
  agentName,
  task,
  inputReference,
  output,
  isSimulatedAI = false,
  executionTime = 0,
  failed = false,
}) {
  return AgentLog.create({
    workflowId,
    stage,
    agentName,
    task,
    inputReference,
    output,
    status: failed ? 'failed' : isSimulatedAI ? 'simulated' : 'completed',
    isSimulatedAI,
    executionTime,
  });
}

/**
 * Evaluates a single lost/found pair across Vision, Description, Context, and Matching agents.
 */
async function evaluateCandidatePair({ workflowId, lostItem, foundItem }) {
  const visionResult = await compareImages({ lostItem, foundItem });
  await recordAgentLog({
    workflowId,
    stage: 'Step 4: Vision Comparison',
    agentName: 'VisionAgent',
    task: 'Compare lost and found item visuals',
    inputReference: { lostItemId: lostItem._id, foundItemId: foundItem._id },
    output: {
      similarityScore: visionResult.similarityScore,
      sameObjectLikelihood: visionResult.sameObjectLikelihood,
      explanation: visionResult.explanation,
    },
    isSimulatedAI: visionResult.isSimulatedAI,
    executionTime: visionResult.executionTimeMs,
  });

  const descriptionResult = await compareDescriptions({ lostItem, foundItem });
  await recordAgentLog({
    workflowId,
    stage: 'Step 5: Description Semantic Analysis',
    agentName: 'DescriptionAgent',
    task: 'Compare semantic similarity of descriptions',
    inputReference: { lostItemId: lostItem._id, foundItemId: foundItem._id },
    output: {
      similarityScore: descriptionResult.similarityScore,
      matchedConcepts: descriptionResult.matchedConcepts,
    },
    isSimulatedAI: descriptionResult.isSimulatedAI,
    executionTime: descriptionResult.executionTimeMs,
  });

  const contextResult = await evaluateContext({
    lostLocation: lostItem.lastSeenLocation,
    foundLocation: foundItem.foundLocation,
    lostAt: lostItem.lostAt,
    foundAt: foundItem.foundAt,
  });
  await recordAgentLog({
    workflowId,
    stage: 'Step 6: Context & Proximity Evaluation',
    agentName: 'ContextAgent',
    task: 'Evaluate campus location proximity and timestamp delta',
    inputReference: { lostItemId: lostItem._id, foundItemId: foundItem._id },
    output: {
      locationScore: contextResult.locationScore,
      timeScore: contextResult.timeScore,
      distanceMeters: contextResult.distanceMeters,
      timeDifferenceHours: contextResult.timeDifferenceHours,
    },
    isSimulatedAI: false,
    executionTime: contextResult.executionTimeMs,
  });

  const matchResult = calculateMatch({
    lostItem,
    foundItem,
    visionResult,
    descriptionResult,
    contextResult,
  });
  await recordAgentLog({
    workflowId,
    stage: 'Step 7: Weighted Matching & Ranking',
    agentName: 'MatchingAgent',
    task: 'Compute weighted confidence score and filter incompatible candidates',
    inputReference: { lostItemId: lostItem._id, foundItemId: foundItem._id },
    output: {
      overallScore: matchResult.overallScore,
      confidenceTier: matchResult.confidenceTier,
      isEliminated: matchResult.isEliminated,
      eliminationReason: matchResult.eliminationReason,
    },
    isSimulatedAI: matchResult.isSimulatedAI,
    executionTime: matchResult.executionTimeMs,
  });

  if (matchResult.isEliminated) {
    return null;
  }

  const savedMatch = await Match.findOneAndUpdate(
    { lostItemId: lostItem._id, foundItemId: foundItem._id },
    {
      $set: {
        imageScore: matchResult.imageScore,
        descriptionScore: matchResult.descriptionScore,
        locationScore: matchResult.locationScore,
        timeScore: matchResult.timeScore,
        overallScore: matchResult.overallScore,
        confidenceTier: matchResult.confidenceTier,
        explanation: matchResult.explanation,
        isSimulatedAI: matchResult.isSimulatedAI,
        agentResults: {
          vision: visionResult,
          description: descriptionResult,
          context: contextResult,
        },
      },
      $setOnInsert: { status: 'pending' },
    },
    { upsert: true, new: true }
  );

  if (lostItem.status === 'open') {
    lostItem.status = 'matched';
    await lostItem.save();
  }
  if (foundItem.status === 'open') {
    foundItem.status = 'matched';
    await foundItem.save();
  }

  if (matchResult.overallScore >= 50) {
    const notifications = await notifyMatchIdentified({
      match: savedMatch,
      lostItem,
      foundItem,
    });
    await recordAgentLog({
      workflowId,
      stage: 'Step 9: Automated Notification',
      agentName: 'NotificationAgent',
      task: 'Notify owner and finder about potential match',
      inputReference: { matchId: savedMatch._id },
      output: { notificationsCreated: notifications.length },
      executionTime: 5,
    });
  }

  return savedMatch;
}

/**
 * Orchestrator Agent: coordinates workflow after a new Lost Item submission.
 */
export async function processNewLostItem(lostItem) {
  const workflowStart = Date.now();
  const workflowId = `wf_lost_${lostItem._id}_${Date.now()}`;

  await recordAgentLog({
    workflowId,
    stage: 'Step 3: Orchestrator Triggered',
    agentName: 'OrchestratorAgent',
    task: 'Initiate multi-agent matching workflow for new lost item',
    inputReference: { lostItemId: lostItem._id, category: lostItem.category },
    output: { itemName: lostItem.itemName },
  });

  if (!lostItem.imageAnalysis) {
    const analysis = await analyzeItemImage({
      imageUrl: lostItem.imageUrl,
      imageHash: lostItem.imageHash,
      itemContext: {
        category: lostItem.category,
        colour: lostItem.colour,
        brand: lostItem.brand,
        description: lostItem.description,
      },
    });
    lostItem.imageAnalysis = analysis;
    await lostItem.save();

    await recordAgentLog({
      workflowId,
      stage: 'Step 4: Vision Image Feature Extraction',
      agentName: 'VisionAgent',
      task: 'Analyze lost item image',
      inputReference: { lostItemId: lostItem._id, cached: analysis.cached },
      output: {
        primaryColour: analysis.primaryColour,
        category: analysis.category,
        cached: analysis.cached,
      },
      isSimulatedAI: analysis.isSimulatedAI,
      executionTime: analysis.executionTimeMs,
    });
  }

  const candidateFoundItems = await FoundItem.find({
    status: { $in: ['open', 'matched'] },
    isFlagged: false,
    $or: [
      { category: lostItem.category },
      { category: 'Other Accessories' },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(20);

  const matches = [];
  for (const foundItem of candidateFoundItems) {
    const match = await evaluateCandidatePair({
      workflowId,
      lostItem,
      foundItem,
    });
    if (match) matches.push(match);
  }

  matches.sort((a, b) => b.overallScore - a.overallScore);

  await recordAgentLog({
    workflowId,
    stage: 'Step 8: Workflow Complete',
    agentName: 'OrchestratorAgent',
    task: 'Completed lost-item matching pipeline',
    inputReference: { lostItemId: lostItem._id, candidatesEvaluated: candidateFoundItems.length },
    output: { matchesCreatedOrUpdated: matches.length },
    executionTime: Date.now() - workflowStart,
  });

  return { workflowId, matches };
}

/**
 * Orchestrator Agent: coordinates workflow after a new Found Item submission.
 */
export async function processNewFoundItem(foundItem) {
  const workflowStart = Date.now();
  const workflowId = `wf_found_${foundItem._id}_${Date.now()}`;

  await recordAgentLog({
    workflowId,
    stage: 'Step 3: Orchestrator Triggered',
    agentName: 'OrchestratorAgent',
    task: 'Initiate multi-agent matching workflow for new found item',
    inputReference: { foundItemId: foundItem._id, category: foundItem.category },
    output: { foundLocation: foundItem.foundLocation },
  });

  if (!foundItem.imageAnalysis) {
    const analysis = await analyzeItemImage({
      imageUrl: foundItem.imageUrl,
      imageHash: foundItem.imageHash,
      itemContext: {
        category: foundItem.category,
        colour: foundItem.colour,
        brand: foundItem.brand,
        description: foundItem.description,
      },
    });
    foundItem.imageAnalysis = analysis;
    await foundItem.save();

    await recordAgentLog({
      workflowId,
      stage: 'Step 4: Vision Image Feature Extraction',
      agentName: 'VisionAgent',
      task: 'Analyze found item image',
      inputReference: { foundItemId: foundItem._id, cached: analysis.cached },
      output: {
        primaryColour: analysis.primaryColour,
        category: analysis.category,
        cached: analysis.cached,
      },
      isSimulatedAI: analysis.isSimulatedAI,
      executionTime: analysis.executionTimeMs,
    });
  }

  const candidateLostItems = await LostItem.find({
    status: { $in: ['open', 'matched'] },
    isFlagged: false,
    $or: [
      { category: foundItem.category },
      { category: 'Other Accessories' },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(20);

  const matches = [];
  for (const lostItem of candidateLostItems) {
    const match = await evaluateCandidatePair({
      workflowId,
      lostItem,
      foundItem,
    });
    if (match) matches.push(match);
  }

  matches.sort((a, b) => b.overallScore - a.overallScore);

  await recordAgentLog({
    workflowId,
    stage: 'Step 8: Workflow Complete',
    agentName: 'OrchestratorAgent',
    task: 'Completed found-item matching pipeline',
    inputReference: { foundItemId: foundItem._id, candidatesEvaluated: candidateLostItems.length },
    output: { matchesCreatedOrUpdated: matches.length },
    executionTime: Date.now() - workflowStart,
  });

  return { workflowId, matches };
}

/**
 * Step 10 & 11: Initiate ownership claim and generate private verification questions.
 */
export async function initiateClaimVerification({ match, claimant }) {
  const workflowId = `wf_claim_${match._id}_${Date.now()}`;
  const lostItem = await LostItem.findById(match.lostItemId);
  const foundItem = await FoundItem.findById(match.foundItemId);

  if (!lostItem || !foundItem) {
    throw new Error('Associated lost or found item no longer exists');
  }

  const existing = await Claim.findOne({
    matchId: match._id,
    claimantId: claimant._id,
    status: { $in: ['pending_questions', 'pending_review', 'approved_pending_handover'] },
  });
  if (existing) {
    return existing;
  }

  const generated = await generateVerificationQuestions({ lostItem, foundItem });

  await recordAgentLog({
    workflowId,
    stage: 'Step 11: Verification Question Generation',
    agentName: 'VerificationAgent',
    task: 'Generate private ownership verification questions',
    inputReference: { matchId: match._id, claimantId: claimant._id },
    output: { questionCount: generated.questions.length },
    isSimulatedAI: generated.isSimulatedAI,
    executionTime: generated.executionTimeMs,
  });

  const claim = await Claim.create({
    matchId: match._id,
    claimantId: claimant._id,
    verificationQuestions: generated.questions,
    status: 'pending_questions',
  });

  match.status = 'claimed';
  await match.save();

  lostItem.status = 'claim_pending';
  foundItem.status = 'claim_pending';
  await Promise.all([lostItem.save(), foundItem.save()]);

  await notifyUser({
    userId: claimant._id,
    title: 'Ownership verification pending',
    message: `Please answer ${generated.questions.length} private verification questions to prove ownership of your ${foundItem.category}.`,
    type: 'verification_pending',
    link: `/verify/${claim._id}`,
    relatedMatchId: match._id,
    relatedClaimId: claim._id,
  });

  return claim;
}

/**
 * Step 11 & 12: Evaluate claimant's private answers, handle rate limits & escalation.
 */
export async function processVerificationSubmission({ claim, answers }) {
  const workflowId = `wf_verify_${claim._id}_${Date.now()}`;
  const MAX_ATTEMPTS = 3;

  if (claim.attemptCount >= MAX_ATTEMPTS || claim.status === 'pending_review') {
    if (claim.status !== 'pending_review') {
      claim.status = 'pending_review';
      claim.adminNotes =
        'Automatically escalated after reaching maximum verification attempts.';
      await claim.save();
    }
    return { claim, rateLimited: true };
  }

  const match = await Match.findById(claim.matchId);
  const lostItem = await LostItem.findById(match.lostItemId);
  const foundItem = await FoundItem.findById(match.foundItemId);

  const evaluation = await evaluateVerificationAnswers({
    questions: claim.verificationQuestions,
    answers,
    lostItem,
    foundItem,
  });

  claim.verificationAnswers = answers;
  claim.verificationResults = evaluation;
  claim.attemptCount += 1;
  claim.lastAttemptAt = new Date();

  if (evaluation.verdict === 'verified') {
    claim.status = 'approved_pending_handover';
    claim.handoverCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    match.status = 'verified';
    await match.save();

    await notifyUser({
      userId: claim.claimantId,
      title: 'Claim approved for handover',
      message: `Your ownership verification succeeded (${evaluation.score}%). Handover code: ${claim.handoverCode}. Coordinate with campus desk/admin to complete recovery.`,
      type: 'claim_approved',
      link: `/verify/${claim._id}`,
      relatedMatchId: match._id,
      relatedClaimId: claim._id,
    });
  } else if (
    evaluation.verdict === 'uncertain' ||
    claim.attemptCount >= MAX_ATTEMPTS
  ) {
    claim.status = 'pending_review';
    await notifyUser({
      userId: claim.claimantId,
      title: 'Claim sent for administrator review',
      message:
        'Your verification responses require human administrator review before handover can be authorized.',
      type: 'claim_escalated',
      link: `/verify/${claim._id}`,
      relatedMatchId: match._id,
      relatedClaimId: claim._id,
    });

    const admins = await User.find({ role: 'admin' }).select('_id');
    for (const admin of admins) {
      await notifyUser({
        userId: admin._id,
        title: 'Ownership claim requires review',
        message: `Claim for ${foundItem.category} scored ${evaluation.score}% (${evaluation.verdict}) and requires admin decision.`,
        type: 'claim_escalated',
        link: '/admin',
        relatedMatchId: match._id,
        relatedClaimId: claim._id,
      });
    }
  } else {
    claim.status = 'pending_questions';
    await notifyUser({
      userId: claim.claimantId,
      title: 'Verification attempt unsuccessful',
      message: `Answers did not sufficiently match private records (${
        MAX_ATTEMPTS - claim.attemptCount
      } attempts remaining).`,
      type: 'claim_rejected',
      link: `/verify/${claim._id}`,
      relatedMatchId: match._id,
      relatedClaimId: claim._id,
    });
  }

  await claim.save();

  await recordAgentLog({
    workflowId,
    stage: 'Step 11: Ownership Verification Evaluation',
    agentName: 'VerificationAgent',
    task: 'Evaluate claimant private answers',
    inputReference: { claimId: claim._id, attemptCount: claim.attemptCount },
    output: {
      score: evaluation.score,
      verdict: evaluation.verdict,
      newStatus: claim.status,
    },
    isSimulatedAI: evaluation.isSimulatedAI,
    executionTime: evaluation.executionTimeMs,
  });

  return { claim, rateLimited: false };
}

/**
 * Step 13: Confirm item recovery and notify owner + finder.
 */
export async function completeRecoveryHandover({ claim, adminNotes = '' }) {
  const workflowId = `wf_recover_${claim._id}_${Date.now()}`;
  const match = await Match.findById(claim.matchId);
  const lostItem = await LostItem.findById(match.lostItemId);
  const foundItem = await FoundItem.findById(match.foundItemId);

  claim.status = 'recovered';
  claim.recoveredAt = new Date();
  if (adminNotes) claim.adminNotes = adminNotes;
  await claim.save();

  match.status = 'recovered';
  await match.save();

  if (lostItem) {
    lostItem.status = 'recovered';
    await lostItem.save();
  }
  if (foundItem) {
    foundItem.status = 'recovered';
    await foundItem.save();
  }

  if (lostItem?.userId) {
    await notifyUser({
      userId: lostItem.userId,
      title: 'Item marked as recovered',
      message: `Your lost "${lostItem.itemName}" has been confirmed as recovered!`,
      type: 'item_recovered',
      link: `/verify/${claim._id}`,
      relatedMatchId: match._id,
      relatedClaimId: claim._id,
    });
  }

  if (
    foundItem?.finderId &&
    foundItem.finderId.toString() !== lostItem?.userId?.toString()
  ) {
    await notifyUser({
      userId: foundItem.finderId,
      title: 'Found item returned to owner',
      message: `Thank you! The ${foundItem.category} you reported has been verified and returned to its rightful owner.`,
      type: 'item_recovered',
      link: '/my-reports',
      relatedMatchId: match._id,
      relatedClaimId: claim._id,
    });
  }

  await recordAgentLog({
    workflowId,
    stage: 'Step 13: Recovery Confirmed',
    agentName: 'OrchestratorAgent',
    task: 'Finalize item recovery and close match workflow',
    inputReference: { claimId: claim._id, matchId: match._id },
    output: { recoveredAt: claim.recoveredAt },
    executionTime: 5,
  });

  return claim;
}
