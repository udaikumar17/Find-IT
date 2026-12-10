import { generateStructuredJson } from '../services/geminiService.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'with', 'and', 'or', 'in', 'on', 'at', 'near', 'of',
  'to', 'for', 'my', 'i', 'lost', 'found', 'this', 'that', 'it', 'is',
  'was', 'has', 'have', 'dark', 'small', 'large', 'very', 'attached', 'inside',
]);

const CONCEPT_GROUPS = {
  backpack: ['backpack', 'bag', 'rucksack', 'satchel', 'schoolbag', 'knapsack', 'daypack', 'collegebag'],
  keychain: ['keychain', 'keyring', 'accessory', 'charm', 'lanyard', 'tag', 'fob'],
  smartphone: ['smartphone', 'phone', 'mobile', 'iphone', 'android', 'galaxy', 'pixel', 'handset'],
  earbuds: ['earbuds', 'airpods', 'earphones', 'headphones', 'buds', 'tws', 'headset'],
  wallet: ['wallet', 'purse', 'cardholder', 'billfold', 'pouch'],
  laptop: ['laptop', 'macbook', 'notebook', 'thinkpad', 'ultrabook', 'chromebook'],
  idcard: ['id', 'card', 'badge', 'studentcard', 'smartcard', 'identity'],
  watch: ['watch', 'smartwatch', 'timepiece', 'band', 'fitbit'],
  book: ['book', 'textbook', 'notebook', 'binder', 'journal', 'manual'],
  keys: ['keys', 'key', 'keyfob', 'dormkey', 'bikelock'],
  black: ['black', 'charcoal', 'jet', 'ebony', 'dark'],
  blue: ['blue', 'navy', 'cobalt', 'azure', 'indigo'],
  red: ['red', 'crimson', 'maroon', 'scarlet', 'ruby'],
  silver: ['silver', 'grey', 'gray', 'metallic', 'spacegrey'],
  brown: ['brown', 'tan', 'leather', 'beige', 'khaki'],
  zipper: ['zipper', 'zip', 'pocket', 'compartment', 'sleeve'],
  sticker: ['sticker', 'decal', 'patch', 'pin', 'badge'],
  case: ['case', 'cover', 'sleeve', 'shell', 'casing'],
};

const TOKEN_TO_CONCEPT = new Map();
for (const [concept, words] of Object.entries(CONCEPT_GROUPS)) {
  for (const w of words) {
    TOKEN_TO_CONCEPT.set(w, concept);
  }
}

export function extractDescriptionFeatures(text = '', extras = {}) {
  const combined = `${text} ${extras.colour || ''} ${extras.brand || ''} ${
    extras.itemName || ''
  }`.toLowerCase();

  const rawTokens = combined
    .replace(/college\s+bag/g, 'collegebag')
    .replace(/id\s+card/g, 'idcard')
    .replace(/key\s+ring/g, 'keyring')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const keywords = Array.from(new Set(rawTokens));
  const concepts = Array.from(
    new Set(keywords.map((t) => TOKEN_TO_CONCEPT.get(t) || t))
  );

  return {
    keywords,
    concepts,
    category: extras.category || 'Unknown',
    colour: (extras.colour || '').trim(),
    brand: (extras.brand || '').trim(),
  };
}

/**
 * Description Understanding Agent: evaluates semantic similarity between
 * lost and found descriptions (handling paraphrases like "Black backpack with a small red keychain"
 * vs "Dark black college bag with a red accessory attached").
 */
export async function compareDescriptions({ lostItem, foundItem }) {
  const start = Date.now();
  const lostFeatures = extractDescriptionFeatures(lostItem.description, {
    colour: lostItem.colour,
    brand: lostItem.brand,
    itemName: lostItem.itemName,
    category: lostItem.category,
  });
  const foundFeatures = extractDescriptionFeatures(foundItem.description, {
    colour: foundItem.colour,
    brand: foundItem.brand,
    category: foundItem.category,
  });

  const geminiRes = await generateStructuredJson({
    systemInstruction:
      'You are the Description Understanding Agent for FindIt AI. Understand semantic equivalence across different phrasing styles and return strictly valid JSON.',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Compare these two public item descriptions semantically:
Lost Item:
- Name: ${lostItem.itemName}
- Category: ${lostItem.category}
- Colour: ${lostItem.colour}
- Brand: ${lostItem.brand || 'Not specified'}
- Description: "${lostItem.description}"

Found Item:
- Category: ${foundItem.category}
- Colour: ${foundItem.colour}
- Brand: ${foundItem.brand || 'Not specified'}
- Description: "${foundItem.description}"

Return JSON with:
- similarityScore (number 0-100)
- matchedConcepts (array of shared semantic traits)
- differences (array of conflicting traits)
- explanation (concise 1-2 sentence explanation)`,
          },
        ],
      },
    ],
    validate: (d) =>
      d &&
      typeof d.similarityScore === 'number' &&
      d.similarityScore >= 0 &&
      d.similarityScore <= 100 &&
      Array.isArray(d.matchedConcepts),
  });

  if (geminiRes.ok) {
    return {
      similarityScore: Math.round(geminiRes.data.similarityScore),
      extractedKeywords: {
        lost: lostFeatures.keywords,
        found: foundFeatures.keywords,
      },
      matchedConcepts: geminiRes.data.matchedConcepts,
      differences: geminiRes.data.differences || [],
      explanation: geminiRes.data.explanation,
      isSimulatedAI: false,
      executionTimeMs: Date.now() - start,
    };
  }

  // Semantic concept-overlap + category/brand fallback
  const lostSet = new Set(lostFeatures.concepts);
  const foundSet = new Set(foundFeatures.concepts);
  const matchedConcepts = [];
  for (const c of lostSet) {
    if (foundSet.has(c)) matchedConcepts.push(c);
  }

  const unionSize = new Set([...lostSet, ...foundSet]).size || 1;
  const jaccard = matchedConcepts.length / unionSize;
  const recall = matchedConcepts.length / Math.max(1, Math.min(lostSet.size, foundSet.size));

  let score = Math.round((jaccard * 0.45 + recall * 0.55) * 85);

  const differences = [];
  if (lostItem.category === foundItem.category) {
    score += 15;
  } else {
    score -= 20;
    differences.push(`Different item categories (${lostItem.category} vs ${foundItem.category})`);
  }

  const lb = (lostItem.brand || '').toLowerCase().trim();
  const fb = (foundItem.brand || '').toLowerCase().trim();
  if (lb && fb) {
    if (lb === fb) score += 10;
    else {
      score -= 18;
      differences.push(`Brand mismatch (${lostItem.brand} vs ${foundItem.brand})`);
    }
  }

  const boundedScore = Math.max(0, Math.min(100, Math.round(score)));

  return {
    similarityScore: boundedScore,
    extractedKeywords: {
      lost: lostFeatures.keywords,
      found: foundFeatures.keywords,
    },
    matchedConcepts,
    differences,
    explanation: `Simulated semantic analysis (${boundedScore}%): matched concepts [${
      matchedConcepts.join(', ') || 'none'
    }] across lost and found descriptions.`,
    isSimulatedAI: true,
    executionTimeMs: Date.now() - start,
  };
}
