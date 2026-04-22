import { useState, useEffect, useRef } from "react"
import type { SimplifyItem } from "../../types"

// ─── Syllabify ───────────────────────────────────────────────────────────────
// Simple heuristic: split at vowel-consonant-vowel boundaries.
function syllabify(raw: string): string {
  const word = raw.replace(/[^a-zA-Z]/g, "")
  if (word.length <= 3) return word || raw
  const V = "aeiouAEIOU"
  const isV = (c: string) => V.includes(c)
  const parts: string[] = []
  let chunk = ""
  for (let i = 0; i < word.length; i++) {
    chunk += word[i]
    // Split after a vowel when followed by consonant + vowel (CV boundary)
    if (
      isV(word[i]) &&
      i + 2 < word.length &&
      !isV(word[i + 1]) &&
      isV(word[i + 2]) &&
      chunk.length >= 2
    ) {
      parts.push(chunk)
      chunk = ""
    }
  }
  if (chunk) parts.push(chunk)
  return parts.length > 1 ? parts.join("·") : word
}

// ─── Shared TTS state ────────────────────────────────────────────────────────
// Tracks which text key is currently speaking so buttons sync correctly.
let currentKey = ""
const listeners = new Set<() => void>()
const notifyAll = () => listeners.forEach(fn => fn())

function speak(text: string, key: string) {
  window.speechSynthesis.cancel()
  if (currentKey === key) { currentKey = ""; notifyAll(); return }  // toggle off
  currentKey = key
  notifyAll()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 0.9
  u.onend = u.onerror = () => { currentKey = ""; notifyAll() }
  window.speechSynthesis.speak(u)
}

// ─── Speak button ────────────────────────────────────────────────────────────

function SpeakButton({ text, ttsKey, size = "sm" }: { text: string; ttsKey: string; size?: "sm" | "md" }) {
  const [, rerender] = useState(0)

  useEffect(() => {
    const update = () => rerender(n => n + 1)
    listeners.add(update)
    return () => { listeners.delete(update) }
  }, [])

  const isPlaying = currentKey === ttsKey
  const base = size === "md"
    ? "h-8 px-3 rounded-xl text-sm gap-1.5"
    : "h-7 w-7 rounded-lg text-xs"

  return (
    <button
      onClick={() => speak(text, ttsKey)}
      title={isPlaying ? "Stop" : "Listen"}
      className={`shrink-0 flex items-center justify-center transition
        ${base}
        ${isPlaying
          ? "bg-violet-100 text-violet-600 hover:bg-violet-200"
          : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
        }`}
    >
      {isPlaying ? "⏹" : "🔊"}
      {size === "md" && <span>{isPlaying ? "Stop" : "Listen"}</span>}
    </button>
  )
}

// ─── Tappable word with syllable popover ────────────────────────────────────

function TappableWord({ word, cardId, wordIdx }: { word: string; cardId: string; wordIdx: number }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const clean = word.replace(/[^a-zA-Z]/g, "")
  const punct = word.slice(clean.length)
  const syllables = syllabify(clean)
  const ttsKey = `word-${cardId}-${wordIdx}`

  // Close popover on outside click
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
    if (!open) speak(clean, ttsKey)
  }

  return (
    <span ref={ref} className="relative inline-block">
      <span
        onClick={handleTap}
        className={`cursor-pointer rounded px-0.5 transition-colors select-none
          ${open ? "bg-violet-100 text-violet-700" : "hover:bg-slate-100"}`}
      >
        {clean}
      </span>
      {punct && <span>{punct}</span>}
      {open && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50
          bg-slate-900 text-white rounded-xl px-3 py-2 shadow-xl
          flex flex-col items-center gap-1 whitespace-nowrap min-w-max">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Syllables</span>
          <span className="text-base font-bold text-violet-300">{syllables}</span>
          <span className="text-[10px] text-slate-400">{syllables.split("·").length} part{syllables.split("·").length !== 1 ? "s" : ""}</span>
          {/* tiny caret */}
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
        </span>
      )}
    </span>
  )
}

// Renders a sentence as tappable words
function TappableSentence({ text, cardId, prefix = "" }: { text: string; cardId: string; prefix?: string }) {
  const words = text.split(/\s+/).filter(Boolean)
  return (
    <span className="leading-relaxed">
      {words.map((word, i) => (
        <span key={i}>
          <TappableWord word={word} cardId={`${prefix}-${cardId}`} wordIdx={i} />
          {i < words.length - 1 && " "}
        </span>
      ))}
    </span>
  )
}

