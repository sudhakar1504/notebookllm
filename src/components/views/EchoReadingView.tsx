import { useState, useEffect, useRef, useCallback } from "react"
import type { EchoSentence } from "../../types"

type Phase = "idle" | "ai-speaking" | "user-prompt" | "user-speaking" | "feedback"

interface WordResult {
  word: string
  matched: boolean
}

export function EchoReadingView({ sentences }: { sentences: EchoSentence[] }) {
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>("idle")
  const [activeWordIdx, setActiveWordIdx] = useState(-1)
  const [micGranted, setMicGranted] = useState<boolean | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const [transcript, setTranscript] = useState("")
  const [interimTranscript, setInterimTranscript] = useState("")
  const [wordResults, setWordResults] = useState<WordResult[]>([])
  const [score, setScore] = useState(0)
  const [barHeights, setBarHeights] = useState<number[]>(Array(14).fill(4))
  const [audioLevel, setAudioLevel] = useState(0)

  const synth = useRef(window.speechSynthesis)
  const recognitionRef = useRef<any>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const animRef = useRef(0)
  const transcriptRef = useRef("")

  const sentence = sentences[index]
  // Keep a ref so async callbacks always see the current sentence
  const sentenceRef = useRef(sentence)
  useEffect(() => { sentenceRef.current = sentence }, [sentence])

  useEffect(() => {
    checkMicPermission()
    return () => {
      synth.current.cancel()
      cleanupAudio()
    }
  }, [])

  useEffect(() => {
    transcriptRef.current = transcript
  }, [transcript])

  // ── Mic permission ──────────────────────────────────────────────

  const checkMicPermission = async () => {
    try {
      const perm = await navigator.permissions.query({ name: "microphone" as PermissionName })
      setMicGranted(perm.state === "granted")
      perm.addEventListener("change", () => setMicGranted(perm.state === "granted"))
    } catch {
      // Permissions API not available; will probe on first use
    }
  }

  const requestMic = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      streamRef.current = stream
      setMicGranted(true)
      setMicError(null)
      setupAnalyser(stream)
      return true
    } catch (err: any) {
      setMicGranted(false)
      setMicError(err.message ?? "Microphone access denied")
      return false
    }
  }, [])

  // ── Audio analyser ──────────────────────────────────────────────

  const setupAnalyser = (stream: MediaStream) => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    const ctx = audioCtxRef.current
    if (ctx.state === "suspended") ctx.resume()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 128
    ctx.createMediaStreamSource(stream).connect(analyser)
    analyserRef.current = analyser
  }

  const cleanupAudio = () => {
    cancelAnimationFrame(animRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    analyserRef.current = null
    setBarHeights(Array(14).fill(4))
    setAudioLevel(0)
  }

  const animateBars = useCallback(() => {
    if (!analyserRef.current) return
    const data = new Uint8Array(analyserRef.current.frequencyBinCount)
    analyserRef.current.getByteFrequencyData(data)

    const count = 14
    const step = Math.floor(data.length / count)
    setBarHeights(Array.from({ length: count }, (_, i) => {
      const v = data[i * step] / 255
      // Slightly randomize idle bars to avoid flat line
      return Math.max(4, Math.round(v * 56 + Math.random() * 4))
    }))

    let sum = 0
    data.forEach(v => { sum += (v / 255) ** 2 })
    setAudioLevel(Math.min(1, Math.sqrt(sum / data.length) * 4))

    animRef.current = requestAnimationFrame(animateBars)
  }, [])

  // ── TTS ─────────────────────────────────────────────────────────

  const speakSentence = useCallback(() => {
    if (!sentence) return
    synth.current.cancel()
    setPhase("ai-speaking")
    setActiveWordIdx(-1)

    const utterance = new SpeechSynthesisUtterance(sentence.sentence)
    utterance.rate = 0.85
    utterance.pitch = 1.0

    // Precompute char ranges for each word
    const wordRanges: { start: number; end: number }[] = []
    let searchFrom = 0
    for (const w of sentence.words) {
      const start = sentence.sentence.indexOf(w, searchFrom)
      if (start !== -1) {
        wordRanges.push({ start, end: start + w.length - 1 })
        searchFrom = start + w.length
      }
    }

    utterance.onboundary = (e) => {
      if (e.name !== "word") return
      const idx = wordRanges.findIndex(r => e.charIndex >= r.start && e.charIndex <= r.end + 1)
      setActiveWordIdx(idx !== -1 ? idx : wordRanges.findIndex(r => r.start >= e.charIndex))
    }

    utterance.onend = () => {
      setActiveWordIdx(-1)
      setPhase("user-prompt")
    }

    utterance.onerror = () => {
      setActiveWordIdx(-1)
      setPhase("user-prompt")
    }

    synth.current.speak(utterance)
  }, [sentence])

  // ── Speech recognition ──────────────────────────────────────────

  const startListening = useCallback(async () => {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setMicError("Speech recognition requires Chrome or Edge.")
      return
    }

    // Ensure mic stream for audio visualisation
    if (!streamRef.current) {
      const ok = await requestMic()
      if (!ok) return
    } else {
      // Re-wire analyser in case context was closed
      if (analyserRef.current === null) setupAnalyser(streamRef.current)
    }

    setPhase("user-speaking")
    setTranscript("")
    setInterimTranscript("")
    transcriptRef.current = ""
    animateBars()

    const rec = new SR()
    rec.continuous = false
    rec.interimResults = true
    rec.lang = "en-US"
    recognitionRef.current = rec

    rec.onresult = (e: any) => {
      let finalPart = ""
      let interimPart = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalPart += e.results[i][0].transcript + " "
        else interimPart += e.results[i][0].transcript
      }
      if (finalPart) {
        setTranscript(t => (t + " " + finalPart).trim())
        transcriptRef.current = (transcriptRef.current + " " + finalPart).trim()
      }
      setInterimTranscript(interimPart)
    }

    const finish = () => {
      cancelAnimationFrame(animRef.current)
      setBarHeights(Array(14).fill(4))
      setAudioLevel(0)
      setInterimTranscript("")
      showFeedback()
    }

    rec.onend = finish

    rec.onerror = (e: any) => {
      cancelAnimationFrame(animRef.current)
      setBarHeights(Array(14).fill(4))
      setAudioLevel(0)
      setInterimTranscript("")
      if (e.error === "not-allowed") {
        setMicGranted(false)
        setMicError("Microphone access denied.")
        setPhase("user-prompt")
      } else if (e.error === "no-speech") {
        showFeedback()
      } else {
        setMicError(e.error)
        setPhase("user-prompt")
      }
    }

    rec.start()
  }, [animateBars, requestMic])

  const stopListening = () => recognitionRef.current?.stop()

  // ── Comparison ──────────────────────────────────────────────────

  const showFeedback = useCallback(() => {
    const current = sentenceRef.current
    const spoken = transcriptRef.current
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "")
    const spokenTokens = spoken.trim().split(/\s+/).filter(Boolean)

    const results: WordResult[] = current.words.map((word, i) => ({
      word,
      matched: normalize(word) === normalize(spokenTokens[i] ?? ""),
    }))

    const matched = results.filter(r => r.matched).length
    setWordResults(results)
    setScore(current.words.length > 0 ? Math.round((matched / current.words.length) * 100) : 0)
    setPhase("feedback")
  }, [])

  // ── Navigation ──────────────────────────────────────────────────

  const reset = useCallback(() => {
    synth.current.cancel()
    recognitionRef.current?.abort()
    cancelAnimationFrame(animRef.current)
    setBarHeights(Array(14).fill(4))
    setAudioLevel(0)
    setPhase("idle")
    setActiveWordIdx(-1)
    setTranscript("")
    setInterimTranscript("")
    setWordResults([])
    setScore(0)
  }, [])

  const goNext = () => {
    if (index < sentences.length - 1) { setIndex(i => i + 1); reset() }
  }

  const goPrev = () => {
    if (index > 0) { setIndex(i => i - 1); reset() }
  }

  // ── Derived styles ───────────────────────────────────────────────

  const scoreColor =
    score >= 90 ? "text-emerald-600" :
    score >= 70 ? "text-cyan-600" :
    score >= 50 ? "text-amber-600" : "text-rose-600"

  const scoreBg =
    score >= 90 ? "bg-emerald-50 border-emerald-200" :
    score >= 70 ? "bg-cyan-50 border-cyan-200" :
    score >= 50 ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200"

  const scoreEmoji =
    score >= 90 ? "🌟" : score >= 70 ? "👍" : score >= 50 ? "💪" : "🔄"

  // ── Render ───────────────────────────────────────────────────────

  return (
    <div className="p-4 max-w-3xl mx-auto space-y-4 pb-10">

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <span>🔁</span> Echo Reading
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">Listen · Repeat · Compare</p>
          </div>
          <span className="text-sm font-semibold text-slate-500 tabular-nums">
            {index + 1} / {sentences.length}
          </span>
        </div>
        <div className="mt-3 h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-cyan-500 rounded-full transition-all duration-500"
            style={{ width: `${((index + 1) / sentences.length) * 100}%` }}
          />
        </div>
      </div>

      {/* ── Mic status ─────────────────────────────────────────── */}
      <MicStatusPanel granted={micGranted} error={micError} onRequest={requestMic} />

      {/* ── Sentence display ────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm min-h-[120px]">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-4">
          Sentence {index + 1}
        </p>
        <div className="flex flex-wrap gap-x-1 gap-y-2 text-2xl md:text-3xl font-semibold leading-relaxed">
          {sentence.words.map((word, i) => {
            let cls = "px-1.5 py-0.5 rounded-lg transition-all duration-150 "

            if (phase === "ai-speaking") {
              if (i === activeWordIdx)
                cls += "bg-cyan-300 text-cyan-900 scale-110 shadow-md font-bold"
              else if (i < activeWordIdx)
                cls += "text-slate-400"
              else
                cls += "text-slate-800"
            } else if (phase === "feedback") {
              const r = wordResults[i]
              cls += r?.matched
                ? "bg-emerald-100 text-emerald-800"
                : "bg-rose-100 text-rose-700"
            } else {
              cls += "text-slate-800"
            }

            return <span key={i} className={cls}>{word}</span>
          })}
        </div>

        {phase === "idle" && (
          <p className="text-sm text-slate-400 mt-4">
            Press <strong>Listen</strong> to hear the AI read this sentence, then repeat it.
          </p>
        )}
      </div>

      {/* ── Voice signal (shown while recording) ────────────────── */}
      {phase === "user-speaking" && (
        <VoiceSignalPanel barHeights={barHeights} audioLevel={audioLevel} />
      )}

      {/* ── Live transcript ──────────────────────────────────────── */}
      {phase === "user-speaking" && (
        <div className="bg-cyan-50 border border-cyan-200 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-cyan-500 mb-2">I heard…</p>
          <p className="text-lg text-slate-700 min-h-[28px]">
            {transcript}
            {interimTranscript && (
              <span className="text-slate-400 italic"> {interimTranscript}</span>
            )}
            {!transcript && !interimTranscript && (
              <span className="text-slate-400">Listening…</span>
            )}
          </p>
        </div>
      )}

      {/* ── Feedback panel ──────────────────────────────────────── */}
      {phase === "feedback" && (
        <div className={`rounded-2xl border p-6 ${scoreBg}`}>
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Your Score</p>
              <p className={`text-5xl font-black mt-1 ${scoreColor}`}>
                {score}<span className="text-2xl ml-0.5">%</span>
                <span className="ml-2">{scoreEmoji}</span>
              </p>
            </div>
            <div className="text-right text-sm text-slate-500 mt-1">
              <p className="font-semibold">{wordResults.filter(r => r.matched).length} / {wordResults.length}</p>
              <p>words correct</p>
            </div>
          </div>

          {/* Word diff chips */}
          <div className="flex flex-wrap gap-2">
            {wordResults.map((r, i) => (
              <span
                key={i}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm font-semibold ${
                  r.matched
                    ? "bg-emerald-500 text-white"
                    : "bg-rose-500 text-white"
                }`}
              >
                {r.matched ? "✓" : "✗"} {r.word}
              </span>
            ))}
          </div>

          {/* What you said */}
          {transcript && (
            <div className="mt-4 p-3 bg-white/70 rounded-xl">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">You said</p>
              <p className="text-slate-700">{transcript}</p>
            </div>
          )}
          {!transcript && (
            <p className="mt-3 text-sm text-slate-500 italic">No speech detected.</p>
          )}
        </div>
      )}

      {/* ── Action buttons ──────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <PhaseActions
          phase={phase}
          micGranted={micGranted}
          isFirst={index === 0}
          isLast={index === sentences.length - 1}
          onSpeak={speakSentence}
          onListen={startListening}
          onStop={stopListening}
          onRetry={reset}
          onNext={goNext}
          onPrev={goPrev}
        />
      </div>
    </div>
  )
}

// ─── Mic Status Panel ────────────────────────────────────────────────────────

function MicStatusPanel({
  granted, error, onRequest,
}: {
  granted: boolean | null
  error: string | null
  onRequest: () => void
}) {
  if (granted === true && !error) {
    return (
      <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
        <span className="text-xl">🎙️</span>
        <p className="flex-1 text-sm font-semibold text-emerald-700">Microphone ready</p>
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      </div>
    )
  }

  if (granted === false || error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xl">🚫</span>
          <div>
            <p className="text-sm font-semibold text-rose-700">Microphone blocked</p>
            {error && <p className="text-xs text-rose-500 mt-0.5">{error}</p>}
          </div>
        </div>
        <button
          onClick={onRequest}
          className="shrink-0 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition"
        >
          Grant Access
        </button>
      </div>
    )
  }

  // null = unknown / not yet requested
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="text-xl">🎤</span>
        <div>
          <p className="text-sm font-semibold text-amber-700">Microphone access needed</p>
          <p className="text-xs text-amber-600 mt-0.5">Required for Echo Reading</p>
        </div>
      </div>
      <button
        onClick={onRequest}
        className="shrink-0 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg transition"
      >
        Allow Mic
      </button>
    </div>
  )
}

// ─── Voice Signal Panel ──────────────────────────────────────────────────────

function VoiceSignalPanel({ barHeights, audioLevel }: { barHeights: number[]; audioLevel: number }) {
  const levelColor =
    audioLevel > 0.6 ? "bg-emerald-400" :
    audioLevel > 0.3 ? "bg-cyan-400" : "bg-cyan-300"

  return (
    <div className="bg-slate-900 rounded-2xl border border-slate-700 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Recording</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Level</span>
          <div className="w-24 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-75 ${levelColor}`}
              style={{ width: `${audioLevel * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Animated waveform bars */}
      <div className="flex items-center justify-center gap-1 h-16">
        {barHeights.map((h, i) => (
          <div
            key={i}
            className="w-2.5 rounded-full bg-cyan-400 transition-all duration-75"
            style={{ height: `${h}px` }}
          />
        ))}
      </div>
    </div>
  )
}

// ─── Phase Action Buttons ────────────────────────────────────────────────────

function PhaseActions({
  phase, micGranted, isFirst, isLast,
  onSpeak, onListen, onStop, onRetry, onNext, onPrev,
}: {
  phase: Phase
  micGranted: boolean | null
  isFirst: boolean
  isLast: boolean
  onSpeak: () => void
  onListen: () => void
  onStop: () => void
  onRetry: () => void
  onNext: () => void
  onPrev: () => void
}) {
  if (phase === "idle") {
    return (
      <div className="flex items-center gap-3">
        <button
          onClick={onPrev}
          disabled={isFirst}
          className="h-12 w-12 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl disabled:opacity-30 transition text-lg"
          aria-label="Previous"
        >◀</button>
        <button
          onClick={onSpeak}
          className="flex-1 h-12 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded-xl shadow-lg shadow-cyan-500/20 transition flex items-center justify-center gap-2"
        >
          <span>🔊</span> Listen
        </button>
        <button
          onClick={onNext}
          disabled={isLast}
          className="h-12 w-12 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl disabled:opacity-30 transition text-lg"
          aria-label="Next"
        >▶</button>
      </div>
    )
  }

  if (phase === "ai-speaking") {
    return (
      <div className="flex items-center justify-center gap-3 py-2">
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className="w-2.5 h-2.5 rounded-full bg-cyan-500 animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
        <p className="text-slate-600 font-semibold">AI is reading…</p>
      </div>
    )
  }

  if (phase === "user-prompt") {
    return (
      <div className="space-y-3">
        <div className="text-center">
          <p className="text-base font-bold text-slate-700">Your turn! 🎤</p>
          <p className="text-sm text-slate-500 mt-0.5">Repeat the sentence you just heard</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onSpeak}
            className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center gap-2"
          >
            🔊 Replay
          </button>
          <button
            onClick={onListen}
            disabled={micGranted === false}
            className="flex-1 h-12 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl shadow-lg shadow-rose-500/20 transition disabled:opacity-40 flex items-center justify-center gap-2"
          >
            🎤 Speak Now
          </button>
        </div>
      </div>
    )
  }

  if (phase === "user-speaking") {
    return (
      <button
        onClick={onStop}
        className="w-full h-12 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-lg shadow-rose-600/20 transition flex items-center justify-center gap-2"
      >
        ⏹️ Done Speaking
      </button>
    )
  }

  // feedback
  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <button
          onClick={onRetry}
          className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center gap-2"
        >
          🔄 Try Again
        </button>
        <button
          onClick={onSpeak}
          className="flex-1 h-12 bg-cyan-600 hover:bg-cyan-700 text-white font-bold rounded-xl shadow-lg shadow-cyan-500/20 transition flex items-center justify-center gap-2"
        >
          🔊 Listen Again
        </button>
      </div>
      <button
        onClick={onNext}
        disabled={isLast}
        className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition disabled:opacity-40 flex items-center justify-center gap-2"
      >
        Next Sentence ▶
      </button>
      {isLast && (
        <p className="text-center text-sm text-slate-500 font-medium">🎉 You've completed all sentences!</p>
      )}
    </div>
  )
}
