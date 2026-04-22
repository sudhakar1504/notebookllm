/**
 * src/lib/tts.ts
 *
 * Unified Text-to-Speech layer.
 *
 * When APP_CONFIG.tts.useGemini = true  → calls Gemini TTS API (natural voice)
 * When APP_CONFIG.tts.useGemini = false → uses browser SpeechSynthesis (offline)
 *
 * Gemini TTS automatically falls back to browser if the API call fails.
 *
 * Usage:
 *   import { speak, stopAll } from "@/lib/tts"
 *
 *   const handle = await speak("Hello world", ["Hello", "world"], {
 *     onWord: (idx) => setActiveWord(idx),
 *     onEnd:  () => console.log("done"),
 *   })
 *
 *   handle.stop()   // cancel mid-speech
 *   stopAll()       // global cancel (call on unmount / view switch)
 */

import { GoogleGenerativeAI } from "@google/generative-ai"
import { APP_CONFIG } from "../config/app.config"

// ── Public types ──────────────────────────────────────────────────────────────

export interface SpeakOptions {
  /** Called for each word as it is spoken (index into the `words` array). */
  onWord?: (wordIdx: number) => void
  /** Called when speech finishes (naturally or after stop). */
  onEnd?: () => void
}

export interface TTSHandle {
  /** Stop the current utterance immediately. */
  stop: () => void
}

// ── Module-level singleton so only one utterance plays at a time ─────────────

let _active: TTSHandle | null = null

export function stopAll(): void {
  _active?.stop()
  _active = null
  try { window.speechSynthesis.cancel() } catch { /* no browser TTS */ }
}

// ── PCM → WAV helper ─────────────────────────────────────────────────────────
// Gemini TTS returns raw 16-bit PCM at 24 kHz mono.
// Browsers can't play raw PCM, so we prepend a 44-byte WAV header.

function pcmBase64ToWavUrl(base64: string, sampleRate: number): string {
  const raw   = atob(base64)
  const pcmLen = raw.length
  const buf   = new ArrayBuffer(44 + pcmLen)
  const v     = new DataView(buf)
  const wr    = (s: string, o: number) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }

  wr("RIFF", 0);  v.setUint32(4,  36 + pcmLen, true);  wr("WAVE", 8)
  wr("fmt ", 12); v.setUint32(16, 16, true);            v.setUint16(20, 1, true)   // PCM
  v.setUint16(22, 1, true)                                                          // mono
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 2, true)   // byteRate  = rate * channels * bits/8
  v.setUint16(32, 2, true)                // blockAlign= channels * bits/8
  v.setUint16(34, 16, true)              // bitsPerSample
  wr("data", 36); v.setUint32(40, pcmLen, true)

  const pcm = new Uint8Array(buf, 44)
  for (let i = 0; i < pcmLen; i++) pcm[i] = raw.charCodeAt(i)

  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }))
}

// ── Word-timing simulator ─────────────────────────────────────────────────────
// Gemini audio has no word-boundary events, so we spread words evenly over
// the clip duration once we know it.

function simulateWordTiming(
  audio: HTMLAudioElement,
  words: string[],
  onWord: (i: number) => void,
): () => void {
  let timer: ReturnType<typeof setInterval> | null = null
  let idx = 0

  const start = () => {
    if (!words.length || !audio.duration) return
    const msPerWord = Math.max(200, (audio.duration * 1000) / words.length)
    timer = setInterval(() => {
      if (idx < words.length) { onWord(idx++) }
      else { if (timer) { clearInterval(timer); timer = null } }
    }, msPerWord)
  }

  audio.addEventListener("loadedmetadata", start)
  return () => {
    audio.removeEventListener("loadedmetadata", start)
    if (timer) clearInterval(timer)
  }
}

// ── Gemini TTS path ───────────────────────────────────────────────────────────

