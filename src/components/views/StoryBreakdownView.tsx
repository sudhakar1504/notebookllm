import { useState, useEffect } from "react"
import type { StoryBreakdown, BreakdownKey } from "../../types"

// ─── TTS helpers ─────────────────────────────────────────────────────────────
let _currentKey = ""
const _listeners = new Set<() => void>()
const _notify = () => _listeners.forEach(fn => fn())

function ttsSpeak(text: string, key: string) {
  window.speechSynthesis.cancel()
  if (_currentKey === key) { _currentKey = ""; _notify(); return }
  _currentKey = key; _notify()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 0.88
  u.onend = u.onerror = () => { _currentKey = ""; _notify() }
  window.speechSynthesis.speak(u)
}

function useSpeaking(key: string) {
  const [, tick] = useState(0)
  useEffect(() => {
    const fn = () => tick(n => n + 1)
    _listeners.add(fn)
    return () => { _listeners.delete(fn) }
  }, [])
  return _currentKey === key
}

// ─── Audio button ─────────────────────────────────────────────────────────────
function AudioBtn({ text, ttsKey, label }: { text: string; ttsKey: string; label?: string }) {
  const playing = useSpeaking(ttsKey)
  return (
    <button
      onClick={() => ttsSpeak(text, ttsKey)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0
        ${playing
          ? "bg-violet-100 text-violet-700 hover:bg-violet-200"
          : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
        }`}
    >
      {playing ? "⏹" : "🔊"}
      {label && <span>{playing ? "Stop" : label}</span>}
    </button>
  )
}

// ─── Card config per key ──────────────────────────────────────────────────────
const CARD_CONFIG: Record<BreakdownKey, {
  question: string
  icon: string
  bg: string
  border: string
  badge: string
  text: string
  dot: string
}> = {
  who:   { question: "Who?",   icon: "👤", bg: "bg-blue-50",   border: "border-blue-200",   badge: "bg-blue-100 text-blue-700",   text: "text-blue-800",   dot: "bg-blue-500"   },
  what:  { question: "What?",  icon: "⚡", bg: "bg-emerald-50", border: "border-emerald-200", badge: "bg-emerald-100 text-emerald-700", text: "text-emerald-800", dot: "bg-emerald-500" },
  where: { question: "Where?", icon: "📍", bg: "bg-amber-50",  border: "border-amber-200",  badge: "bg-amber-100 text-amber-700",  text: "text-amber-800",  dot: "bg-amber-500"  },
  when:  { question: "When?",  icon: "🕐", bg: "bg-violet-50", border: "border-violet-200", badge: "bg-violet-100 text-violet-700", text: "text-violet-800", dot: "bg-violet-500" },
  why:   { question: "Why?",   icon: "💡", bg: "bg-rose-50",   border: "border-rose-200",   badge: "bg-rose-100 text-rose-700",   text: "text-rose-800",   dot: "bg-rose-500"   },
  how:   { question: "How?",   icon: "⚙️", bg: "bg-cyan-50",   border: "border-cyan-200",   badge: "bg-cyan-100 text-cyan-700",   text: "text-cyan-800",   dot: "bg-cyan-500"   },
}

// ─── Single breakdown card ────────────────────────────────────────────────────
function BreakdownCard({
  breakdownId, entry, index,
}: {
  breakdownId: string
  entry: StoryBreakdown["entries"][number]
  index: number
}) {
  const [expanded, setExpanded] = useState(false)
  const c = CARD_CONFIG[entry.key]
  const ttsKey = `${breakdownId}-${entry.key}`

  return (
    <div
      className={`rounded-2xl border ${c.bg} ${c.border} overflow-hidden transition-all duration-300`}
      style={{ animationDelay: `${index * 80}ms` }}
    >
      {/* Header row */}
      <div className="flex items-center gap-3 p-4">
        {/* Icon + badge */}
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${c.badge}`}>
          {c.icon}
        </div>

        <div className="flex-1 min-w-0">
          <span className={`text-[10px] font-black uppercase tracking-widest ${c.text} opacity-70`}>
            {c.question}
          </span>
          <p className={`text-sm font-bold mt-0.5 ${c.text} leading-snug`}>{entry.answer}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <AudioBtn text={entry.answer} ttsKey={ttsKey} />
          {entry.detail && (
            <button
              onClick={() => setExpanded(e => !e)}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition
                ${expanded ? `${c.badge}` : "bg-white/70 text-slate-500 hover:bg-white"}`}
              title={expanded ? "Hide detail" : "Show detail"}
            >
              {expanded ? "▲" : "▼"}
            </button>
          )}
        </div>
      </div>

      {/* Expandable detail */}
      {expanded && entry.detail && (
        <div className={`px-4 pb-4 pt-0 border-t ${c.border}`}>
          <div className="flex items-start justify-between gap-3 pt-3">
            <p className="text-sm text-slate-600 leading-relaxed flex-1">{entry.detail}</p>
            <AudioBtn text={entry.detail} ttsKey={`${ttsKey}-detail`} />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function StoryBreakdownView({ items }: { items: StoryBreakdown[] }) {
  const [allOpen, setAllOpen] = useState(false)
  const [openIds, setOpenIds] = useState<Set<string>>(new Set([items[0]?.id]))

  // Stop TTS on unmount
  useEffect(() => () => { window.speechSynthesis.cancel() }, [])

  const toggleAll = () => {
    if (allOpen) { setOpenIds(new Set()); setAllOpen(false) }
    else { setOpenIds(new Set(items.map(i => i.id))); setAllOpen(true) }
  }

  return (
    <div className="p-4 max-w-3xl mx-auto pb-10 space-y-4">

      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <span>🔍</span> Story Breakdown
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">Understand every part of the story</p>
          </div>
          <button
            onClick={toggleAll}
            className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white text-sm font-bold rounded-xl shadow-lg shadow-purple-500/20 transition flex items-center gap-2"
          >
            {allOpen ? "⬆ Collapse All" : "⬇ Expand All"}
          </button>
        </div>

        {/* 5W1H legend */}
        <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2">
          {(Object.keys(CARD_CONFIG) as BreakdownKey[]).map(key => {
            const c = CARD_CONFIG[key]
            return (
              <div key={key} className={`rounded-xl p-2 text-center ${c.bg} border ${c.border}`}>
                <div className="text-lg mb-0.5">{c.icon}</div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${c.text}`}>{c.question}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Sections ──────────────────────────────────────────────── */}
      {items.map(item => (
        <ControlledSection
          key={item.id}
          item={item}
          isOpen={openIds.has(item.id)}
          onToggle={() => setOpenIds(prev => {
            const next = new Set(prev)
            next.has(item.id) ? next.delete(item.id) : next.add(item.id)
            return next
          })}
        />
      ))}
    </div>
  )
}

