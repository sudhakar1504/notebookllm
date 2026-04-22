import { useState, useEffect, useRef, useCallback } from "react"
import type { RepeatSentence } from "../../types"

// ─── Constants ───────────────────────────────────────────────────────────────
const MAX_ATTEMPTS = 4

// ─── Syllabify ───────────────────────────────────────────────────────────────
function syllabify(raw: string): string {
  const word = raw.replace(/[^a-zA-Z]/g, "")
  if (word.length <= 3) return word || raw
  const V = "aeiouAEIOU"
  const isV = (c: string) => V.includes(c)
  const parts: string[] = []
  let chunk = ""
  for (let i = 0; i < word.length; i++) {
    chunk += word[i]
    if (isV(word[i]) && i + 2 < word.length && !isV(word[i + 1]) && isV(word[i + 2]) && chunk.length >= 2) {
      parts.push(chunk); chunk = ""
    }
  }
  if (chunk) parts.push(chunk)
  return parts.length > 1 ? parts.join("·") : word
}

// ─── Normalise word for comparison ───────────────────────────────────────────
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "")

// ─── Phases ──────────────────────────────────────────────────────────────────
type Phase = "idle" | "ai-speaking" | "user-prompt" | "user-speaking" | "fail" | "success" | "give-up"

// ─── Word comparison result ───────────────────────────────────────────────────
interface WordResult { word: string; ok: boolean; spoken: string }

// ─── Tappable word with syllable popover ────────────────────────────────────
function TappableWord({
  word, highlight, dim,
}: {
  word: string
  highlight?: "active" | "ok" | "err" | "focus"
  dim?: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const clean = word.replace(/[^a-zA-Z]/g, "")
  const punct = word.slice(clean.length)
  const sylText = syllabify(clean)
  const partCount = sylText.split("·").length

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [open])

  const handleTap = () => {
    setOpen(o => !o)
    if (!open && clean) {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(clean)
      u.rate = 0.8
      window.speechSynthesis.speak(u)
    }
  }

  let cls = "cursor-pointer rounded px-1 py-0.5 transition-all duration-150 select-none font-semibold "
  if (highlight === "active") cls += "bg-rose-400 text-white scale-110 shadow-md "
  else if (highlight === "ok")    cls += "bg-emerald-100 text-emerald-800 "
  else if (highlight === "err")   cls += "bg-rose-100 text-rose-700 ring-2 ring-rose-400 "
  else if (highlight === "focus") cls += "bg-amber-200 text-amber-900 ring-2 ring-amber-400 animate-pulse "
  else if (dim)                   cls += "text-slate-400 "
  else                            cls += "text-slate-800 hover:bg-slate-100 "

  return (
    <span ref={ref} className="relative inline-block">
      <span onClick={handleTap} className={cls}>{clean}</span>
      {punct && <span className="text-slate-600">{punct}</span>}
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50
          bg-slate-900 text-white rounded-xl px-3 py-2 shadow-2xl
          flex flex-col items-center gap-0.5 whitespace-nowrap min-w-max pointer-events-none">
          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Syllables</span>
          <span className="text-base font-bold text-violet-300">{sylText}</span>
          <span className="text-[9px] text-slate-400">{partCount} part{partCount !== 1 ? "s" : ""} · tap to hear</span>
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
        </span>
      )}
    </span>
  )
}

// ─── Voice signal bars ────────────────────────────────────────────────────────
function VoiceSignal({ bars, level }: { bars: number[]; level: number }) {
  const col = level > 0.6 ? "bg-emerald-400" : level > 0.3 ? "bg-rose-400" : "bg-rose-300"
  return (
    <div className="bg-slate-900 rounded-2xl border border-slate-700 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Listening</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Level</span>
          <div className="w-20 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-75 ${col}`} style={{ width: `${level * 100}%` }} />
          </div>
        </div>
      </div>
      <div className="flex items-center justify-center gap-1 h-14">
        {bars.map((h, i) => (
          <div key={i} className="w-2 rounded-full bg-rose-400 transition-all duration-75" style={{ height: `${h}px` }} />
        ))}
      </div>
    </div>
  )
}

