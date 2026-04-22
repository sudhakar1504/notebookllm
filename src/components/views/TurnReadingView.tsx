import { useState, useEffect, useRef, useCallback } from "react"
import type { TurnReadingData, TurnReadingPair } from "../../types"

// ─── Phase machine ────────────────────────────────────────────────────────────
//
//  intro → system-reading → child-prompt → child-reading → feedback
//                                                  ↓
//                                            retry-words → feedback
//                                                  ↓
//                                             (next pair)
//
type Phase =
  | "intro"
  | "system-reading"   // TTS reads system line
  | "child-prompt"     // child sees their line, hasn't started yet
  | "child-reading"    // mic active, recording
  | "feedback"         // word-level results shown
  | "retry-words"      // focus practice on missed words only
  | "complete"         // all pairs done

// ─── Word comparison ──────────────────────────────────────────────────────────
interface WordResult {
  word: string
  matched: boolean
  heard: string  // what the mic picked up at this position
}

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9']/g, "")
}

function compareWords(expected: string[], spoken: string): WordResult[] {
  const tokens = spoken.trim().split(/\s+/).filter(Boolean)
  return expected.map((word, i) => ({
    word,
    matched: normalize(word) === normalize(tokens[i] ?? ""),
    heard: tokens[i] ?? "",
  }))
}

// ─── Waveform bars ────────────────────────────────────────────────────────────
function WaveformBars({ heights, color = "bg-violet-400" }: { heights: number[]; color?: string }) {
  return (
    <div className="flex items-center justify-center gap-1 h-12">
      {heights.map((h, i) => (
        <div key={i} className={`w-2 rounded-full ${color} transition-all duration-75`} style={{ height: `${h}px` }} />
      ))}
    </div>
  )
}

// ─── Mic status banner ────────────────────────────────────────────────────────
function MicBanner({
  granted, error, onRequest,
}: { granted: boolean | null; error: string | null; onRequest: () => void }) {
  if (granted === true && !error) {
    return (
      <div className="flex items-center gap-3 bg-violet-50 border border-violet-200 rounded-xl px-4 py-2.5">
        <span className="text-lg">🎙️</span>
        <p className="flex-1 text-sm font-semibold text-violet-700">Microphone ready</p>
        <span className="w-2 h-2 rounded-full bg-violet-500 animate-pulse" />
      </div>
    )
  }
  if (granted === false || error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-lg">🚫</span>
          <div>
            <p className="text-sm font-semibold text-rose-700">Microphone blocked</p>
            {error && <p className="text-xs text-rose-500 mt-0.5">{error}</p>}
          </div>
        </div>
        <button onClick={onRequest} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition">
          Grant Access
        </button>
      </div>
    )
  }
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="text-lg">🎤</span>
        <div>
          <p className="text-sm font-semibold text-amber-700">Microphone needed for your turn</p>
          <p className="text-xs text-amber-600 mt-0.5">Tap to allow access</p>
        </div>
      </div>
      <button onClick={onRequest} className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg transition">
        Allow Mic
      </button>
    </div>
  )
}

// ─── Word chip display ────────────────────────────────────────────────────────
function WordChip({ word, state }: {
  word: string
  state: "neutral" | "speaking" | "correct" | "wrong" | "skipped"
}) {
  const cls: Record<typeof state, string> = {
    neutral:  "bg-slate-100 text-slate-700",
    speaking: "bg-violet-300 text-violet-900 scale-110 shadow-md font-bold",
    correct:  "bg-emerald-100 text-emerald-800 font-semibold",
    wrong:    "bg-rose-100 text-rose-700 font-semibold line-through",
    skipped:  "bg-slate-200 text-slate-400",
  }
  return (
    <span className={`px-2 py-1 rounded-lg text-base md:text-lg transition-all duration-150 ${cls[state]}`}>
      {word}
    </span>
  )
}

