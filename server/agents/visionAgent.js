import fs from 'fs';
import path from 'path';
import { ITEM_CATEGORIES } from '../config/campusLocations.js';
import { ImageAnalysisCache } from '../models/ImageAnalysisCache.js';
import { resolveUploadedImagePath } from '../middleware/upload.js';
import { generateStructuredJson } from '../services/geminiService.js';

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function buildSimulatedImageAnalysis(itemContext = {}) {
  const colour = (itemContext.colour || 'dark').trim();
  const category = itemContext.category || 'Other Accessories';
  const brand = itemContext.brand || 'Unbranded / Not clearly visible';
  const descWords = String(itemContext.description || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3)
    .slice(0, 6);

  return {
    category,
    primaryColour: colour,
    secondaryColour: descWords.find((w) =>
      ['red', 'blue', 'black', 'white', 'silver', 'gold', 'green', 'grey', 'gray', 'brown'].includes(w)
    ) || 'None prominent',
    brand,
    visibleCharacteristics: descWords.length
      ? descWords
      : ['standard campus item silhouette', 'visible surface texture'],
    distinguishingFeatures: [
      `${colour} finish`,
      brand !== 'Unbranded / Not clearly visible'
        ? `brand marker (${brand})`
        : 'no prominent manufacturer logo detected',
    ],
    summary: `Simulated vision profile for ${colour} ${category}${
      itemContext.imageUrl ? ' (from uploaded image metadata)' : ' (no image provided)'
    }.`,
    isSimulatedAI: true,
    provider: 'simulated',
  };
}

/**
 * Vision Agent: analyzes an uploaded item image (with SHA-256 cache lookup)
 * using Gemini multimodal API, falling back to simulated analysis if unavailable.
 */
export async function analyzeItemImage({ imageUrl, imageHash, itemContext = {} }) {
  const start = Date.now();

  if (imageHash) {
    const cached = await ImageAnalysisCache.findOne({ imageHash }).lean();
    if (cached) {
      return {
        ...cached.analysis,
        cached: true,
        isSimulatedAI: cached.provider === 'simulated',
        executionTimeMs: Date.now() - start,
      };
    }
  }

  const filePath = resolveUploadedImagePath(imageUrl);
  if (filePath) {
    const bytes = await fs.promises.readFile(filePath);
    const base64Data = bytes.toString('base64');
    const mimeType = getMimeType(filePath);

    const geminiRes = await generateStructuredJson({
      systemInstruction:
        'You are the Vision Agent for a campus lost-and-found system. Analyze the item image and return strictly valid JSON.',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `Analyze this lost/found item image. Return JSON with keys:
- category (one of: ${ITEM_CATEGORIES.join(', ')})
- primaryColour (string)
- secondaryColour (string)
- brand (string or "Unknown")
- visibleCharacteristics (array of short strings)
- distinguishingFeatures (array of short strings)
- summary (1 concise sentence)`,
            },
          ],
        },
      ],
      validate: (d) =>
        d &&
        typeof d.primaryColour === 'string' &&
        Array.isArray(d.visibleCharacteristics),
    });

    if (geminiRes.ok) {
      const result = {
        ...geminiRes.data,
        isSimulatedAI: false,
        provider: 'gemini',
        cached: false,
      };

      if (imageHash) {
        await ImageAnalysisCache.updateOne(
          { imageHash },
          { $setOnInsert: { imageHash, analysis: result, provider: 'gemini' } },
          { upsert: true }
        );
      }

      return {
        ...result,
        executionTimeMs: Date.now() - start,
      };
    }
  }

  const simulated = buildSimulatedImageAnalysis({ ...itemContext, imageUrl });
  if (imageHash) {
    await ImageAnalysisCache.updateOne(
      { imageHash },
      { $setOnInsert: { imageHash, analysis: simulated, provider: 'simulated' } },
      { upsert: true }
    );
  }

  return {
    ...simulated,
    cached: false,
    executionTimeMs: Date.now() - start,
  };
}

function normalizeColour(colour = '') {
  const c = colour.toLowerCase().trim();
  if (c.includes('black') || c.includes('charcoal')) return 'black';
  if (c.includes('blue') || c.includes('navy')) return 'blue';
  if (c.includes('red') || c.includes('maroon') || c.includes('crimson')) return 'red';
  if (c.includes('green') || c.includes('olive')) return 'green';
  if (c.includes('grey') || c.includes('gray') || c.includes('silver')) return 'grey';
  if (c.includes('brown') || c.includes('tan') || c.includes('leather')) return 'brown';
  if (c.includes('white') || c.includes('ivory')) return 'white';
  return c;
}