async function speakGemini(
  text: string,
  words: string[],
  opts: SpeakOptions,
): Promise<TTSHandle> {
  const { tts, ai } = APP_CONFIG
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? ai.apiKey
  const genAI  = new GoogleGenerativeAI(apiKey)

  // Use type assertion — responseModalities / speechConfig are valid but not
  // yet in the 0.24.x TypeScript types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const model = genAI.getGenerativeModel({ model: tts.model } as any)

  const result = await (model as any).generateContent({
    contents: [{ role: "user", parts: [{ text }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: tts.voice },
        },
      },
    },
  })

  // Extract inline audio data from the response
  const parts: any[] = result?.response?.candidates?.[0]?.content?.parts ?? []
  const audioPart    = parts.find((p: any) => p.inlineData?.data)

  if (!audioPart?.inlineData?.data) {
    console.error("[tts/gemini] response parts:", JSON.stringify(parts).slice(0, 500))
    throw new Error("Gemini TTS: no audio data in response")
  }

  const { data: base64, mimeType = "" } = audioPart.inlineData

  // Build a playable URL — add WAV header if the response is raw PCM
  const url = mimeType.startsWith("audio/wav")
    ? `data:audio/wav;base64,${base64}`
    : pcmBase64ToWavUrl(base64, tts.sampleRate)

  const isObjectUrl = url.startsWith("blob:")
  const audio = new Audio(url)

  let cancelWordTimer: (() => void) | null = null
  if (opts.onWord && words.length) {
    cancelWordTimer = simulateWordTiming(audio, words, opts.onWord)
  }

  const cleanup = () => {
    cancelWordTimer?.()
    if (isObjectUrl) URL.revokeObjectURL(url)
  }

  audio.onended = () => { cleanup(); opts.onEnd?.() }
  audio.onerror = (e) => { console.error("[tts/gemini] playback error", e); cleanup(); opts.onEnd?.() }

  await audio.play()

  return {
    stop: () => {
      audio.pause()
      audio.src = ""
      cleanup()
      // Don't call onEnd on manual stop
    },
  }
}

// ── Browser SpeechSynthesis path ──────────────────────────────────────────────

function speakBrowser(
  text: string,
  words: string[],
  opts: SpeakOptions,
): TTSHandle {
  const synth = window.speechSynthesis
  synth.cancel()

  const utt   = new SpeechSynthesisUtterance(text)
  utt.rate    = APP_CONFIG.tts.rate
  utt.pitch   = APP_CONFIG.tts.pitch

  if (opts.onWord && words.length) {
    // Build character ranges so we can map charIndex → word index
    const ranges: { start: number; end: number }[] = []
    let cursor = 0
    for (const w of words) {
      const i = text.indexOf(w, cursor)
      if (i !== -1) { ranges.push({ start: i, end: i + w.length - 1 }); cursor = i + w.length }
    }
    utt.onboundary = (e) => {
      if (e.name !== "word") return
      const idx = ranges.findIndex(r => e.charIndex >= r.start && e.charIndex <= r.end + 1)
      if (idx !== -1) opts.onWord!(idx)
    }
  }

  utt.onend   = () => opts.onEnd?.()
  utt.onerror = () => opts.onEnd?.()
  synth.speak(utt)

  return { stop: () => synth.cancel() }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Speak `text` aloud.
 *
 * @param text  - The full string to read.
 * @param words - Pre-split word list (used for onWord callbacks).
 * @param opts  - Optional callbacks: onWord(index) and onEnd().
 * @returns     A handle with a `.stop()` method.
 */
export async function speak(
  text: string,
  words: string[] = [],
  opts: SpeakOptions = {},
): Promise<TTSHandle> {
  stopAll()   // cancel any currently playing audio

  let handle: TTSHandle

  if (APP_CONFIG.tts.useGemini) {
    try {
      console.log(`[tts] Gemini voice="${APP_CONFIG.tts.voice}" text="${text.slice(0, 60)}…"`)
      handle = await speakGemini(text, words, opts)
    } catch (err) {
      console.warn("[tts] Gemini failed, falling back to browser TTS:", err)
      handle = speakBrowser(text, words, opts)
    }
  } else {
    handle = speakBrowser(text, words, opts)
  }

  _active = handle
  return handle
}
