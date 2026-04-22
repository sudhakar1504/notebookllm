/**
 * src/lib/gemini.ts
 *
 * Centralised Gemini / Gemma API caller.
 * Everything AI-related goes through this file.
 *
 * Usage:
 *   import { geminiJSON } from "@/lib/gemini"
 *   const data = await geminiJSON<MindMapData>(prompt)
 */

import { GoogleGenerativeAI } from "@google/generative-ai"
import { APP_CONFIG } from "../config/app.config"

// ── SDK client (singleton) ────────────────────────────────────────────────────
//
// Priority: VITE_GEMINI_API_KEY env variable → app.config.ts fallback key
// Set VITE_GEMINI_API_KEY in .env.local so the key is never committed to git.
//
const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)
  ?? APP_CONFIG.ai.apiKey

const genAI = new GoogleGenerativeAI(apiKey)

// ── Model (singleton) ─────────────────────────────────────────────────────────
//
// We create one model instance with the settings from app.config.ts.
// Changing model / temperature only requires editing app.config.ts.
//
const model = genAI.getGenerativeModel({
  model: APP_CONFIG.ai.model,
  systemInstruction: APP_CONFIG.ai.systemInstruction,
  generationConfig: {
    responseMimeType: "application/json",   // forces clean JSON — no markdown fences
    temperature: APP_CONFIG.ai.temperature,
    maxOutputTokens: APP_CONFIG.ai.maxOutputTokens,
  },
})

// ── Error types ───────────────────────────────────────────────────────────────

export class GeminiError extends Error {
  viewId?: string
  override cause?: unknown
  constructor(message: string, viewId?: string, cause?: unknown) {
    super(message)
    this.name = "GeminiError"
    this.viewId = viewId
    this.cause = cause
  }
}

// ── Core caller ───────────────────────────────────────────────────────────────
//
// geminiJSON<T>(prompt, viewId?)
//   Sends a prompt to Gemini and returns the parsed JSON as type T.
//   Throws GeminiError on any failure (network, parse, API error).
//
export async function geminiJSON<T>(prompt: string, viewId?: string): Promise<T> {
  try {
    const result = await model.generateContent(prompt)
    const response = result.response;
    const text = response?.candidates?.[0]?.content?.parts?.[1]?.text;
    console.log(JSON.parse(text || ""));

    if (!text) throw new GeminiError("Empty response from Gemini", viewId)

    return JSON.parse(text) as T
  } catch (err) {
    if (err instanceof GeminiError) throw err
    if (err instanceof SyntaxError) {
      throw new GeminiError(`Gemini returned invalid JSON for "${viewId}"`, viewId, err)
    }
    throw new GeminiError(
      (err instanceof Error ? err.message : String(err)),
      viewId,
      err,
    )
  }
}

// ── Health check (optional) ───────────────────────────────────────────────────
//
// Call this on app start when dev.mockData = false to verify the key works
// before the user pastes a story.
//
export async function checkGeminiConnection(): Promise<boolean> {
  try {
    await geminiJSON<{ ok: boolean }>(
      'Return exactly this JSON: {"ok": true}',
      "health-check",
    )
    return true
  } catch {
    return false
  }
}
