import { config } from '../config/env.js';

export const SCORING_WEIGHTS = {
  image: 0.4,
  description: 0.3,
  location: 0.15,
  time: 0.15,
};

/**
 * Matching Agent: combines Vision (40%), Description (30%), Location (15%),
 * and Time (15%) scores, eliminates clearly incompatible pairs, and classifies
 * match confidence into Strong (80-100), Possible (60-79), or Low (<60).
 */
export function calculateMatch({
  lostItem,
  foundItem,
  visionResult,
  descriptionResult,
  contextResult,
}) {
  const start = Date.now();

  const imageScore = Math.round(visionResult.similarityScore ?? 0);
  const descriptionScore = Math.round(descriptionResult.similarityScore ?? 0);
  const locationScore = Math.round(contextResult.locationScore ?? 0);
  const timeScore = Math.round(contextResult.timeScore ?? 0);

  const overallScore = Math.round(
    imageScore * SCORING_WEIGHTS.image +
      descriptionScore * SCORING_WEIGHTS.description +
      locationScore * SCORING_WEIGHTS.location +
      timeScore * SCORING_WEIGHTS.time
  );

  // Eliminate clearly incompatible candidates (strict category mismatch unless "Other Accessories", or very low total)
  const categoriesCompatible =
    lostItem.category === foundItem.category ||
    lostItem.category === 'Other Accessories' ||
    foundItem.category === 'Other Accessories';

  const incompatibleTime =
    typeof contextResult.timeDifferenceHours === 'number' &&
    contextResult.timeDifferenceHours < -24;

  const isEliminated =
    !categoriesCompatible || incompatibleTime || overallScore < 35;

  let confidenceTier = 'low';
  if (overallScore >= config.matchThresholds.strong) {
    confidenceTier = 'strong';
  } else if (overallScore >= config.matchThresholds.possible) {
    confidenceTier = 'possible';
  }

  const isSimulatedAI = Boolean(
    visionResult.isSimulatedAI || descriptionResult.isSimulatedAI
  );

  const explanation = [
    `Overall confidence ${overallScore}% (${confidenceTier.toUpperCase()}).`,
    `Weighted breakdown: Image ${imageScore}% (40%), Description ${descriptionScore}% (30%), Location ${locationScore}% (15%), Time ${timeScore}% (15%).`,
    descriptionResult.explanation,
    contextResult.explanation,
    'AI match confidence is an estimate only; private ownership verification is required before handover.',
  ].join(' ');

  return {
    imageScore,
    descriptionScore,
    locationScore,
    timeScore,
    overallScore,
    confidenceTier,
    isEliminated,
    eliminationReason: !categoriesCompatible
      ? `Incompatible categories (${lostItem.category} vs ${foundItem.category})`
      : incompatibleTime
      ? 'Found timestamp precedes lost timestamp by over 24 hours'
      : overallScore < 35
      ? 'Combined score below minimum threshold (35%)'
      : null,
    explanation,
    isSimulatedAI,
    executionTimeMs: Date.now() - start,
  };
}
