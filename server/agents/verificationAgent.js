import { generateStructuredJson } from '../services/geminiService.js';

const FORBIDDEN_TOPICS = /(password|passcode|pin\b|otp|cvv|ssn|bank)/i;

function sanitizeQuestionPrompt(prompt) {
  if (FORBIDDEN_TOPICS.test(prompt)) {
    return 'Describe a non-sensitive physical mark, sticker, or inside pocket item unique to your belonging.';
  }
  return prompt;
}

/**
 * Verification Agent: generates private ownership verification questions using
 * confidential owner/finder details without revealing expected answers or asking for credentials.
 */
export async function generateVerificationQuestions({ lostItem, foundItem }) {
  const start = Date.now();

  const privateOwnerFact = lostItem.privateVerificationFacts || '';
  const privateFoundFact = foundItem.privateCharacteristics || '';

  const geminiRes = await generateStructuredJson({
    systemInstruction:
      'You are the Ownership Verification Agent for FindIt AI. Generate 2-3 private verification questions that only the true owner could answer. NEVER reveal the expected answer in the question, and NEVER ask for passwords, PINs, OTPs, or sensitive financial/account credentials. Return strictly valid JSON.',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Generate 2-3 verification questions for a ${lostItem.category} (${lostItem.colour}).
Public found description (visible to everyone): "${foundItem.description}"
Confidential owner note: "${privateOwnerFact || 'None provided'}"
Confidential finder note (hidden from public): "${privateFoundFact || 'None provided'}"

Return JSON:
{
  "questions": [
    {
      "questionId": "q1",
      "prompt": "Question text that does NOT hint at or reveal the answer",
      "topic": "contents | marking | accessory | serial_tail",
      "expectedHint": "Concise private benchmark answer for evaluator only"
    }
  ]
}`,
          },
        ],
      },
    ],
    validate: (d) =>
      d && Array.isArray(d.questions) && d.questions.length >= 1,
  });

  if (geminiRes.ok) {
    const questions = geminiRes.data.questions.slice(0, 3).map((q, idx) => ({
      questionId: q.questionId || `q${idx + 1}`,
      prompt: sanitizeQuestionPrompt(q.prompt),
      topic: q.topic || 'detail',
      expectedHint: q.expectedHint || privateFoundFact || privateOwnerFact,
    }));

    return {
      questions,
      isSimulatedAI: false,
      executionTimeMs: Date.now() - start,
    };
  }

  // Deterministic simulated question generation from private facts (never revealing answers)
  const questions = [];

  if (privateFoundFact) {
    questions.push({
      questionId: 'q1',
      prompt: `What specific hidden detail, contents, or inner marking on this ${foundItem.category.toLowerCase()} was NOT listed in the public report?`,
      topic: 'private_characteristics',
      expectedHint: privateFoundFact,
    });
  }

  if (privateOwnerFact) {
    questions.push({
      questionId: `q${questions.length + 1}`,
      prompt: `Confirm the unique personalizing feature, scratch, sticker, or attached item you recorded privately when reporting this ${lostItem.itemName}.`,
      topic: 'owner_fact',
      expectedHint: privateOwnerFact,
    });
  }

  if (questions.length < 2) {
    questions.push({
      questionId: `q${questions.length + 1}`,
      prompt: `Roughly where inside or on the ${foundItem.category.toLowerCase()} would someone find a distinguishing mark, tag, or brand detail?`,
      topic: 'distinguishing_detail',
      expectedHint:
        privateFoundFact ||
        privateOwnerFact ||
        `${lostItem.brand || ''} ${lostItem.description}`.trim(),
    });
  }

  return {
    questions,
    isSimulatedAI: true,
    executionTimeMs: Date.now() - start,
  };
}

/**
 * Evaluates claimant answers against private ground truth.
 * Returns verdict: 'verified' (>=75), 'uncertain' (45-74 -> escalate to admin), or 'failed' (<45).
 */
export async function evaluateVerificationAnswers({
  questions,
  answers,
  lostItem,
  foundItem,
}) {
  const start = Date.now();
  const qaPairs = questions.map((q) => {
    const ans = answers.find((a) => a.questionId === q.questionId);
    return {
      questionId: q.questionId,
      prompt: q.prompt,
      expectedHint: q.expectedHint,
      claimantAnswer: ans?.answer || '',
    };
  });

  const geminiRes = await generateStructuredJson({
    systemInstruction:
      'You are the Ownership Verification Evaluator. Score how accurately the claimant answered private ownership questions compared to confidential owner/finder notes. Be strict against vague guesses. Return strictly valid JSON.',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Evaluate ownership verification for ${lostItem.itemName} (${lostItem.category}).
Confidential owner note: "${lostItem.privateVerificationFacts || 'N/A'}"
Confidential finder note: "${foundItem.privateCharacteristics || 'N/A'}"
Q&A Pairs:
${JSON.stringify(qaPairs, null, 2)}

Return JSON:
{
  "score": number (0-100),
  "verdict": "verified" | "uncertain" | "failed",
  "rationale": "Concise explanation of why the answers matched, were uncertain, or failed"
}`,
          },
        ],
      },
    ],
    validate: (d) =>
      d &&
      typeof d.score === 'number' &&
      ['verified', 'uncertain', 'failed'].includes(d.verdict),
  });

  if (geminiRes.ok) {
    return {
      score: Math.round(geminiRes.data.score),
      verdict: geminiRes.data.verdict,
      rationale: geminiRes.data.rationale,
      evaluatedAt: new Date(),
      isSimulatedAI: false,
      executionTimeMs: Date.now() - start,
    };
  }

  // Simulated semantic token matcher against confidential facts
  const truthCorpus = [
    foundItem.privateCharacteristics || '',
    lostItem.privateVerificationFacts || '',
    ...questions.map((q) => q.expectedHint || ''),
  ]
    .join(' ')
    .toLowerCase();

  const truthTokens = Array.from(
    new Set(
      truthCorpus
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !['the', 'and', 'with', 'inside', 'has', 'for'].includes(t))
    )
  );

  const answerText = answers.map((a) => a.answer || '').join(' ').toLowerCase();
  const answerTokens = new Set(
    answerText.split(/[^a-z0-9]+/).filter((t) => t.length >= 2)
  );

  if (answerText.trim().length < 4) {
    return {
      score: 10,
      verdict: 'failed',
      rationale: 'Submitted verification answers were too brief or empty.',
      evaluatedAt: new Date(),
      isSimulatedAI: true,
      executionTimeMs: Date.now() - start,
    };
  }

  let score = 20;
  if (truthTokens.length > 0) {
    const matched = truthTokens.filter((t) => answerTokens.has(t));
    const ratio = matched.length / Math.min(truthTokens.length, 6);
    score = Math.round(Math.min(100, 15 + ratio * 85));
  } else {
    // If neither finder nor owner supplied private facts, escalate to admin review
    score = 55;
  }

  const verdict =
    score >= 75 ? 'verified' : score >= 45 ? 'uncertain' : 'failed';

  return {
    score,
    verdict,
    rationale:
      verdict === 'verified'
        ? 'Simulated verification matched key confidential details.'
        : verdict === 'uncertain'
        ? 'Simulated verification was partially aligned; escalated to administrator review.'
        : 'Simulated verification did not match confidential item characteristics.',
    evaluatedAt: new Date(),
    isSimulatedAI: true,
    executionTimeMs: Date.now() - start,
  };
}
