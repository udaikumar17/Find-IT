import { GoogleGenAI } from '@google/genai';
import { config, isGeminiConfigured } from '../config/env.js';

let client = null;

function getClient() {
  if (!isGeminiConfigured()) return null;
  if (!client) {
    client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return client;
}

/**
 * Extracts and parses JSON from Gemini text responses safely.
 */
function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty AI response');
  }
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

/**
 * Calls Google Gemini API requesting structured JSON output.
 * Never throws unhandled errors; returns { ok: false, error } so agents
 * can cleanly fall back to their clearly-labelled simulated provider.
 */
export async function generateStructuredJson({
  systemInstruction,
  contents,
  validate,
}) {
  const ai = getClient();
  if (!ai) {
    return {
      ok: false,
      reason: 'GEMINI_API_KEY not configured',
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const text =
      response?.text ||
      response?.candidates?.[0]?.content?.parts?.[0]?.text ||
      '';
    const parsed = parseJsonResponse(text);

    if (typeof validate === 'function' && !validate(parsed)) {
      return {
        ok: false,
        reason: 'Gemini response failed schema validation',
      };
    }

    return {
      ok: true,
      data: parsed,
      model: config.geminiModel,
    };
  } catch (err) {
    return {
      ok: false,
      reason: err?.message || 'Gemini API request failed',
    };
  }
}