// ─── Controlled section (open state lifted) ──────────────────────────────────
function ControlledSection({
  item, isOpen, onToggle,
}: {
  item: StoryBreakdown
  isOpen: boolean
  onToggle: () => void
}) {
  const ttsExcerpt = `breakdown-excerpt-${item.id}`
  const fullSummary = item.entries.map(e => `${CARD_CONFIG[e.key].question} ${e.answer}`).join(". ")
  const ttsAll = `breakdown-all-${item.id}`

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-5 hover:bg-slate-50 transition text-left group"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center text-lg font-black shrink-0">
            {item.id}
          </div>
          <div>
            <p className="font-extrabold text-slate-800">{item.title}</p>
            <p className="text-xs text-slate-500 mt-0.5">{item.excerpt.slice(0, 72)}…</p>
          </div>
        </div>
        <span className={`text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180" : ""}`}>
          ▼
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-slate-100">
          {/* Excerpt */}
          <div className="p-5 bg-slate-50/80 border-b border-slate-100">
            <div className="flex items-start justify-between gap-3 mb-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Story Excerpt</p>
              <div className="flex gap-2">
                <AudioBtn text={item.excerpt} ttsKey={ttsExcerpt} label="Read" />
                <AudioBtn text={fullSummary} ttsKey={ttsAll} label="All Answers" />
              </div>
            </div>
            <blockquote className="text-slate-700 leading-relaxed text-sm italic border-l-4 border-purple-300 pl-4">
              {item.excerpt}
            </blockquote>
          </div>

          {/* 5W1H grid */}
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {item.entries.map((entry, i) => (
              <BreakdownCard key={entry.key} breakdownId={item.id} entry={entry} index={i} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
