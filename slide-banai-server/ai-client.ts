import OpenAI from "openai";

/**
 * Single AI client for the whole server.
 *
 * Uses the `openai` SDK, which also talks to Gemini through Google's
 * OpenAI-compatible endpoint. Pick the provider in .env:
 *
 *   AI_PROVIDER=gemini   GEMINI_API_KEY=...   (free key: https://aistudio.google.com)
 *   AI_PROVIDER=openai   OPENAI_API_KEY=...
 *
 * AI_MODEL overrides the default model for the chosen provider.
 */
export const AI_PROVIDER = (process.env.AI_PROVIDER || "gemini").toLowerCase();

const PROVIDERS: Record<string, { apiKey?: string; baseURL?: string; model: string }> = {
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    model: "gemini-flash-lite-latest", // alias: always the current Flash-Lite, never retired
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: "gpt-4o",
  },
};

const config = PROVIDERS[AI_PROVIDER];
if (!config) {
  throw new Error(`Unknown AI_PROVIDER "${AI_PROVIDER}". Use "gemini" or "openai".`);
}

export const AI_MODEL = process.env.AI_MODEL || config.model;

if (!config.apiKey) {
  console.warn(
    `[ai] No API key for AI_PROVIDER=${AI_PROVIDER} ` +
      `(set ${AI_PROVIDER === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"} in .env). AI features will fail.`,
  );
}

export const ai = new OpenAI({
  // The SDK refuses to start without a key; a placeholder keeps the rest of the server usable.
  apiKey: config.apiKey || "missing-api-key",
  // AI_BASE_URL: optional override (e.g. a proxy or local mock for testing)
  baseURL: process.env.AI_BASE_URL || config.baseURL,
});

/** Turn an SDK/API error into a short message a user can act on. */
export function aiErrorMessage(error: any): string {
  const status = error?.status;
  if (!config.apiKey) {
    return `No AI API key set. Add ${AI_PROVIDER === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY"} to slide-banai-server/.env and restart the server`;
  }
  if (status === 401 || status === 403 || /api key/i.test(error?.message || "")) {
    return `AI provider rejected the API key (${AI_PROVIDER}). Check your key in slide-banai-server/.env`;
  }
  if (status === 429) {
    return "AI rate limit or quota reached. Wait a minute and try again.";
  }
  if (status === 404) {
    return `AI model "${AI_MODEL}" not found. Set AI_MODEL in .env to a current model.`;
  }
  return error?.message || "Unknown AI error";
}

/**
 * Parse a JSON reply from the model. Tolerates ```json fences and text around
 * the object, which some models add even in JSON mode.
 */
export function parseAiJson(content: string | null | undefined): any {
  const text = (content || "").trim();
  if (!text) throw new Error("AI returned an empty response");
  try {
    return JSON.parse(text);
  } catch {
    const unfenced = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start !== -1 && end > start) return JSON.parse(unfenced.slice(start, end + 1));
    throw new Error("AI response was not valid JSON");
  }
}
