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

async function evaluateCandidatePair({ workflowId, lostItem, foundItem }) {
  const visionResult = await compareImages({ lostItem, foundItem });
  await recordAgentLog({
    workflowId,
    stage: 'Step 4: Vision Comparison',
    agentName: 'VisionAgent',
    task: 'Compare lost and found item visuals',
    inputReference: { lostItemId: lostItem.id, foundItemId: foundItem.id },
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
    inputReference: { lostItemId: lostItem.id, foundItemId: foundItem.id },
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
    inputReference: { lostItemId: lostItem.id, foundItemId: foundItem.id },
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
    inputReference: { lostItemId: lostItem.id, foundItemId: foundItem.id },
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

  const savedMatch = await Match.upsertPair({
    lostItemId: lostItem.id,
    foundItemId: foundItem.id,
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
  });

  if (lostItem.status === 'open') {
    await LostItem.updateById(lostItem.id, { status: 'matched' });
  }
  if (foundItem.status === 'open') {
    await FoundItem.updateById(foundItem.id, { status: 'matched' });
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
      inputReference: { matchId: savedMatch.id },
      output: { notificationsCreated: notifications.length },
      executionTime: 5,
    });
  }

  return savedMatch;
}

export async function processNewLostItem(lostItem) {
  const workflowStart = Date.now();
  const workflowId = `wf_lost_${lostItem.id}_${Date.now()}`;

  await recordAgentLog({
    workflowId,
    stage: 'Step 3: Orchestrator Triggered',
    agentName: 'OrchestratorAgent',
    task: 'Initiate multi-agent matching workflow for new lost item',
    inputReference: { lostItemId: lostItem.id, category: lostItem.category },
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
    lostItem = await LostItem.updateById(lostItem.id, { imageAnalysis: analysis });

    await recordAgentLog({
      workflowId,
      stage: 'Step 4: Vision Image Feature Extraction',
      agentName: 'VisionAgent',
      task: 'Analyze lost item image',
      inputReference: { lostItemId: lostItem.id, cached: analysis.cached },
      output: {
        primaryColour: analysis.primaryColour,
        category: analysis.category,
        cached: analysis.cached,
      },
      isSimulatedAI: analysis.isSimulatedAI,
      executionTime: analysis.executionTimeMs,
    });
  }

  const candidateFoundItems = await FoundItem.findCandidatesForCategory(
    lostItem.category
  );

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
    inputReference: {
      lostItemId: lostItem.id,
      candidatesEvaluated: candidateFoundItems.length,
    },
    output: { matchesCreatedOrUpdated: matches.length },
    executionTime: Date.now() - workflowStart,
  });

  return { workflowId, matches };
}

export async function processNewFoundItem(foundItem) {
  const workflowStart = Date.now();
  const workflowId = `wf_found_${foundItem.id}_${Date.now()}`;

  await recordAgentLog({
    workflowId,
    stage: 'Step 3: Orchestrator Triggered',
    agentName: 'OrchestratorAgent',
    task: 'Initiate multi-agent matching workflow for new found item',
    inputReference: { foundItemId: foundItem.id, category: foundItem.category },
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
    foundItem = await FoundItem.updateById(foundItem.id, {
      imageAnalysis: analysis,
    });

    await recordAgentLog({
      workflowId,
      stage: 'Step 4: Vision Image Feature Extraction',
      agentName: 'VisionAgent',
      task: 'Analyze found item image',
      inputReference: { foundItemId: foundItem.id, cached: analysis.cached },
      output: {
        primaryColour: analysis.primaryColour,
        category: analysis.category,
        cached: analysis.cached,
      },
      isSimulatedAI: analysis.isSimulatedAI,
      executionTime: analysis.executionTimeMs,
    });
  }

  const candidateLostItems = await LostItem.findCandidatesForCategory(
    foundItem.category
  );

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
    inputReference: {
      foundItemId: foundItem.id,
      candidatesEvaluated: candidateLostItems.length,
    },
    output: { matchesCreatedOrUpdated: matches.length },
    executionTime: Date.now() - workflowStart,
  });

  return { workflowId, matches };
}

export async function initiateClaimVerification({ match, claimant }) {
  const workflowId = `wf_claim_${match.id}_${Date.now()}`;
  const lostItem = await LostItem.findById(
    match.lostItemId?.id || match.lostItemId
  );
  const foundItem = await FoundItem.findById(
    match.foundItemId?.id || match.foundItemId
  );

  if (!lostItem || !foundItem) {
    throw new Error('Associated lost or found item no longer exists');
  }

  const existing = await Claim.findActiveForMatchAndClaimant(
    match.id,
    claimant.id
  );
  if (existing) {
    return existing;
  }

  const generated = await generateVerificationQuestions({ lostItem, foundItem });

  await recordAgentLog({
    workflowId,
    stage: 'Step 11: Verification Question Generation',
    agentName: 'VerificationAgent',
    task: 'Generate private ownership verification questions',
    inputReference: { matchId: match.id, claimantId: claimant.id },
    output: { questionCount: generated.questions.length },
    isSimulatedAI: generated.isSimulatedAI,
    executionTime: generated.executionTimeMs,
  });

  const claim = await Claim.create({
    matchId: match.id,
    claimantId: claimant.id,
    verificationQuestions: generated.questions,
    status: 'pending_questions',
  });

  await Promise.all([
    Match.updateById(match.id, { status: 'claimed' }),
    LostItem.updateById(lostItem.id, { status: 'claim_pending' }),
    FoundItem.updateById(foundItem.id, { status: 'claim_pending' }),
  ]);

  await notifyUser({
    userId: claimant.id,
    title: 'Ownership verification pending',
    message: `Please answer ${generated.questions.length} private verification questions to prove ownership of your ${foundItem.category}.`,
    type: 'verification_pending',
    link: `/verify/${claim.id}`,
    relatedMatchId: match.id,
    relatedClaimId: claim.id,
  });

  return claim;
}

