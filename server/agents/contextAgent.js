import { CAMPUS_LOCATIONS } from '../config/campusLocations.js';

export function resolveCampusLocation(rawLocation = '') {
  const input = String(rawLocation).toLowerCase().trim();
  if (!input) return null;

  for (const loc of CAMPUS_LOCATIONS) {
    if (
      loc.name.toLowerCase() === input ||
      input.includes(loc.name.toLowerCase()) ||
      loc.aliases.some((alias) => input.includes(alias))
    ) {
      return loc;
    }
  }

  const inputWords = input.split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  let best = null;
  let bestHits = 0;

  for (const loc of CAMPUS_LOCATIONS) {
    const locText = `${loc.name} ${loc.aliases.join(' ')}`.toLowerCase();
    const hits = inputWords.filter((w) => locText.includes(w)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = loc;
    }
  }

  return bestHits > 0 ? best : null;
}

/**
 * Context Agent: compares campus location proximity and timestamp delta
 * between lost and found reports.
 */
export async function evaluateContext({
  lostLocation,
  foundLocation,
  lostAt,
  foundAt,
}) {
  const start = Date.now();

  const resolvedLost = resolveCampusLocation(lostLocation);
  const resolvedFound = resolveCampusLocation(foundLocation);

  let locationScore = 50;
  let distanceMeters = null;
  let locationNote = 'Location proximity estimated from text';

  const lostRaw = String(lostLocation || '').toLowerCase().trim();
  const foundRaw = String(foundLocation || '').toLowerCase().trim();

  if (lostRaw && foundRaw && lostRaw === foundRaw) {
    locationScore = 98;
    distanceMeters = 0;
    locationNote = 'Exact same campus location reported';
  } else if (resolvedLost && resolvedFound) {
    const dx = resolvedLost.coords.x - resolvedFound.coords.x;
    const dy = resolvedLost.coords.y - resolvedFound.coords.y;
    distanceMeters = Math.round(Math.sqrt(dx * dx + dy * dy));

    if (resolvedLost.id === resolvedFound.id) {
      locationScore = 95;
      locationNote = `Both items reported at ${resolvedLost.name}`;
    } else if (resolvedLost.zone === resolvedFound.zone) {
      locationScore = Math.max(70, Math.round(92 - distanceMeters * 0.08));
      locationNote = `Same campus zone (${resolvedLost.zone.replace('_', ' ')}), ~${distanceMeters}m apart`;
    } else {
      locationScore = Math.max(20, Math.round(85 - distanceMeters * 0.11));
      locationNote = `${resolvedLost.name} and ${resolvedFound.name} are ~${distanceMeters}m apart`;
    }
  } else if (lostRaw && foundRaw) {
    const lostTokens = new Set(lostRaw.split(/[^a-z0-9]+/).filter((t) => t.length > 2));
    const foundTokens = new Set(foundRaw.split(/[^a-z0-9]+/).filter((t) => t.length > 2));
    const overlap = [...lostTokens].filter((t) => foundTokens.has(t)).length;
    locationScore = overlap > 0 ? Math.min(88, 60 + overlap * 14) : 45;
  }

  const lostDate = new Date(lostAt);
  const foundDate = new Date(foundAt);
  const timeDifferenceHours = Number(
    ((foundDate.getTime() - lostDate.getTime()) / (1000 * 60 * 60)).toFixed(2)
  );

  let timeScore = 50;
  let timeNote = '';

  if (Number.isNaN(timeDifferenceHours)) {
    timeScore = 50;
    timeNote = 'Timestamp comparison inconclusive';
  } else if (timeDifferenceHours < -12) {
    timeScore = 15;
    timeNote = `Found ${Math.abs(timeDifferenceHours).toFixed(1)}h before reported lost time (unlikely)`;
  } else if (timeDifferenceHours < 0) {
    timeScore = 82;
    timeNote = 'Found within approximate time window of loss';
  } else if (timeDifferenceHours <= 2) {
    timeScore = 98;
    timeNote = `Found just ${timeDifferenceHours.toFixed(1)}h after loss`;
  } else if (timeDifferenceHours <= 12) {
    timeScore = 90;
    timeNote = `Found ${timeDifferenceHours.toFixed(1)}h after loss`;
  } else if (timeDifferenceHours <= 48) {
    timeScore = 76;
    timeNote = `Found ${(timeDifferenceHours / 24).toFixed(1)} days after loss`;
  } else if (timeDifferenceHours <= 168) {
    timeScore = 56;
    timeNote = `Found ${(timeDifferenceHours / 24).toFixed(1)} days after loss`;
  } else {
    timeScore = 30;
    timeNote = `Found over a week after loss (${(timeDifferenceHours / 24).toFixed(0)} days)`;
  }

  return {
    locationScore: Math.max(0, Math.min(100, locationScore)),
    timeScore: Math.max(0, Math.min(100, timeScore)),
    distanceMeters,
    timeDifferenceHours,
    resolvedLocations: {
      lost: resolvedLost?.name || lostLocation,
      found: resolvedFound?.name || foundLocation,
    },
    explanation: `${locationNote}. ${timeNote}.`,
    executionTimeMs: Date.now() - start,
  };
}