// Per-card reveal state: 0=hidden, 1=step1, 2=step2, 3=done
type CardState = 0 | 1 | 2 | 3

export function ExplainSimplyView({ items }: { items: SimplifyItem[] }) {
  const [states, setStates] = useState<Record<string, CardState>>(
    () => Object.fromEntries(items.map(item => [item.id, 0]))
  )

  const reveal = (id: string) => {
    setStates(s => ({ ...s, [id]: 1 }))
    setTimeout(() => setStates(s => ({ ...s, [id]: 2 })), 700)
    setTimeout(() => setStates(s => ({ ...s, [id]: 3 })), 1400)
  }

  const reset = (id: string) => setStates(s => ({ ...s, [id]: 0 }))

  const expandAll = () => {
    items.forEach((item, i) => {
      setTimeout(() => {
        setStates(s => ({ ...s, [item.id]: 1 }))
        setTimeout(() => setStates(s => ({ ...s, [item.id]: 2 })), 700)
        setTimeout(() => setStates(s => ({ ...s, [item.id]: 3 })), 1400)
      }, i * 300)
    })
  }

  return (
    <div className="p-4 max-w-3xl mx-auto pb-10 space-y-4">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <span>🍎</span> Explain Simply
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">Complex sentences → simple, clear language</p>
          </div>
          <button
            onClick={expandAll}
            className="px-4 py-2 bg-lime-500 hover:bg-lime-600 text-white text-sm font-bold rounded-xl shadow-lg shadow-lime-500/20 transition flex items-center gap-2"
          >
            ✨ Expand All
          </button>
        </div>

        {/* How it works */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { step: "1", icon: "✂️", label: "Break sentence", desc: "Split into small parts" },
            { step: "2", icon: "🔄", label: "Replace words", desc: "Hard → easy words" },
            { step: "3", icon: "✅", label: "Short sentences", desc: "Clear & simple result" },
          ].map(s => (
            <div key={s.step} className="bg-slate-50 rounded-xl p-3 text-center">
              <div className="text-xl mb-1">{s.icon}</div>
              <p className="text-xs font-bold text-slate-700">{s.label}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Cards */}
      {items.map(item => (
        <SimplifyCard
          key={item.id}
          item={item}
          state={states[item.id] ?? 0}
          onReveal={() => reveal(item.id)}
          onReset={() => reset(item.id)}
        />
      ))}
    </div>
  )
}

// ─── Single card ────────────────────────────────────────────────────────────

function SimplifyCard({
  item, state, onReveal, onReset,
}: {
  item: SimplifyItem
  state: CardState
  onReveal: () => void
  onReset: () => void
}) {
  const isRevealed = state > 0

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

      {/* Complex sentence */}
      <div className="p-5 border-b border-slate-100">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Complex</p>
          <SpeakButton text={item.complex} ttsKey={`complex-${item.id}`} size="md" />
        </div>
        <p className="text-lg md:text-xl font-semibold text-slate-800 leading-relaxed">
          "<TappableSentence text={item.complex} cardId={item.id} prefix="cx" />"
        </p>
        <p className="text-[10px] text-slate-400 mt-2">Tap any word to see syllables</p>
      </div>

      {/* Transformation steps — revealed progressively */}
      {isRevealed && (
        <div className="divide-y divide-slate-100">

          {/* Step 1 — Break */}
          <RevealStep
            visible={state >= 1}
            icon="✂️"
            stepNum="1"
            label="Break into parts"
            color="blue"
          >
            <div className="flex flex-col gap-2 mt-2">
              {item.parts.map((part, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 animate-fade-in"
                  style={{ animationDelay: `${i * 100}ms` }}
                >
                  <span className="mt-1 w-4 h-4 rounded-full bg-blue-100 text-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <p className="text-slate-700 text-sm">{part}</p>
                </div>
              ))}
            </div>
          </RevealStep>

          {/* Step 2 — Word swaps */}
          <RevealStep
            visible={state >= 2}
            icon="🔄"
            stepNum="2"
            label="Replace hard words"
            color="amber"
          >
            <div className="flex flex-wrap gap-2 mt-2">
              {item.swaps.map((swap, i) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5 animate-fade-in"
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <span className="text-sm font-semibold text-rose-600 line-through decoration-rose-400">
                    {swap.original}
                  </span>
                  <span className="text-slate-400 text-xs">→</span>
                  <span className="text-sm font-bold text-emerald-700">
                    {swap.simple}
                  </span>
                </div>
              ))}
            </div>
          </RevealStep>

          {/* Step 3 — Final simple sentences */}
          <RevealStep
            visible={state >= 3}
            icon="✅"
            stepNum="3"
            label="Simple version"
            color="lime"
          >
            <div className="mt-3 bg-lime-50 border border-lime-200 rounded-2xl p-4 space-y-2">
              {item.simple.map((s, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 animate-fade-in"
                  style={{ animationDelay: `${i * 120}ms` }}
                >
                  <span className="text-lime-500 text-base shrink-0">●</span>
                  <p className="text-slate-800 text-base font-medium flex-1">
                    <TappableSentence text={s} cardId={item.id} prefix={`sm${i}`} />
                  </p>
                  <SpeakButton text={s} ttsKey={`simple-${item.id}-${i}`} size="sm" />
                </div>
              ))}
            </div>

            {/* Comparison banner */}
            <ComparisonBanner complex={item.complex} simple={item.simple} />
          </RevealStep>
        </div>
      )}

      {/* CTA */}
      <div className="p-4 bg-slate-50/50">
        {!isRevealed ? (
          <button
            onClick={onReveal}
            className="w-full h-12 bg-lime-500 hover:bg-lime-600 text-white font-bold rounded-xl shadow-lg shadow-lime-500/20 transition hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 text-sm"
          >
            <span>✨</span> Explain Simply
          </button>
        ) : (
          <button
            onClick={onReset}
            className="w-full h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition flex items-center justify-center gap-2 text-sm"
          >
            ↺ Reset
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Reveal step wrapper ─────────────────────────────────────────────────────

type StepColor = "blue" | "amber" | "lime"

const STEP_COLORS: Record<StepColor, { badge: string; label: string; bg: string }> = {
  blue:  { badge: "bg-blue-100 text-blue-700",   label: "text-blue-700",   bg: "bg-blue-50/60" },
  amber: { badge: "bg-amber-100 text-amber-700",  label: "text-amber-700",  bg: "bg-amber-50/60" },
  lime:  { badge: "bg-lime-100 text-lime-700",    label: "text-lime-700",   bg: "bg-lime-50/40" },
}

function RevealStep({
  visible, icon, stepNum, label, color, children,
}: {
  visible: boolean
  icon: string
  stepNum: string
  label: string
  color: StepColor
  children: React.ReactNode
}) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (visible) {
      // tiny delay so the transition is visible after the parent mounts
      const t = setTimeout(() => setShow(true), 30)
      return () => clearTimeout(t)
    } else {
      setShow(false)
    }
  }, [visible])

  const c = STEP_COLORS[color]

  if (!visible) return null

  return (
    <div
      className={`p-5 transition-all duration-500 ${c.bg} ${
        show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
      }`}
    >
      <div className="flex items-center gap-2 mb-1">
        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${c.badge}`}>
          {icon} Step {stepNum}
        </span>
        <span className={`text-xs font-semibold ${c.label}`}>{label}</span>
      </div>
      {children}
    </div>
  )
}

// ─── Before / After comparison ───────────────────────────────────────────────

function ComparisonBanner({ complex, simple }: { complex: string; simple: string[] }) {
  const complexWords = complex.split(/\s+/).length
  const simpleWords = simple.join(" ").split(/\s+/).length
  const saved = complexWords - simpleWords

  return (
    <div className="mt-4 grid grid-cols-2 gap-3">
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-rose-400 mb-1">Before</p>
        <p className="text-2xl font-black text-rose-600">{complexWords}</p>
        <p className="text-xs text-rose-500">words</p>
      </div>
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 mb-1">After</p>
        <p className="text-2xl font-black text-emerald-600">{simpleWords}</p>
        <p className="text-xs text-emerald-500">words</p>
      </div>
      {saved > 0 && (
        <div className="col-span-2 bg-slate-100 rounded-xl py-2 text-center">
          <p className="text-sm font-semibold text-slate-600">
            🎉 <span className="text-slate-800 font-black">{saved} fewer words</span> — much easier to read!
          </p>
        </div>
      )}
    </div>
  )
}