export async function processVerificationSubmission({ claim, answers }) {
  const workflowId = `wf_verify_${claim.id}_${Date.now()}`;
  const MAX_ATTEMPTS = 3;

  if (claim.attemptCount >= MAX_ATTEMPTS || claim.status === 'pending_review') {
    let latest = claim;
    if (claim.status !== 'pending_review') {
      latest = await Claim.updateById(claim.id, {
        status: 'pending_review',
        adminNotes:
          'Automatically escalated after reaching maximum verification attempts.',
      });
    }
    return { claim: latest, rateLimited: true };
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

  const nextAttempts = (claim.attemptCount || 0) + 1;
  const patch = {
    verificationAnswers: answers,
    verificationResults: evaluation,
    attemptCount: nextAttempts,
    lastAttemptAt: new Date(),
  };

  if (evaluation.verdict === 'verified') {
    patch.status = 'approved_pending_handover';
    patch.handoverCode = crypto.randomBytes(3).toString('hex').toUpperCase();
    await Match.updateById(match.id, { status: 'verified' });

    await notifyUser({
      userId: claim.claimantId,
      title: 'Claim approved for handover',
      message: `Your ownership verification succeeded (${evaluation.score}%). Handover code: ${patch.handoverCode}. Coordinate with campus desk/admin to complete recovery.`,
      type: 'claim_approved',
      link: `/verify/${claim.id}`,
      relatedMatchId: match.id,
      relatedClaimId: claim.id,
    });
  } else if (
    evaluation.verdict === 'uncertain' ||
    nextAttempts >= MAX_ATTEMPTS
  ) {
    patch.status = 'pending_review';
    await notifyUser({
      userId: claim.claimantId,
      title: 'Claim sent for administrator review',
      message:
        'Your verification responses require human administrator review before handover can be authorized.',
      type: 'claim_escalated',
      link: `/verify/${claim.id}`,
      relatedMatchId: match.id,
      relatedClaimId: claim.id,
    });

    const admins = await User.findAdmins();
    for (const admin of admins) {
      await notifyUser({
        userId: admin.id,
        title: 'Ownership claim requires review',
        message: `Claim for ${foundItem.category} scored ${evaluation.score}% (${evaluation.verdict}) and requires admin decision.`,
        type: 'claim_escalated',
        link: '/admin',
        relatedMatchId: match.id,
        relatedClaimId: claim.id,
      });
    }
  } else {
    patch.status = 'pending_questions';
    await notifyUser({
      userId: claim.claimantId,
      title: 'Verification attempt unsuccessful',
      message: `Answers did not sufficiently match private records (${
        MAX_ATTEMPTS - nextAttempts
      } attempts remaining).`,
      type: 'claim_rejected',
      link: `/verify/${claim.id}`,
      relatedMatchId: match.id,
      relatedClaimId: claim.id,
    });
  }

  const updatedClaim = await Claim.updateById(claim.id, patch);

  await recordAgentLog({
    workflowId,
    stage: 'Step 11: Ownership Verification Evaluation',
    agentName: 'VerificationAgent',
    task: 'Evaluate claimant private answers',
    inputReference: { claimId: claim.id, attemptCount: updatedClaim.attemptCount },
    output: {
      score: evaluation.score,
      verdict: evaluation.verdict,
      newStatus: updatedClaim.status,
    },
    isSimulatedAI: evaluation.isSimulatedAI,
    executionTime: evaluation.executionTimeMs,
  });

  return { claim: updatedClaim, rateLimited: false };
}

export async function completeRecoveryHandover({ claim, adminNotes = '' }) {
  const workflowId = `wf_recover_${claim.id}_${Date.now()}`;
  const match = await Match.findById(claim.matchId);
  const lostItem = match ? await LostItem.findById(match.lostItemId) : null;
  const foundItem = match ? await FoundItem.findById(match.foundItemId) : null;

  const updatedClaim = await Claim.updateById(claim.id, {
    status: 'recovered',
    recoveredAt: new Date(),
    ...(adminNotes ? { adminNotes } : {}),
  });

  if (match) {
    await Match.updateById(match.id, { status: 'recovered' });
  }
  if (lostItem) {
    await LostItem.updateById(lostItem.id, { status: 'recovered' });
  }
  if (foundItem) {
    await FoundItem.updateById(foundItem.id, { status: 'recovered' });
  }

  if (lostItem?.userId) {
    await notifyUser({
      userId: lostItem.userId,
      title: 'Item marked as recovered',
      message: `Your lost "${lostItem.itemName}" has been confirmed as recovered!`,
      type: 'item_recovered',
      link: `/verify/${updatedClaim.id}`,
      relatedMatchId: match?.id || null,
      relatedClaimId: updatedClaim.id,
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
      relatedMatchId: match?.id || null,
      relatedClaimId: updatedClaim.id,
    });
  }

  await recordAgentLog({
    workflowId,
    stage: 'Step 13: Recovery Confirmed',
    agentName: 'OrchestratorAgent',
    task: 'Finalize item recovery and close match workflow',
    inputReference: { claimId: updatedClaim.id, matchId: match?.id },
    output: { recoveredAt: updatedClaim.recoveredAt },
    executionTime: 5,
  });

  return updatedClaim;
}