/**
 * Vision Agent: compares two item images (or visual profiles when images are missing/simulated).
 */
export async function compareImages({ lostItem, foundItem }) {
  const start = Date.now();
  const lostPath = resolveUploadedImagePath(lostItem.imageUrl);
  const foundPath = resolveUploadedImagePath(foundItem.imageUrl);

  if (lostPath && foundPath) {
    const [lostBytes, foundBytes] = await Promise.all([
      fs.promises.readFile(lostPath),
      fs.promises.readFile(foundPath),
    ]);

    const geminiRes = await generateStructuredJson({
      systemInstruction:
        'You are the Vision Comparison Agent for FindIt AI. Compare two images carefully and decide if they could show the same physical item. Return strictly valid JSON.',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: getMimeType(lostPath),
                data: lostBytes.toString('base64'),
              },
            },
            {
              inlineData: {
                mimeType: getMimeType(foundPath),
                data: foundBytes.toString('base64'),
              },
            },
            {
              text: `Compare Image 1 (Lost item: ${lostItem.category}, ${lostItem.colour}) and Image 2 (Found item: ${foundItem.category}, ${foundItem.colour}).
Return JSON with:
- similarityScore (number 0-100)
- visualSimilarities (array of strings)
- visualDifferences (array of strings)
- sameObjectLikelihood ("high" | "moderate" | "low")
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
        typeof d.explanation === 'string',
    });

    if (geminiRes.ok) {
      return {
        ...geminiRes.data,
        similarityScore: Math.round(geminiRes.data.similarityScore),
        hasBothImages: true,
        isSimulatedAI: false,
        executionTimeMs: Date.now() - start,
      };
    }
  }

  // Fallback simulated visual comparison using extracted visual traits, colours, brands, and image presence
  const lostColour = normalizeColour(
    lostItem.imageAnalysis?.primaryColour || lostItem.colour
  );
  const foundColour = normalizeColour(
    foundItem.imageAnalysis?.primaryColour || foundItem.colour
  );
  const sameCategory = lostItem.category === foundItem.category;
  const sameColour = lostColour && foundColour && lostColour === foundColour;
  const lostBrand = (lostItem.brand || '').toLowerCase().trim();
  const foundBrand = (foundItem.brand || '').toLowerCase().trim();
  const sameBrand = Boolean(lostBrand && foundBrand && lostBrand === foundBrand);

  let score = 35;
  const visualSimilarities = [];
  const visualDifferences = [];

  if (sameCategory) {
    score += 25;
    visualSimilarities.push(`Matching object category (${lostItem.category})`);
  } else {
    score -= 15;
    visualDifferences.push(
      `Category mismatch (${lostItem.category} vs ${foundItem.category})`
    );
  }

  if (sameColour) {
    score += 24;
    visualSimilarities.push(`Consistent primary colour (${lostColour})`);
  } else if (lostColour && foundColour) {
    score -= 12;
    visualDifferences.push(`Colour differs (${lostColour} vs ${foundColour})`);
  }

  if (sameBrand) {
    score += 12;
    visualSimilarities.push(`Matching visible brand (${lostItem.brand})`);
  } else if (lostBrand && foundBrand && lostBrand !== foundBrand) {
    score -= 15;
    visualDifferences.push(`Different brands (${lostItem.brand} vs ${foundItem.brand})`);
  }

  if (lostPath && foundPath) {
    score += 4;
    visualSimilarities.push('Both reports include photographic evidence');
  } else {
    visualDifferences.push('One or both reports lack an uploaded image; visual traits inferred from visual attributes');
  }

  const boundedScore = Math.max(0, Math.min(100, Math.round(score)));
  const sameObjectLikelihood =
    boundedScore >= 80 ? 'high' : boundedScore >= 55 ? 'moderate' : 'low';

  return {
    similarityScore: boundedScore,
    visualSimilarities,
    visualDifferences,
    sameObjectLikelihood,
    hasBothImages: Boolean(lostPath && foundPath),
    explanation: `Simulated visual evaluation (${boundedScore}%): ${
      visualSimilarities.join('; ') || 'limited visual overlap'
    }.`,
    isSimulatedAI: true,
    executionTimeMs: Date.now() - start,
  };
}