// ─── Mistake explanation card ─────────────────────────────────────────────────
function MistakeCard({
  result, pair, onRetryWord,
}: { result: WordResult; pair: TurnReadingPair; onRetryWord: (word: string) => void }) {
  const hint = pair.wordHints[result.word.toLowerCase()] ?? pair.wordHints[result.word]
  return (
    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-start gap-3">
        <span className="text-2xl">❌</span>
        <div className="flex-1">
          <p className="text-sm font-black text-rose-700 uppercase tracking-wider mb-1">Mistake</p>
          <div className="flex items-center gap-2 flex-wrap">
            {result.heard ? (
              <>
                <span className="text-base font-semibold text-slate-600">You said:</span>
                <span className="px-2 py-0.5 bg-rose-200 text-rose-800 rounded-lg font-bold">
                  "{result.heard}"
                </span>
                <span className="text-slate-400">→</span>
                <span className="text-base font-semibold text-slate-600">Correct word:</span>
              </>
            ) : (
              <span className="text-base font-semibold text-slate-600">Missed word:</span>
            )}
            <span className="px-2 py-0.5 bg-emerald-200 text-emerald-800 rounded-lg font-bold">
              "{result.word}" {hint?.emoji ?? ""}
            </span>
          </div>
        </div>
      </div>

      {hint && (
        <div className="flex items-start gap-2 bg-white border border-rose-100 rounded-xl p-3">
          <span className="text-xl">{hint.emoji ?? "💬"}</span>
          <div>
            <p className="text-xs font-bold text-rose-600 mb-0.5">What does it mean?</p>
            <p className="text-sm text-slate-700 leading-relaxed">
              <strong>"{result.word}"</strong> means: {hint.meaning}
            </p>
          </div>
        </div>
      )}

      <button
        onClick={() => onRetryWord(result.word)}
        className="w-full h-10 bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold rounded-xl transition text-sm flex items-center justify-center gap-2"
      >
        🗣️ Say just "{result.word}" slowly
      </button>
    </div>
  )
}

// ─── Completion screen ────────────────────────────────────────────────────────
function CompletionScreen({
  pairCount, sessionResults, onReset,
}: { pairCount: number; sessionResults: number[]; onReset: () => void }) {
  const avg = sessionResults.length > 0
    ? Math.round(sessionResults.reduce((a, b) => a + b, 0) / sessionResults.length)
    : 0
  const emoji = avg >= 90 ? "🌟" : avg >= 70 ? "🎉" : "💪"
  const msg   = avg >= 90 ? "Amazing reading! You nailed it!"
              : avg >= 70 ? "Great job! Keep practising!"
              : "Good effort! Let's try once more."

  return (
    <div className="max-w-lg mx-auto p-4 pb-10 space-y-4">
      <div className="bg-white rounded-2xl border-2 border-violet-200 p-7 text-center shadow-md">
        <div className="text-6xl mb-3">{emoji}</div>
        <h2 className="text-2xl font-extrabold text-slate-800 mb-1">{msg}</h2>
        <p className="text-slate-500 text-sm">You read {pairCount} lines with the AI</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="bg-violet-50 rounded-xl p-3 border border-violet-200">
            <p className="text-3xl font-black text-violet-600">{avg}%</p>
            <p className="text-[11px] font-semibold text-violet-700 mt-0.5">Avg accuracy 🎯</p>
          </div>
          <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
            <p className="text-3xl font-black text-emerald-600">{sessionResults.filter(s => s >= 80).length}</p>
            <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">Lines ≥ 80% ✅</p>
          </div>
        </div>
      </div>
      <button
        onClick={onReset}
        className="w-full h-12 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-2xl shadow transition"
      >
        🔄 Read Again
      </button>
    </div>
  )
}

