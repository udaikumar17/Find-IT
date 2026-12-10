import { describe, expect, it } from 'vitest';
import { evaluateContext } from '../agents/contextAgent.js';
import { compareDescriptions } from '../agents/descriptionAgent.js';
import { calculateMatch } from '../agents/matchingAgent.js';
import {
  evaluateVerificationAnswers,
  generateVerificationQuestions,
} from '../agents/verificationAgent.js';
import { analyzeItemImage, compareImages } from '../agents/visionAgent.js';

describe('Multi-Agent AI Unit Tests', () => {
  it('Vision Agent returns structured output with simulated flag when API key absent', async () => {
    const analysis = await analyzeItemImage({
      imageUrl: '',
      imageHash: '',
      itemContext: {
        category: 'Bag & Backpack',
        colour: 'Black',
        brand: 'Lenovo',
        description: 'Black backpack with red keychain',
      },
    });

    expect(analysis).toBeDefined();
    expect(analysis.category).toBe('Bag & Backpack');
    expect(analysis.primaryColour).toBe('Black');
    expect(Array.isArray(analysis.visibleCharacteristics)).toBe(true);
    expect(analysis.isSimulatedAI).toBe(true);

    const comparison = await compareImages({
      lostItem: {
        category: 'Bag & Backpack',
        colour: 'Black',
        brand: 'Lenovo',
      },
      foundItem: {
        category: 'Bag & Backpack',
        colour: 'Black',
        brand: 'Lenovo',
      },
    });
    expect(comparison.similarityScore).toBeGreaterThanOrEqual(70);
    expect(Array.isArray(comparison.visualSimilarities)).toBe(true);
  });

  it('Description Agent detects semantic equivalence across paraphrased descriptions', async () => {
    const res = await compareDescriptions({
      lostItem: {
        itemName: 'Backpack',
        category: 'Bag & Backpack',
        colour: 'Black',
        brand: 'Lenovo',
        description: 'Black backpack with a small red keychain.',
      },
      foundItem: {
        category: 'Bag & Backpack',
        colour: 'Black',
        brand: 'Lenovo',
        description: 'Dark black college bag with a red accessory attached.',
      },
    });

    expect(res.similarityScore).toBeGreaterThanOrEqual(70);
    expect(res.matchedConcepts).toContain('backpack');
    expect(res.matchedConcepts).toContain('keychain');
    expect(res.matchedConcepts).toContain('red');
  });

  it('Context Agent scores nearby campus locations and recent timestamps higher', async () => {
    const now = Date.now();
    const closeContext = await evaluateContext({
      lostLocation: 'Central Library',
      foundLocation: 'Engineering Block A',
      lostAt: new Date(now - 3 * 3600 * 1000),
      foundAt: new Date(now - 1 * 3600 * 1000),
    });

    const farContext = await evaluateContext({
      lostLocation: 'Central Library',
      foundLocation: 'Main Gate & Transit Plaza',
      lostAt: new Date(now - 240 * 3600 * 1000),
      foundAt: new Date(now),
    });

    expect(closeContext.locationScore).toBeGreaterThan(farContext.locationScore);
    expect(closeContext.timeScore).toBeGreaterThan(farContext.timeScore);
  });

  it('Matching Agent applies 40/30/15/15 weights and eliminates incompatible items', () => {
    const strong = calculateMatch({
      lostItem: { category: 'Wallet' },
      foundItem: { category: 'Wallet' },
      visionResult: { similarityScore: 90, isSimulatedAI: true },
      descriptionResult: {
        similarityScore: 85,
        explanation: 'High text overlap',
        isSimulatedAI: true,
      },
      contextResult: {
        locationScore: 80,
        timeScore: 90,
        explanation: 'Same zone and 1h difference',
      },
    });

    // 90*0.4 + 85*0.3 + 80*0.15 + 90*0.15 = 36 + 25.5 + 12 + 13.5 = 87
    expect(strong.overallScore).toBe(87);
    expect(strong.confidenceTier).toBe('strong');
    expect(strong.isEliminated).toBe(false);

    const incompatible = calculateMatch({
      lostItem: { category: 'Laptop' },
      foundItem: { category: 'Keys' },
      visionResult: { similarityScore: 20, isSimulatedAI: true },
      descriptionResult: { similarityScore: 10, explanation: 'Mismatch', isSimulatedAI: true },
      contextResult: { locationScore: 90, timeScore: 90, explanation: 'Same place' },
    });

    expect(incompatible.isEliminated).toBe(true);
  });

  it('Verification Agent generates private questions without revealing expected answers and evaluates answers', async () => {
    const lostItem = {
      itemName: 'Brown Wallet',
      category: 'Wallet',
      colour: 'Brown',
      privateVerificationFacts: 'Contains library card ending 8842 and two metro tokens',
    };
    const foundItem = {
      category: 'Wallet',
      colour: 'Brown',
      description: 'Brown leather bifold wallet found near Union',
      privateCharacteristics: 'Two metro tokens and a Campus Coffee receipt inside',
    };

    const generated = await generateVerificationQuestions({ lostItem, foundItem });
    expect(generated.questions.length).toBeGreaterThanOrEqual(2);
    for (const q of generated.questions) {
      expect(q.prompt.toLowerCase()).not.toContain('8842');
      expect(q.prompt.toLowerCase()).not.toContain('metro');
    }

    const validEval = await evaluateVerificationAnswers({
      questions: generated.questions,
      answers: generated.questions.map((q) => ({
        questionId: q.questionId,
        answer: 'It has two metro tokens, Campus Coffee receipt, and library card 8842',
      })),
      lostItem,
      foundItem,
    });
    expect(validEval.verdict).toBe('verified');

    const badEval = await evaluateVerificationAnswers({
      questions: generated.questions,
      answers: generated.questions.map((q) => ({
        questionId: q.questionId,
        answer: 'Just some random cash and sunglasses',
      })),
      lostItem,
      foundItem,
    });
    expect(badEval.verdict).toBe('failed');
  });
});
