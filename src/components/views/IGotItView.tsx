import { useState, useEffect } from "react"
import type { IGotItData, IGotItSentence } from "../../types"

// ─── TTS ─────────────────────────────────────────────────────────────────────
let _key = ""
const _subs = new Set<() => void>()
const _pub = () => _subs.forEach(f => f())

function ttsPlay(text: string, key: string) {
  window.speechSynthesis.cancel()
  if (_key === key) { _key = ""; _pub(); return }
  _key = key; _pub()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 0.82
  u.onend = u.onerror = () => { _key = ""; _pub() }
  window.speechSynthesis.speak(u)
}

function AudioBtn({ text, ttsKey, size = "md" }: { text: string; ttsKey: string; size?: "sm" | "md" }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const fn = () => tick(n => n + 1)
    _subs.add(fn)
    return () => { _subs.delete(fn) }
  }, [])
  const on = _key === ttsKey
  const sz = size === "sm" ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm"
  return (
    <button
      onClick={e => { e.stopPropagation(); ttsPlay(text, ttsKey) }}
      title={on ? "Stop" : "Listen"}
      className={`shrink-0 ${sz} rounded-xl flex items-center justify-center transition
        ${on ? "bg-emerald-100 text-emerald-600 hover:bg-emerald-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
    >
      {on ? "⏹" : "🔊"}
    </button>
  )
}

// ─── Phase types ──────────────────────────────────────────────────────────────
type Phase =
  | "reading"       // child reads the sentence
  | "responded"     // child said Not Yet — show help
  | "checking"      // child said I Got It — show quick check
  | "check-wrong"   // child answered the check incorrectly
  | "done"          // check passed (or gave up after retry)

interface ItemState {
  phase: Phase
  notYetCount: number        // how many times "Not Yet" was pressed
  checkAnswer: number | null // index chosen during check
  selfReportCorrect: boolean // did the child pass the check?
}

function makeInitial(): ItemState {
  return { phase: "reading", notYetCount: 0, checkAnswer: null, selfReportCorrect: false }
}

// ─── Progress dots ────────────────────────────────────────────────────────────
function ProgressDots({ total, current, states }: { total: number; current: number; states: ItemState[] }) {
  return (
    <div className="flex gap-1.5 mt-3">
      {Array.from({ length: total }, (_, i) => {
        const s = states[i]
        const isDone = s?.phase === "done"
        const isCurrent = i === current
        return (
          <div
            key={i}
            className={`h-2 flex-1 rounded-full transition-all duration-300 ${
              isDone
                ? s.selfReportCorrect ? "bg-emerald-500" : "bg-amber-400"
                : isCurrent ? "bg-emerald-400 animate-pulse"
                : "bg-slate-200"
            }`}
          />
        )
      })}
    </div>
  )
}

// ─── One sentence card ────────────────────────────────────────────────────────
function SentenceCard({
  item,
  index,
  itemState,
  onGotIt,
  onNotYet,
  onCheckAnswer,
  onTryAgain,
  onNext,
}: {
  item: IGotItSentence
  index: number
  itemState: ItemState
  onGotIt: () => void
  onNotYet: () => void
  onCheckAnswer: (idx: number) => void
  onTryAgain: () => void
  onNext: () => void
}) {
  const { phase, notYetCount, checkAnswer } = itemState

  return (
    <div className="space-y-4">

      {/* ── Sentence panel ───────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-start gap-3 p-5">
          <span className="mt-0.5 shrink-0 w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-black">
            {index + 1}
          </span>
          <p className="flex-1 text-lg font-semibold text-slate-800 leading-relaxed">
            {item.sentence}
          </p>
          <AudioBtn text={item.sentence} ttsKey={`ig-sentence-${item.id}`} />
        </div>

        {/* ── Reading phase: main action buttons ───────────────── */}
        {phase === "reading" && (
          <div className="px-5 pb-5 flex gap-3">
            <button
              onClick={onGotIt}
              className="flex-1 h-14 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-400/30 transition-all flex items-center justify-center gap-2 text-base"
            >
              👍 I Got It!
            </button>
            <button
              onClick={onNotYet}
              className="flex-1 h-14 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 font-bold rounded-2xl transition-all flex items-center justify-center gap-2 text-base border-2 border-slate-200"
            >
              🤔 Not Yet
            </button>
          </div>
        )}
      </div>

      {/* ── Not Yet: help panel ───────────────────────────────────── */}
      {(phase === "responded" || phase === "check-wrong") && (
        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl overflow-hidden">
          <div className="px-5 pt-4 pb-2">
            <p className="text-xs font-black uppercase tracking-widest text-amber-600 mb-2">
              {phase === "check-wrong" ? "Almost there! 🙂 Let's try once more" : "No problem! Let's try again 😊"}
            </p>

            {/* Simpler version */}
            <div className="flex items-start gap-3 mb-3 bg-white rounded-xl p-3 border border-amber-100">
              <span className="text-xl">🍎</span>
              <div className="flex-1">
                <p className="text-xs font-bold text-amber-700 mb-0.5">In simpler words:</p>
                <p className="text-sm text-slate-700 leading-relaxed">{item.simpleVersion}</p>
              </div>
              <AudioBtn text={item.simpleVersion} ttsKey={`ig-simple-${item.id}`} size="sm" />
            </div>

            {/* Hint (shown after 2nd Not Yet or after wrong check) */}
            {(notYetCount >= 2 || phase === "check-wrong") && (
              <div className="flex items-start gap-3 mb-3 bg-white rounded-xl p-3 border border-amber-100">
                <span className="text-xl">💡</span>
                <div className="flex-1">
                  <p className="text-xs font-bold text-amber-700 mb-0.5">Hint:</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{item.hint}</p>
                </div>
                <AudioBtn text={item.hint} ttsKey={`ig-hint-${item.id}`} size="sm" />
              </div>
            )}
          </div>

          {/* Re-listen + I Got It Now */}
          <div className="px-5 pb-5 flex gap-3">
            <button
              onClick={() => ttsPlay(item.sentence, `ig-sentence-${item.id}-replay`)}
              className="h-12 px-5 bg-amber-100 hover:bg-amber-200 active:scale-95 text-amber-700 font-bold rounded-xl transition-all flex items-center gap-2 text-sm border-2 border-amber-200"
            >
              🔁 Listen Again
            </button>
            <button
              onClick={onTryAgain}
              className="flex-1 h-12 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-bold rounded-xl shadow-md shadow-emerald-400/20 transition-all flex items-center justify-center gap-2 text-sm"
            >
              👍 I Got It Now!
            </button>
          </div>
        </div>
      )}

      {/* ── Quick check panel ─────────────────────────────────────── */}
      {phase === "checking" && (
        <div className="bg-indigo-50 border-2 border-indigo-200 rounded-2xl overflow-hidden">
          <div className="px-5 pt-4 pb-2">
            <p className="text-xs font-black uppercase tracking-widest text-indigo-500 mb-1">Quick check ✅</p>
            <p className="text-base font-bold text-slate-800 mb-4">{item.checkQuestion}</p>
            <div className="space-y-2.5">
              {item.checkOptions.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => onCheckAnswer(idx)}
                  className={`w-full text-left px-4 py-3 rounded-xl font-semibold text-sm transition-all active:scale-[0.98] border-2
                    ${checkAnswer === null
                      ? "bg-white border-indigo-100 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                      : checkAnswer === idx && idx === item.checkCorrectIndex
                        ? "bg-emerald-100 border-emerald-400 text-emerald-800"
                        : checkAnswer === idx && idx !== item.checkCorrectIndex
                          ? "bg-rose-100 border-rose-400 text-rose-800"
                          : idx === item.checkCorrectIndex
                            ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                            : "bg-white border-slate-200 text-slate-400"
                    }`}
                >
                  <span className="mr-2 text-base">
                    {checkAnswer !== null
                      ? idx === item.checkCorrectIndex ? "✅" : checkAnswer === idx ? "❌" : "○"
                      : "○"}
                  </span>
                  {opt}
                </button>
              ))}
            </div>
          </div>
          <div className="px-5 pb-4 pt-1">
            {checkAnswer !== null && checkAnswer === item.checkCorrectIndex && (
              <button
                onClick={onNext}
                className="w-full h-12 mt-3 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-bold rounded-xl shadow-md shadow-emerald-400/20 transition-all flex items-center justify-center gap-2"
              >
                🎉 Great! Next →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Completion screen ────────────────────────────────────────────────────────
function CompletionScreen({
  states,
  total,
  onReset,
}: {
  states: ItemState[]
  total: number
  onReset: () => void
}) {
  const firstTryCorrect = states.filter(s => s.selfReportCorrect && s.notYetCount === 0).length
  const withHelp        = states.filter(s => s.selfReportCorrect && s.notYetCount > 0).length
  const pct = Math.round((states.filter(s => s.selfReportCorrect).length / total) * 100)

  const emoji = pct === 100 ? "🌟" : pct >= 70 ? "🎉" : "💪"
  const msg   = pct === 100
    ? "Perfect! You understood everything!"
    : pct >= 70
    ? "Great effort! You understood most of it."
    : "Good try! Reading again will help a lot."

  return (
    <div className="max-w-lg mx-auto p-4 pb-10 space-y-4">
      <div className="bg-white rounded-2xl border-2 border-emerald-200 p-7 text-center shadow-md">
        <div className="text-6xl mb-3">{emoji}</div>
        <h2 className="text-2xl font-extrabold text-slate-800 mb-1">{msg}</h2>
        <p className="text-slate-500 text-sm">You checked {total} sentences</p>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
            <p className="text-2xl font-black text-emerald-600">{firstTryCorrect}</p>
            <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">First try ⚡</p>
          </div>
          <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
            <p className="text-2xl font-black text-amber-600">{withHelp}</p>
            <p className="text-[11px] font-semibold text-amber-700 mt-0.5">With help 🍎</p>
          </div>
          <div className="bg-indigo-50 rounded-xl p-3 border border-indigo-200">
            <p className="text-2xl font-black text-indigo-600">{pct}%</p>
            <p className="text-[11px] font-semibold text-indigo-700 mt-0.5">Score 🎯</p>
          </div>
        </div>
      </div>

      <button
        onClick={onReset}
        className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow transition"
      >
        🔄 Try Again
      </button>
    </div>
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function IGotItView({ data }: { data: IGotItData }) {
  const { items } = data
  const [index, setIndex] = useState(0)
  const [states, setStates] = useState<ItemState[]>(() => items.map(makeInitial))
  const [allDone, setAllDone] = useState(false)

  useEffect(() => () => { window.speechSynthesis.cancel() }, [])

  const item      = items[index]
  const itemState = states[index]

  function patch(partial: Partial<ItemState>) {
    setStates(prev => prev.map((s, i) => i === index ? { ...s, ...partial } : s))
  }

  function handleGotIt() {
    patch({ phase: "checking", checkAnswer: null })
  }

  function handleNotYet() {
    patch({ phase: "responded", notYetCount: itemState.notYetCount + 1 })
  }

  function handleTryAgain() {
    patch({ phase: "checking", checkAnswer: null })
  }

  function handleCheckAnswer(idx: number) {
    if (itemState.checkAnswer !== null) return  // already answered
    const correct = idx === item.checkCorrectIndex
    if (correct) {
      patch({ checkAnswer: idx, selfReportCorrect: true })
      // auto-advance will be triggered by user pressing "Great! Next"
    } else {
      patch({ checkAnswer: idx, phase: "check-wrong" })
      // give a moment then reset to help panel
      setTimeout(() => {
        setStates(prev => prev.map((s, i) =>
          i === index ? { ...s, phase: "responded", checkAnswer: null } : s
        ))
      }, 1800)
    }
  }

  function handleNext() {
    window.speechSynthesis.cancel()
    if (index < items.length - 1) {
      setIndex(i => i + 1)
    } else {
      setAllDone(true)
    }
  }

  function handleReset() {
    setIndex(0)
    setStates(items.map(makeInitial))
    setAllDone(false)
    window.speechSynthesis.cancel()
  }

  if (allDone) {
    return <CompletionScreen states={states} total={items.length} onReset={handleReset} />
  }

  return (
    <div className="p-4 max-w-2xl mx-auto pb-10 space-y-4">

      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center text-3xl shrink-0">👍</div>
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-800">I Got It!</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Read each sentence, then tell us — did you understand it?
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs font-semibold text-slate-400">Sentence</p>
            <p className="text-lg font-extrabold text-slate-700 tabular-nums">
              {index + 1}<span className="text-slate-400 font-normal text-sm"> / {items.length}</span>
            </p>
          </div>
        </div>
        <ProgressDots total={items.length} current={index} states={states} />
      </div>

      {/* ── Legend ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
          <span className="text-2xl">👍</span>
          <div>
            <p className="text-sm font-bold text-emerald-700">I Got It!</p>
            <p className="text-[10px] text-emerald-600">I understand this sentence</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          <span className="text-2xl">🤔</span>
          <div>
            <p className="text-sm font-bold text-slate-600">Not Yet</p>
            <p className="text-[10px] text-slate-500">I need more help</p>
          </div>
        </div>
      </div>

      {/* ── Active sentence card ──────────────────────────────────── */}
      <SentenceCard
        item={item}
        index={index}
        itemState={itemState}
        onGotIt={handleGotIt}
        onNotYet={handleNotYet}
        onCheckAnswer={handleCheckAnswer}
        onTryAgain={handleTryAgain}
        onNext={handleNext}
      />

      {/* ── Skip / reset footer ───────────────────────────────────── */}
      <div className="flex gap-3 pt-1">
        <button
          onClick={handleReset}
          className="flex-1 h-10 bg-slate-100 hover:bg-slate-200 text-slate-500 font-semibold rounded-xl text-sm transition"
        >
          ↺ Start Over
        </button>
        {itemState.phase !== "reading" && itemState.phase !== "checking" && (
          <button
            onClick={handleNext}
            className="flex-1 h-10 bg-slate-200 hover:bg-slate-300 text-slate-600 font-semibold rounded-xl text-sm transition"
          >
            Skip →
          </button>
        )}
      </div>
    </div>
  )
}