// ─── Retry-word mini panel ────────────────────────────────────────────────────
function RetryWordPanel({
  word, pair, onDone,
}: { word: string; pair: TurnReadingPair; onDone: () => void }) {
  const hint = pair.wordHints[word.toLowerCase()] ?? pair.wordHints[word]
  const [step, setStep] = useState<"prompt" | "listening" | "done">("prompt")
  const synth = useRef(window.speechSynthesis)

  const speakWord = () => {
    synth.current.cancel()
    const u = new SpeechSynthesisUtterance(word)
    u.rate = 0.7
    synth.current.speak(u)
  }

  useEffect(() => {
    // auto-speak the word when panel opens
    speakWord()
  }, [word])

  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 space-y-4">
      <p className="text-xs font-black uppercase tracking-widest text-amber-600">
        Practice this word 🗣️
      </p>
      <div className="text-center">
        <span className="text-5xl font-black text-slate-800">{word}</span>
        {hint && <p className="text-sm text-slate-500 mt-2">{hint.emoji} {hint.meaning}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button onClick={speakWord} className="h-11 bg-amber-100 hover:bg-amber-200 text-amber-700 font-bold rounded-xl text-sm transition">
          🔊 Hear it
        </button>
        <button onClick={() => { speakWord(); setStep("listening") }}
          className="h-11 col-span-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-sm transition">
          {step === "listening" ? "🎤 Say it now…" : "🎤 Say it after me"}
        </button>
      </div>

      {step === "listening" && (
        <p className="text-center text-sm text-amber-700 font-semibold animate-pulse">
          👂 Listening… say "{word}"
        </p>
      )}

      <button
        onClick={onDone}
        className="w-full h-11 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl transition text-sm"
      >
        ✅ Got it! Continue →
      </button>
    </div>
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function TurnReadingView({ data }: { data: TurnReadingData }) {
  const { pairs } = data
  const [pairIndex, setPairIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>("intro")
  const [activeSystemWord, setActiveSystemWord] = useState(-1)
  const [liveWordIdx, setLiveWordIdx] = useState(-1)
  const [transcript, setTranscript] = useState("")
  const [interimTranscript, setInterimTranscript] = useState("")
  const [wordResults, setWordResults] = useState<WordResult[]>([])
  const [retryWord, setRetryWord] = useState<string | null>(null)
  const [barHeights, setBarHeights] = useState<number[]>(Array(16).fill(4))
  const [audioLevel, setAudioLevel] = useState(0)
  const [micGranted, setMicGranted] = useState<boolean | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const [sessionResults, setSessionResults] = useState<number[]>([])

  const synth        = useRef(window.speechSynthesis)
  const recRef       = useRef<any>(null)
  const audioCtxRef  = useRef<AudioContext | null>(null)
  const analyserRef  = useRef<AnalyserNode | null>(null)
  const streamRef    = useRef<MediaStream | null>(null)
  const animRef      = useRef(0)
  const transcriptRef = useRef("")
  const pairRef      = useRef(pairs[0])
  const interimRef   = useRef("")

  useEffect(() => { pairRef.current = pairs[pairIndex] }, [pairIndex, pairs])
  useEffect(() => () => { synth.current.cancel(); cleanupMic() }, [])
  useEffect(() => { transcriptRef.current = transcript }, [transcript])
  useEffect(() => { interimRef.current = interimTranscript }, [interimTranscript])

  const pair = pairs[pairIndex]

  // ── Mic helpers ─────────────────────────────────────────────────────────────

  const setupAnalyser = (stream: MediaStream) => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
    const ctx = audioCtxRef.current
    if (ctx.state === "suspended") ctx.resume()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 128
    ctx.createMediaStreamSource(stream).connect(analyser)
    analyserRef.current = analyser
  }

  const cleanupMic = () => {
    cancelAnimationFrame(animRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    analyserRef.current = null
    setBarHeights(Array(16).fill(4))
    setAudioLevel(0)
  }

  const animateBars = useCallback(() => {
    if (!analyserRef.current) return
    const data = new Uint8Array(analyserRef.current.frequencyBinCount)
    analyserRef.current.getByteFrequencyData(data)
    const count = 16
    const step = Math.floor(data.length / count)
    setBarHeights(Array.from({ length: count }, (_, i) => Math.max(4, Math.round((data[i * step] / 255) * 52 + Math.random() * 4))))
    let sum = 0; data.forEach(v => { sum += (v / 255) ** 2 })
    setAudioLevel(Math.min(1, Math.sqrt(sum / data.length) * 4))
    animRef.current = requestAnimationFrame(animateBars)
  }, [])

  const requestMic = useCallback(async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      streamRef.current = stream
      setMicGranted(true); setMicError(null)
      setupAnalyser(stream)
      return true
    } catch (err: any) {
      setMicGranted(false); setMicError(err.message ?? "Microphone access denied")
      return false
    }
  }, [])

  // ── TTS: system reads its line ───────────────────────────────────────────────

  const startSystemReading = useCallback(() => {
    const p = pairRef.current
    synth.current.cancel()
    setPhase("system-reading")
    setActiveSystemWord(-1)

    const utt = new SpeechSynthesisUtterance(p.systemLine)
    utt.rate = 0.85

    // word-boundary tracking
    const ranges: { start: number; end: number }[] = []
    let from = 0
    for (const w of p.systemWords) {
      const i = p.systemLine.indexOf(w, from)
      if (i !== -1) { ranges.push({ start: i, end: i + w.length - 1 }); from = i + w.length }
    }
    utt.onboundary = (e) => {
      if (e.name !== "word") return
      const idx = ranges.findIndex(r => e.charIndex >= r.start && e.charIndex <= r.end + 1)
      setActiveSystemWord(idx !== -1 ? idx : ranges.findIndex(r => r.start >= e.charIndex))
    }
    utt.onend = utt.onerror = () => { setActiveSystemWord(-1); setPhase("child-prompt") }
    synth.current.speak(utt)
  }, [])

  // ── Speech recognition: child reads ──────────────────────────────────────────

  const startChildReading = useCallback(async () => {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) { setMicError("Speech recognition requires Chrome or Edge."); return }

    if (!streamRef.current) {
      const ok = await requestMic(); if (!ok) return
    } else {
      if (!analyserRef.current) setupAnalyser(streamRef.current)
    }

    setPhase("child-reading")
    setTranscript(""); setInterimTranscript(""); transcriptRef.current = ""
    setLiveWordIdx(-1)
    animateBars()

    const rec = new SR()
    rec.continuous = false; rec.interimResults = true; rec.lang = "en-US"
    recRef.current = rec

    rec.onresult = (e: any) => {
      let final = ""; let interim = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript + " "
        else interim += e.results[i][0].transcript
      }
      if (final) {
        const full = (transcriptRef.current + " " + final).trim()
        setTranscript(full); transcriptRef.current = full
      }
      setInterimTranscript(interim)

      // live word highlight: count matched words so far
      const allSpoken = ((transcriptRef.current + " " + interim).trim()).split(/\s+/).filter(Boolean)
      setLiveWordIdx(Math.min(allSpoken.length - 1, pairRef.current.childWords.length - 1))
    }

    const finish = () => {
      cancelAnimationFrame(animRef.current)
      setBarHeights(Array(16).fill(4)); setAudioLevel(0); setInterimTranscript("")
      buildFeedback()
    }
    rec.onend = finish
    rec.onerror = (e: any) => {
      cancelAnimationFrame(animRef.current)
      setBarHeights(Array(16).fill(4)); setAudioLevel(0); setInterimTranscript("")
      if (e.error === "not-allowed") { setMicGranted(false); setMicError("Microphone access denied."); setPhase("child-prompt") }
      else if (e.error === "no-speech") buildFeedback()
      else { setMicError(e.error); setPhase("child-prompt") }
    }
    rec.start()
  }, [animateBars, requestMic])

  const stopListening = () => recRef.current?.stop()

  // ── Build feedback ────────────────────────────────────────────────────────────

  const buildFeedback = useCallback(() => {
    const spoken = transcriptRef.current
    const results = compareWords(pairRef.current.childWords, spoken)
    const correct = results.filter(r => r.matched).length
    const score   = pairRef.current.childWords.length > 0
      ? Math.round((correct / pairRef.current.childWords.length) * 100)
      : 0
    setWordResults(results)
    setSessionResults(prev => [...prev, score])
    setLiveWordIdx(-1)
    setPhase("feedback")
  }, [])

  // ── Navigation ────────────────────────────────────────────────────────────────

  const handleNext = () => {
    synth.current.cancel()
    recRef.current?.abort()
    cancelAnimationFrame(animRef.current)
    setBarHeights(Array(16).fill(4)); setAudioLevel(0)
    setTranscript(""); setInterimTranscript(""); transcriptRef.current = ""
    setWordResults([]); setActiveSystemWord(-1); setLiveWordIdx(-1)
    setRetryWord(null)

    if (pairIndex < pairs.length - 1) {
      setPairIndex(i => i + 1)
      setPhase("system-reading")
      // slight delay so state settles before TTS starts
      setTimeout(() => startSystemReading(), 80)
    } else {
      setPhase("complete")
    }
  }

  const handleRetryPair = () => {
    setTranscript(""); setInterimTranscript(""); transcriptRef.current = ""
    setWordResults([]); setLiveWordIdx(-1); setRetryWord(null)
    setPhase("child-prompt")
  }

  const handleRetryWord = (word: string) => {
    setRetryWord(word)
    setPhase("retry-words")
  }

  const handleReset = () => {
    synth.current.cancel(); recRef.current?.abort()
    cancelAnimationFrame(animRef.current)
    setPairIndex(0)
    setPhase("intro")
    setTranscript(""); setInterimTranscript(""); transcriptRef.current = ""
    setWordResults([]); setActiveSystemWord(-1); setLiveWordIdx(-1)
    setRetryWord(null)
    setSessionResults([])
    setBarHeights(Array(16).fill(4)); setAudioLevel(0)
  }

  // ── Derived state ─────────────────────────────────────────────────────────────

  const currentScore = wordResults.length > 0
    ? Math.round(wordResults.filter(r => r.matched).length / wordResults.length * 100)
    : 0

  const mistakes = wordResults.filter(r => !r.matched)

  const scoreColor  = currentScore >= 90 ? "text-emerald-600" : currentScore >= 70 ? "text-violet-600" : currentScore >= 50 ? "text-amber-600" : "text-rose-600"
  const scoreBg     = currentScore >= 90 ? "bg-emerald-50 border-emerald-200" : currentScore >= 70 ? "bg-violet-50 border-violet-200" : currentScore >= 50 ? "bg-amber-50 border-amber-200" : "bg-rose-50 border-rose-200"
  const scoreEmoji  = currentScore >= 90 ? "🌟" : currentScore >= 70 ? "👍" : currentScore >= 50 ? "💪" : "🔄"

  // ── Render ────────────────────────────────────────────────────────────────────

  if (phase === "complete") {
    return <CompletionScreen pairCount={pairs.length} sessionResults={sessionResults} onReset={handleReset} />
  }

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4 pb-10">

      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center text-3xl shrink-0">🔄</div>
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-800">Turn Reading</h2>
            <p className="text-sm text-slate-500 mt-0.5">AI reads · You read · AI checks</p>
          </div>
          {phase !== "intro" && (
            <div className="text-right shrink-0">
              <p className="text-xs font-semibold text-slate-400">Round</p>
              <p className="text-lg font-extrabold text-slate-700 tabular-nums">
                {pairIndex + 1}<span className="text-slate-400 font-normal text-sm"> / {pairs.length}</span>
              </p>
            </div>
          )}
        </div>
        {phase !== "intro" && (
          <div className="mt-3 h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-violet-500 rounded-full transition-all duration-500"
              style={{ width: `${((pairIndex + (phase === "feedback" || phase === "retry-words" ? 1 : 0.5)) / pairs.length) * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* ── Intro screen ─────────────────────────────────────────── */}
      {phase === "intro" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">How it works</p>
          <div className="space-y-3">
            {[
              { icon: "🔊", label: "AI reads", desc: "The app reads a line out loud" },
              { icon: "🎤", label: "You read", desc: "You read the next line aloud" },
              { icon: "✅", label: "AI checks", desc: "Your words are compared, one by one" },
              { icon: "🍎", label: "Learn mistakes", desc: "Wrong words are explained simply" },
            ].map(({ icon, label, desc }) => (
              <div key={label} className="flex items-center gap-4">
                <span className="text-2xl w-9 text-center">{icon}</span>
                <div>
                  <p className="text-sm font-bold text-slate-700">{label}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </div>
              </div>
            ))}
          </div>
          <MicBanner granted={micGranted} error={micError} onRequest={requestMic} />
          <button
            onClick={startSystemReading}
            className="w-full h-14 bg-violet-600 hover:bg-violet-700 active:scale-[.98] text-white font-extrabold rounded-2xl shadow-lg shadow-violet-400/30 transition-all flex items-center justify-center gap-2 text-lg"
          >
            🚀 Start Reading
          </button>
        </div>
      )}

      {/* ── Two-line display (system + child lines) ───────────────── */}
      {phase !== "intro" && (
        <div className="space-y-3">

          {/* System line */}
          <div className={`rounded-2xl border-2 p-5 shadow-sm transition-all ${
            phase === "system-reading" ? "border-violet-400 bg-violet-50" : "border-slate-200 bg-white opacity-60"
          }`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">🔊</span>
                <span className="text-xs font-black uppercase tracking-widest text-violet-600">AI reads</span>
              </div>
              {phase !== "system-reading" && (
                <button
                  onClick={startSystemReading}
                  className="text-xs px-2.5 py-1 bg-violet-100 hover:bg-violet-200 text-violet-700 font-bold rounded-lg transition"
                >
                  Replay
                </button>
              )}
              {phase === "system-reading" && (
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="w-2 h-2 rounded-full bg-violet-500 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-x-1.5 gap-y-2">
              {pair.systemWords.map((w, i) => (
                <WordChip
                  key={i} word={w}
                  state={
                    phase === "system-reading"
                      ? i === activeSystemWord ? "speaking" : i < activeSystemWord ? "skipped" : "neutral"
                      : "neutral"
                  }
                />
              ))}
            </div>
          </div>

          {/* Child line */}
          <div className={`rounded-2xl border-2 p-5 shadow-sm transition-all ${
            phase === "child-prompt" || phase === "child-reading"
              ? "border-rose-400 bg-rose-50"
              : phase === "feedback" || phase === "retry-words"
              ? "border-slate-200 bg-white"
              : "border-slate-200 bg-white opacity-50"
          }`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">🎤</span>
                <span className="text-xs font-black uppercase tracking-widest text-rose-600">Your turn</span>
              </div>
              {phase === "child-reading" && (
                <span className="flex items-center gap-1.5 text-xs font-bold text-rose-600">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" /> Recording…
                </span>
              )}
            </div>

            {/* Word display — plain / live-highlight / result */}
            <div className="flex flex-wrap gap-x-1.5 gap-y-2">
              {pair.childWords.map((w, i) => {
                if (phase === "child-reading") {
                  return <WordChip key={i} word={w} state={i < liveWordIdx ? "correct" : i === liveWordIdx ? "speaking" : "neutral"} />
                }
                if ((phase === "feedback" || phase === "retry-words") && wordResults.length > 0) {
                  const r = wordResults[i]
                  return <WordChip key={i} word={w} state={r ? (r.matched ? "correct" : "wrong") : "skipped"} />
                }
                return <WordChip key={i} word={w} state="neutral" />
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Mic status ────────────────────────────────────────────── */}
      {(phase === "child-prompt" || phase === "child-reading") && (
        <MicBanner granted={micGranted} error={micError} onRequest={requestMic} />
      )}

      {/* ── Recording: waveform + live transcript ─────────────────── */}
      {phase === "child-reading" && (
        <>
          <div className="bg-slate-900 rounded-2xl border border-slate-700 p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Recording</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Level</span>
                <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-rose-400 rounded-full transition-all duration-75" style={{ width: `${audioLevel * 100}%` }} />
                </div>
              </div>
            </div>
            <WaveformBars heights={barHeights} color="bg-rose-400" />
          </div>

          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 min-h-[56px]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-rose-500 mb-1.5">I heard…</p>
            <p className="text-base text-slate-700 leading-relaxed">
              {transcript}
              {interimTranscript && <span className="text-slate-400 italic"> {interimTranscript}</span>}
              {!transcript && !interimTranscript && <span className="text-slate-400">Listening…</span>}
            </p>
          </div>
        </>
      )}

      {/* ── Feedback panel ────────────────────────────────────────── */}
      {(phase === "feedback" || phase === "retry-words") && wordResults.length > 0 && (
        <div className={`rounded-2xl border-2 p-5 ${scoreBg}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Your accuracy</p>
              <p className={`text-5xl font-black mt-1 ${scoreColor}`}>
                {currentScore}<span className="text-2xl ml-0.5">%</span>
                <span className="ml-2">{scoreEmoji}</span>
              </p>
            </div>
            <div className="text-right text-sm text-slate-500">
              <p className="font-semibold">{wordResults.filter(r => r.matched).length} / {wordResults.length}</p>
              <p>words correct</p>
            </div>
          </div>

          {transcript && (
            <div className="mb-4 p-3 bg-white/70 rounded-xl">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">You said</p>
              <p className="text-sm text-slate-700">{transcript || "— (no speech detected) —"}</p>
            </div>
          )}

          {currentScore === 100 && (
            <div className="text-center py-2">
              <p className="text-lg font-extrabold text-emerald-700">Perfect! Every word was correct! 🌟</p>
            </div>
          )}
        </div>
      )}

      {/* ── Mistake explanations ──────────────────────────────────── */}
      {phase === "feedback" && mistakes.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-black uppercase tracking-widest text-slate-400 px-1">
            Let's learn from mistakes
          </p>
          {mistakes.map((r, i) => (
            <MistakeCard key={i} result={r} pair={pair} onRetryWord={handleRetryWord} />
          ))}
        </div>
      )}

      {/* ── Retry word panel ─────────────────────────────────────── */}
      {phase === "retry-words" && retryWord && (
        <RetryWordPanel
          word={retryWord}
          pair={pair}
          onDone={() => setPhase("feedback")}
        />
      )}

      {/* ── Action bar ───────────────────────────────────────────── */}
      {phase === "child-prompt" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="text-center">
            <p className="text-base font-extrabold text-slate-800">Your turn! 🎤</p>
            <p className="text-sm text-slate-500 mt-1">Read the highlighted line above out loud</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={startSystemReading}
              className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center gap-2"
            >
              🔊 Replay AI
            </button>
            <button
              onClick={startChildReading}
              disabled={micGranted === false}
              className="flex-2 flex-1 h-12 bg-rose-500 hover:bg-rose-600 active:scale-[.97] text-white font-bold rounded-xl shadow-lg shadow-rose-400/20 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
            >
              🎤 Start Reading
            </button>
          </div>
        </div>
      )}

      {phase === "child-reading" && (
        <button
          onClick={stopListening}
          className="w-full h-14 bg-rose-600 hover:bg-rose-700 active:scale-[.97] text-white font-extrabold rounded-2xl shadow-lg shadow-rose-600/20 transition-all flex items-center justify-center gap-2 text-lg"
        >
          ⏹️ Done Reading
        </button>
      )}

      {phase === "system-reading" && (
        <div className="bg-violet-50 border border-violet-200 rounded-2xl p-4 text-center">
          <p className="text-sm font-semibold text-violet-700">AI is reading… listen carefully 👂</p>
        </div>
      )}

      {phase === "feedback" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex gap-3">
            <button
              onClick={handleRetryPair}
              className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center gap-2"
            >
              🔁 Try Again
            </button>
            <button
              onClick={handleNext}
              className="flex-1 h-12 bg-violet-600 hover:bg-violet-700 active:scale-[.97] text-white font-bold rounded-xl shadow-lg shadow-violet-400/20 transition-all flex items-center justify-center gap-2"
            >
              {pairIndex < pairs.length - 1 ? "Next Round ▶" : "Finish 🏆"}
            </button>
          </div>
          <button
            onClick={handleReset}
            className="w-full h-10 text-sm text-slate-400 hover:text-slate-600 transition"
          >
            ↺ Start over
          </button>
        </div>
      )}

      {phase === "retry-words" && (
        <button
          onClick={() => setPhase("feedback")}
          className="w-full h-11 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition text-sm"
        >
          ← Back to results
        </button>
      )}
    </div>
  )
}