// ─── Attempt dots ─────────────────────────────────────────────────────────────
function AttemptDots({ attempt, max }: { attempt: number; max: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: max }).map((_, i) => (
        <span
          key={i}
          className={`w-3 h-3 rounded-full transition-all ${
            i < attempt
              ? "bg-rose-500 scale-110"
              : "bg-slate-200"
          }`}
        />
      ))}
    </div>
  )
}

// ─── Main component ──────────────────────────────────────────────────────────
export function RepeatUntilView({ sentences }: { sentences: RepeatSentence[] }) {
  const [index, setIndex]             = useState(0)
  const [phase, setPhase]             = useState<Phase>("idle")
  const [attempt, setAttempt]         = useState(0)         // 0-based
  const [activeWordIdx, setActiveWordIdx] = useState(-1)
  const [micGranted, setMicGranted]   = useState<boolean | null>(null)
  const [micError, setMicError]       = useState<string | null>(null)
  const [transcript, setTranscript]   = useState("")
  const [interim, setInterim]         = useState("")
  const [wordResults, setWordResults] = useState<WordResult[]>([])
  const [bars, setBars]               = useState<number[]>(Array(14).fill(4))
  const [audioLevel, setAudioLevel]   = useState(0)
  const [totalCorrect, setTotalCorrect] = useState(0)

  const synth       = useRef(window.speechSynthesis)
  const recRef      = useRef<any>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const streamRef   = useRef<MediaStream | null>(null)
  const animRef     = useRef(0)
  const txRef       = useRef("")
  const sentenceRef = useRef(sentences[index])

  const sentence = sentences[index]

  useEffect(() => { sentenceRef.current = sentences[index] }, [sentences, index])
  useEffect(() => { txRef.current = transcript }, [transcript])
  useEffect(() => {
    checkMic()
    return () => { synth.current.cancel(); cleanupAudio() }
  }, [])

  // ── Mic ──────────────────────────────────────────────────────────
  const checkMic = async () => {
    try {
      const p = await navigator.permissions.query({ name: "microphone" as PermissionName })
      setMicGranted(p.state === "granted")
      p.addEventListener("change", () => setMicGranted(p.state === "granted"))
    } catch { /* probe on first use */ }
  }

  const requestMic = async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream; setMicGranted(true); setMicError(null)
      setupAnalyser(stream); return true
    } catch (e: any) { setMicGranted(false); setMicError(e.message ?? "Denied"); return false }
  }

  // ── Audio analyser ───────────────────────────────────────────────
  const setupAnalyser = (stream: MediaStream) => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
    const ctx = audioCtxRef.current
    if (ctx.state === "suspended") ctx.resume()
    const an = ctx.createAnalyser(); an.fftSize = 128
    ctx.createMediaStreamSource(stream).connect(an)
    analyserRef.current = an
  }

  const cleanupAudio = () => {
    cancelAnimationFrame(animRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null; analyserRef.current = null
    setBars(Array(14).fill(4)); setAudioLevel(0)
  }

  const animateBars = useCallback(() => {
    if (!analyserRef.current) return
    const data = new Uint8Array(analyserRef.current.frequencyBinCount)
    analyserRef.current.getByteFrequencyData(data)
    const step = Math.floor(data.length / 14)
    setBars(Array.from({ length: 14 }, (_, i) => Math.max(4, Math.round((data[i * step] / 255) * 52 + Math.random() * 4))))
    let s = 0; data.forEach(v => { s += (v / 255) ** 2 })
    setAudioLevel(Math.min(1, Math.sqrt(s / data.length) * 4))
    animRef.current = requestAnimationFrame(animateBars)
  }, [])

  // ── TTS ──────────────────────────────────────────────────────────
  const speakSentence = useCallback((slow = false) => {
    if (!sentence) return
    synth.current.cancel()
    setPhase("ai-speaking"); setActiveWordIdx(-1)

    const u = new SpeechSynthesisUtterance(sentence.sentence)
    u.rate = slow ? 0.6 : 0.85

    const ranges: { start: number; end: number }[] = []
    let from = 0
    for (const w of sentence.words) {
      const s = sentence.sentence.indexOf(w, from)
      if (s !== -1) { ranges.push({ start: s, end: s + w.length - 1 }); from = s + w.length }
    }

    u.onboundary = (e) => {
      if (e.name !== "word") return
      const idx = ranges.findIndex(r => e.charIndex >= r.start && e.charIndex <= r.end + 1)
      setActiveWordIdx(idx !== -1 ? idx : ranges.findIndex(r => r.start >= e.charIndex))
    }
    u.onend = u.onerror = () => { setActiveWordIdx(-1); setPhase("user-prompt") }
    synth.current.speak(u)
  }, [sentence])

  // Speak just the focus word with emphasis
  const speakWord = (word: string) => {
    synth.current.cancel()
    const u = new SpeechSynthesisUtterance(word)
    u.rate = 0.7; u.pitch = 1.1
    synth.current.speak(u)
  }

  // ── Speech recognition ───────────────────────────────────────────
  const startListening = useCallback(async () => {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) { setMicError("Speech recognition needs Chrome or Edge."); return }
    if (!streamRef.current) { const ok = await requestMic(); if (!ok) return }
    else if (!analyserRef.current) setupAnalyser(streamRef.current)

    setPhase("user-speaking"); setTranscript(""); setInterim("")
    txRef.current = ""; animateBars()

    const rec = new SR()
    rec.continuous = false; rec.interimResults = true; rec.lang = "en-US"
    recRef.current = rec

    rec.onresult = (e: any) => {
      let fin = "", int = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) fin += e.results[i][0].transcript + " "
        else int += e.results[i][0].transcript
      }
      if (fin) { setTranscript(t => (t + " " + fin).trim()); txRef.current = (txRef.current + " " + fin).trim() }
      setInterim(int)
    }

    const done = () => {
      cancelAnimationFrame(animRef.current); setBars(Array(14).fill(4)); setAudioLevel(0); setInterim("")
      evaluate()
    }
    rec.onend = done
    rec.onerror = (e: any) => {
      cancelAnimationFrame(animRef.current); setBars(Array(14).fill(4)); setAudioLevel(0); setInterim("")
      if (e.error === "not-allowed") { setMicGranted(false); setMicError("Microphone denied."); setPhase("user-prompt") }
      else if (e.error === "no-speech") evaluate()
      else { setMicError(e.error); setPhase("user-prompt") }
    }
    rec.start()
  }, [animateBars])

  const stopListening = () => recRef.current?.stop()

  // ── Evaluate ──────────────────────────────────────────────────────
  const evaluate = useCallback(() => {
    const cur = sentenceRef.current
    const spoken = txRef.current
    const spokenWords = spoken.trim().split(/\s+/).filter(Boolean)
    const results: WordResult[] = cur.words.map((word, i) => ({
      word,
      ok: norm(word) === norm(spokenWords[i] ?? ""),
      spoken: spokenWords[i] ?? "",
    }))
    setWordResults(results)

    const allOk = results.every(r => r.ok)
    const nextAttempt = attempt + 1
    setAttempt(nextAttempt)

    if (allOk) {
      setTotalCorrect(c => c + 1)
      setPhase("success")
    } else if (nextAttempt >= MAX_ATTEMPTS) {
      setPhase("give-up")
    } else {
      setPhase("fail")
    }
  }, [attempt])

  // ── Navigation ────────────────────────────────────────────────────
  const resetSentence = useCallback(() => {
    synth.current.cancel(); recRef.current?.abort()
    cancelAnimationFrame(animRef.current); setBars(Array(14).fill(4)); setAudioLevel(0)
    setPhase("idle"); setAttempt(0); setActiveWordIdx(-1)
    setTranscript(""); setInterim(""); setWordResults([])
  }, [])

  const goNext = () => {
    if (index < sentences.length - 1) { setIndex(i => i + 1); resetSentence() }
  }

  // ── Derived feedback ─────────────────────────────────────────────
  const firstWrong = wordResults.find(r => !r.ok)
  const wrongCount = wordResults.filter(r => !r.ok).length

  const feedbackMessage = () => {
    if (!firstWrong) return ""
    const a = attempt  // already incremented
    if (a === 1) return `Almost! You missed "${firstWrong.word}". Give it another try!`
    if (a === 2) return `Focus on saying "${firstWrong.word}". Listen carefully and repeat.`
    return `One more time! Say the full sentence slowly.`
  }

  const isLast = index === sentences.length - 1
  const progress = ((index) / sentences.length) * 100

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div className="p-4 max-w-3xl mx-auto pb-10 space-y-4">

      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <span>🎯</span> Repeat Until You Get It
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">Read → Try → Fix → Repeat → Next</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-500 tabular-nums">{index + 1} / {sentences.length}</p>
            <p className="text-[10px] text-emerald-600 font-bold mt-0.5">{totalCorrect} ✓ correct</p>
          </div>
        </div>
        {/* Progress */}
        <div className="mt-3 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-rose-500 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* ── Mic status ──────────────────────────────────────────── */}
      <MicBadge granted={micGranted} error={micError} onRequest={requestMic} />

      {/* ── Attempt tracker ─────────────────────────────────────── */}
      {phase !== "idle" && (
        <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Attempt</p>
            <p className="text-base font-extrabold text-slate-700 mt-0.5">
              {attempt} <span className="text-slate-400 font-normal">of {MAX_ATTEMPTS}</span>
            </p>
          </div>
          <AttemptDots attempt={attempt} max={MAX_ATTEMPTS} />
        </div>
      )}

      {/* ── Sentence display ─────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Sentence {index + 1}</p>
          <div className="flex gap-2">
            <button
              onClick={() => speakSentence(false)}
              title="Listen normal"
              className="h-8 px-3 bg-slate-100 hover:bg-rose-100 hover:text-rose-600 text-slate-500 rounded-xl text-sm font-semibold transition flex items-center gap-1"
            >
              🔊 Listen
            </button>
            <button
              onClick={() => speakSentence(true)}
              title="Listen slowly"
              className="h-8 px-3 bg-slate-100 hover:bg-amber-100 hover:text-amber-700 text-slate-500 rounded-xl text-sm font-semibold transition flex items-center gap-1"
            >
              🐢 Slow
            </button>
          </div>
        </div>

        {/* Words — tappable + highlight */}
        <div className="flex flex-wrap gap-x-1 gap-y-2 text-2xl md:text-3xl leading-relaxed">
          {sentence.words.map((word, i) => {
            let hl: "active" | "ok" | "err" | "focus" | undefined
            if (phase === "ai-speaking" && i === activeWordIdx) hl = "active"
            else if ((phase === "fail" || phase === "give-up") && wordResults[i]) {
              hl = wordResults[i].ok ? "ok" : "err"
            } else if (phase === "fail" && word === sentence.focusWord && wordResults[i] && !wordResults[i].ok) {
              hl = "focus"
            } else if (phase === "success" && wordResults[i]) {
              hl = "ok"
            }
            return (
              <TappableWord
                key={i}
                word={word}
                highlight={hl}
                dim={phase === "ai-speaking" && i > activeWordIdx && activeWordIdx !== -1}
              />
            )
          })}
        </div>
        <p className="text-[10px] text-slate-400 mt-3">Tap any word to hear it and see syllables</p>
      </div>

      {/* ── Voice signal ─────────────────────────────────────────── */}
      {phase === "user-speaking" && <VoiceSignal bars={bars} level={audioLevel} />}

      {/* ── Live transcript ──────────────────────────────────────── */}
      {phase === "user-speaking" && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-rose-400 mb-2">I heard…</p>
          <p className="text-lg text-slate-700 min-h-[28px]">
            {transcript}
            {interim && <span className="text-slate-400 italic"> {interim}</span>}
            {!transcript && !interim && <span className="text-slate-400">Listening…</span>}
          </p>
        </div>
      )}

      {/* ── Failure feedback ─────────────────────────────────────── */}
      {phase === "fail" && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl">❌</span>
            <div className="flex-1">
              <p className="font-bold text-rose-700">{feedbackMessage()}</p>
              {firstWrong && (
                <p className="text-sm text-rose-600 mt-1">
                  {wrongCount === 1
                    ? `You said "${firstWrong.spoken || "nothing"}" — it should be "${firstWrong.word}"`
                    : `${wrongCount} words need fixing`}
                </p>
              )}
            </div>
          </div>

          {/* Word-by-word diff */}
          <div className="flex flex-wrap gap-2">
            {wordResults.map((r, i) => (
              <span
                key={i}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm font-semibold ${
                  r.ok ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                }`}
              >
                {r.ok ? "✓" : "✗"} {r.word}
              </span>
            ))}
          </div>

          {/* Focus word callout */}
          {firstWrong && (
            <button
              onClick={() => speakWord(firstWrong.word)}
              className="w-full flex items-center justify-between bg-white border-2 border-amber-300 rounded-xl px-4 py-3 hover:bg-amber-50 transition group"
            >
              <div className="text-left">
                <p className="text-[10px] font-bold uppercase tracking-widest text-amber-500">Focus word</p>
                <p className="text-xl font-black text-amber-700 mt-0.5">{firstWrong.word}</p>
                <p className="text-xs text-amber-600">{syllabify(firstWrong.word.replace(/[^a-zA-Z]/g, ""))}</p>
              </div>
              <span className="text-2xl group-hover:scale-110 transition-transform">🔊</span>
            </button>
          )}
        </div>
      )}

      {/* ── Success panel ──────────────────────────────────────────── */}
      {phase === "success" && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-2">
          <div className="text-4xl">🌟</div>
          <p className="text-xl font-extrabold text-emerald-700">
            {attempt === 1 ? "Perfect first try!" : "You got it!"}
          </p>
          <p className="text-sm text-emerald-600">
            {attempt === 1 ? "Amazing! You said it correctly on the first attempt." : `You got it in ${attempt} attempt${attempt > 1 ? "s" : ""}. Great job!`}
          </p>
          {transcript && (
            <p className="text-sm text-slate-500 bg-white/70 rounded-xl px-3 py-2 mt-2">
              You said: <em>"{transcript}"</em>
            </p>
          )}
        </div>
      )}

      {/* ── Give-up panel ──────────────────────────────────────────── */}
      {phase === "give-up" && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-2xl">💪</span>
            <div>
              <p className="font-bold text-amber-700">Great effort! Let's look at the answer.</p>
              <p className="text-sm text-amber-600 mt-0.5">Practice makes perfect — you'll get it next time!</p>
            </div>
          </div>
          <div className="bg-white border border-amber-200 rounded-xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-2">Correct sentence</p>
            <p className="text-xl font-bold text-slate-800">{sentence.sentence}</p>
          </div>
          {/* Word diff */}
          <div className="flex flex-wrap gap-2">
            {wordResults.map((r, i) => (
              <span key={i} className={`px-2.5 py-1 rounded-full text-sm font-semibold ${r.ok ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                {r.ok ? "✓" : "✗"} {r.word}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Action buttons ──────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <ActionBar
          phase={phase}
          micGranted={micGranted}
          isLast={isLast}
          attempt={attempt}
          maxAttempts={MAX_ATTEMPTS}
          onListen={() => speakSentence(false)}
          onSpeak={startListening}
          onStop={stopListening}
          onRetry={() => { setPhase("user-prompt"); setTranscript(""); setInterim("") }}
          onNext={goNext}
          onReset={resetSentence}
        />
      </div>
    </div>
  )
}

// ─── Mic badge ────────────────────────────────────────────────────────────────
function MicBadge({ granted, error, onRequest }: { granted: boolean | null; error: string | null; onRequest: () => void }) {
  if (granted === true && !error) {
    return (
      <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2">
        <span>🎙️</span>
        <p className="flex-1 text-sm font-semibold text-emerald-700">Microphone ready</p>
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
      </div>
    )
  }
  if (granted === false || error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span>🚫</span>
          <div>
            <p className="text-sm font-semibold text-rose-700">Microphone blocked</p>
            {error && <p className="text-xs text-rose-500 mt-0.5">{error}</p>}
          </div>
        </div>
        <button onClick={onRequest} className="shrink-0 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition">
          Grant Access
        </button>
      </div>
    )
  }
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span>🎤</span>
        <div>
          <p className="text-sm font-semibold text-amber-700">Microphone needed</p>
          <p className="text-xs text-amber-600 mt-0.5">Allow access to use this feature</p>
        </div>
      </div>
      <button onClick={onRequest} className="shrink-0 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg transition">
        Allow Mic
      </button>
    </div>
  )
}

// ─── Action bar ───────────────────────────────────────────────────────────────
function ActionBar({
  phase, micGranted, isLast, attempt, maxAttempts,
  onListen, onSpeak, onStop, onRetry, onNext, onReset,
}: {
  phase: Phase
  micGranted: boolean | null
  isLast: boolean
  attempt: number
  maxAttempts: number
  onListen: () => void
  onSpeak: () => void
  onStop: () => void
  onRetry: () => void
  onNext: () => void
  onReset: () => void
}) {
  if (phase === "idle") {
    return (
      <button
        onClick={onListen}
        className="w-full h-12 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl shadow-lg shadow-rose-500/20 transition flex items-center justify-center gap-2"
      >
        🔊 Start — Listen First
      </button>
    )
  }

  if (phase === "ai-speaking") {
    return (
      <div className="flex items-center justify-center gap-3 py-1">
        {[0, 1, 2].map(i => (
          <div key={i} className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
        ))}
        <p className="text-slate-600 font-semibold">AI is reading…</p>
      </div>
    )
  }

  if (phase === "user-prompt") {
    return (
      <div className="space-y-3">
        <div className="text-center">
          <p className="font-bold text-slate-700">Your turn! 🎤 Repeat the sentence</p>
          <p className="text-sm text-slate-500 mt-0.5">
            {attempt > 0 ? `Attempt ${attempt + 1} of ${maxAttempts}` : "Say it exactly as you heard it"}
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onListen} className="flex-1 h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center gap-2">
            🔊 Replay
          </button>
          <button
            onClick={onSpeak}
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

  if (phase === "fail") {
    return (
      <div className="space-y-3">
        <button
          onClick={onRetry}
          disabled={micGranted === false}
          className="w-full h-12 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl shadow-lg shadow-rose-500/20 transition disabled:opacity-40 flex items-center justify-center gap-2"
        >
          🔄 Try Again
        </button>
        <div className="flex gap-3">
          <button onClick={onListen} className="flex-1 h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition flex items-center justify-center gap-2 text-sm">
            🔊 Hear Again
          </button>
          <button onClick={onReset} className="flex-1 h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition flex items-center justify-center gap-2 text-sm">
            ↺ Reset
          </button>
        </div>
      </div>
    )
  }

  if (phase === "success") {
    return (
      <div className="space-y-3">
        {!isLast ? (
          <button
            onClick={onNext}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2"
          >
            Next Sentence ▶
          </button>
        ) : (
          <div className="text-center py-2">
            <p className="text-lg font-extrabold text-emerald-600">🎉 All done! Amazing work!</p>
          </div>
        )}
        <button onClick={onReset} className="w-full h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition flex items-center justify-center gap-2 text-sm">
          ↺ Practice Again
        </button>
      </div>
    )
  }

  // give-up
  return (
    <div className="space-y-3">
      <button
        onClick={onRetry}
        disabled={micGranted === false}
        className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl shadow-lg shadow-amber-500/20 transition disabled:opacity-40 flex items-center justify-center gap-2"
      >
        🎤 Try One More Time
      </button>
      {!isLast && (
        <button
          onClick={onNext}
          className="w-full h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition flex items-center justify-center gap-2 text-sm"
        >
          Skip → Next Sentence
        </button>
      )}
    </div>
  )
}
