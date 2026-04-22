import { useState, useEffect } from "react"
import type { ImportanceQuestion, ImportanceSentence } from "../../types"

// ─── TTS ─────────────────────────────────────────────────────────────────────
let _key = ""
const _subs = new Set<() => void>()
const _pub = () => _subs.forEach(f => f())

function ttsPlay(text: string, key: string) {
  window.speechSynthesis.cancel()
  if (_key === key) { _key = ""; _pub(); return }
  _key = key; _pub()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 0.88
  u.onend = u.onerror = () => { _key = ""; _pub() }
  window.speechSynthesis.speak(u)
}

function AudioBtn({ text, ttsKey }: { text: string; ttsKey: string }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const fn = () => tick(n => n + 1)
    _subs.add(fn)
    return () => { _subs.delete(fn) }
  }, [])
  const on = _key === ttsKey
  return (
    <button
      onClick={e => { e.stopPropagation(); ttsPlay(text, ttsKey) }}
      title={on ? "Stop" : "Listen"}
      className={`shrink-0 h-8 w-8 rounded-xl flex items-center justify-center text-sm transition
        ${on ? "bg-fuchsia-100 text-fuchsia-600 hover:bg-fuchsia-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}
    >
      {on ? "⏹" : "🔊"}
    </button>
  )
}

// ─── Answer state per sentence ────────────────────────────────────────────────
type Answer = "important" | "not-important" | null

// ─── Single sentence card ─────────────────────────────────────────────────────
function SentenceCard({
  sentence,
  qId,
  answer,
  revealed,
  onAnswer,
}: {
  sentence: ImportanceSentence
  qId: string
  answer: Answer
  revealed: boolean
  onAnswer: (v: "important" | "not-important") => void
}) {
  const isCorrect =
    answer !== null &&
    ((answer === "important" && sentence.isImportant) ||
     (answer === "not-important" && !sentence.isImportant))

  // Card border colour
  let cardCls = "rounded-2xl border-2 transition-all duration-300 overflow-hidden "
  if (!revealed || answer === null) cardCls += "border-slate-200 bg-white"
  else if (isCorrect)               cardCls += "border-emerald-400 bg-emerald-50"
  else                              cardCls += "border-rose-400 bg-rose-50"

  return (
    <div className={cardCls}>
      {/* Sentence row */}
      <div className="flex items-start gap-3 p-4">
        {/* Correctness badge (after reveal) */}
        {revealed && answer !== null && (
          <span className={`mt-0.5 text-xl shrink-0 ${isCorrect ? "text-emerald-500" : "text-rose-500"}`}>
            {isCorrect ? "✅" : "❌"}
          </span>
        )}
        {!revealed && (
          <span className="mt-1 w-5 h-5 rounded-full bg-slate-200 shrink-0 flex items-center justify-center text-xs font-bold text-slate-500">
            ?
          </span>
        )}

        <p className="flex-1 text-base font-medium text-slate-800 leading-snug">{sentence.text}</p>

        <AudioBtn text={sentence.text} ttsKey={`imp-${qId}-${sentence.id}`} />
      </div>

      {/* Answer buttons */}
      {!revealed && (
        <div className="flex gap-2 px-4 pb-4">
          <button
            onClick={() => onAnswer("important")}
            className={`flex-1 h-10 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5
              ${answer === "important"
                ? "bg-amber-400 text-white shadow-md shadow-amber-400/30"
                : "bg-amber-50 border-2 border-amber-200 text-amber-700 hover:bg-amber-100"}`}
          >
            ⭐ Important
          </button>
          <button
            onClick={() => onAnswer("not-important")}
            className={`flex-1 h-10 rounded-xl text-sm font-bold transition flex items-center justify-center gap-1.5
              ${answer === "not-important"
                ? "bg-slate-500 text-white shadow-md shadow-slate-400/30"
                : "bg-slate-50 border-2 border-slate-200 text-slate-600 hover:bg-slate-100"}`}
          >
            🪶 Not Important
          </button>
        </div>
      )}

      {/* Feedback (after reveal) */}
      {revealed && answer !== null && (
        <div className={`px-4 pb-4 border-t ${isCorrect ? "border-emerald-200" : "border-rose-200"}`}>
          <div className="flex items-start gap-2 pt-3">
            <div className="flex-1">
              <p className={`text-xs font-black uppercase tracking-widest mb-1 ${isCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                {isCorrect ? "Correct! 🎉" : `The answer is: ${sentence.isImportant ? "⭐ Important" : "🪶 Not Important"}`}
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">{sentence.reason}</p>
            </div>
            <AudioBtn text={sentence.reason} ttsKey={`imp-reason-${qId}-${sentence.id}`} />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Score ring ───────────────────────────────────────────────────────────────
function ScoreRing({ correct, total }: { correct: number; total: number }) {
  const pct = total > 0 ? (correct / total) * 100 : 0
  const r = 22
  const circ = 2 * Math.PI * r
  const dash = (pct / 100) * circ

  return (
    <div className="relative w-14 h-14 shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
        <circle
          cx="28" cy="28" r={r} fill="none"
          stroke={pct >= 80 ? "#10b981" : pct >= 50 ? "#f59e0b" : "#f43f5e"}
          strokeWidth="5"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xs font-black text-slate-700">{Math.round(pct)}%</span>
      </div>
    </div>
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function ImportanceView({ questions }: { questions: ImportanceQuestion[] }) {
  const [qIndex, setQIndex]       = useState(0)
  const [answers, setAnswers]     = useState<Record<string, Answer>>({})
  const [revealed, setRevealed]   = useState(false)
  const [totalCorrect, setTotalCorrect] = useState(0)
  const [totalAnswered, setTotalAnswered] = useState(0)
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set())

  useEffect(() => () => { window.speechSynthesis.cancel() }, [])

  const question = questions[qIndex]
  const sentenceIds = question.sentences.map(s => s.id)
  const allAnswered = sentenceIds.every(id => answers[id] !== undefined && answers[id] !== null)
  const isLast = qIndex === questions.length - 1

  const handleAnswer = (sentenceId: string, val: "important" | "not-important") => {
    if (revealed || answers[sentenceId] !== undefined) return
    setAnswers(prev => ({ ...prev, [sentenceId]: val }))
  }

  const handleReveal = () => {
    if (!allAnswered || revealed) return
    // Count correct for this question
    let correct = 0
    for (const s of question.sentences) {
      const a = answers[s.id]
      if (a === "important" && s.isImportant) correct++
      if (a === "not-important" && !s.isImportant) correct++
    }
    setTotalCorrect(c => c + correct)
    setTotalAnswered(t => t + question.sentences.length)
    setCompletedIds(prev => new Set([...prev, question.id]))
    setRevealed(true)
  }

  const handleNext = () => {
    if (!isLast) {
      setQIndex(i => i + 1)
      setAnswers({})
      setRevealed(false)
    }
  }

  const handleReset = () => {
    setQIndex(0); setAnswers({}); setRevealed(false)
    setTotalCorrect(0); setTotalAnswered(0); setCompletedIds(new Set())
  }

  // Global stats
  const allDone = completedIds.size === questions.length

  return (
    <div className="p-4 max-w-2xl mx-auto pb-10 space-y-4">

      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <ScoreRing correct={totalCorrect} total={totalAnswered} />
          <div className="flex-1">
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
              <span>⭐</span> Important?
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">Tap ⭐ Important or 🪶 Not Important for each sentence</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold text-slate-500">Question</p>
            <p className="text-lg font-extrabold text-slate-700 tabular-nums">{qIndex + 1}<span className="text-slate-400 font-normal text-sm"> / {questions.length}</span></p>
          </div>
        </div>

        {/* Progress dots */}
        <div className="mt-3 flex gap-1.5">
          {questions.map((q, i) => (
            <div
              key={q.id}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                completedIds.has(q.id) ? "bg-emerald-500" :
                i === qIndex ? "bg-fuchsia-500" : "bg-slate-200"
              }`}
            />
          ))}
        </div>
      </div>

      {/* ── Legend ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          <span className="text-2xl">⭐</span>
          <div>
            <p className="text-sm font-bold text-amber-700">Important</p>
            <p className="text-[10px] text-amber-600">Needed to understand the story</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          <span className="text-2xl">🪶</span>
          <div>
            <p className="text-sm font-bold text-slate-600">Not Important</p>
            <p className="text-[10px] text-slate-500">Just extra background detail</p>
          </div>
        </div>
      </div>

      {/* ── Story context ────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3 mb-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Story Context</p>
          <AudioBtn text={question.context} ttsKey={`ctx-${question.id}`} />
        </div>
        <blockquote className="text-slate-700 text-sm leading-relaxed italic border-l-4 border-fuchsia-300 pl-4">
          {question.context}
        </blockquote>
      </div>

      {/* ── Sentence cards ───────────────────────────────────────── */}
      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-1">
          Which sentences are important?
        </p>
        {question.sentences.map(s => (
          <SentenceCard
            key={s.id}
            sentence={s}
            qId={question.id}
            answer={answers[s.id] ?? null}
            revealed={revealed}
            onAnswer={val => handleAnswer(s.id, val)}
          />
        ))}
      </div>

      {/* ── Score summary (after reveal) ─────────────────────────── */}
      {revealed && (
        <ResultBanner
          sentences={question.sentences}
          answers={answers}
        />
      )}

      {/* ── All done banner ──────────────────────────────────────── */}
      {allDone && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-2">
          <div className="text-4xl">🏆</div>
          <p className="text-xl font-extrabold text-emerald-700">All questions complete!</p>
          <p className="text-sm text-emerald-600">
            You got <strong>{totalCorrect}</strong> out of <strong>{totalAnswered}</strong> correct.{" "}
            {totalCorrect === totalAnswered ? "Perfect score! 🌟" : "Great effort! Keep practising."}
          </p>
          <button
            onClick={handleReset}
            className="mt-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition"
          >
            🔄 Play Again
          </button>
        </div>
      )}

      {/* ── Action bar ───────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        {!revealed ? (
          <button
            onClick={handleReveal}
            disabled={!allAnswered}
            className="w-full h-12 bg-fuchsia-500 hover:bg-fuchsia-600 text-white font-bold rounded-xl shadow-lg shadow-fuchsia-500/20 transition disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {allAnswered ? "✅ Check My Answers" : `Answer all ${question.sentences.length - Object.keys(answers).filter(k => sentenceIds.includes(k)).length} remaining…`}
          </button>
        ) : (
          <div className="space-y-3">
            {!isLast ? (
              <button
                onClick={handleNext}
                className="w-full h-12 bg-fuchsia-500 hover:bg-fuchsia-600 text-white font-bold rounded-xl shadow-lg shadow-fuchsia-500/20 transition flex items-center justify-center gap-2"
              >
                Next Question ▶
              </button>
            ) : !allDone ? (
              <button
                onClick={handleNext}
                className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/20 transition flex items-center justify-center gap-2"
              >
                Finish 🏆
              </button>
            ) : null}
            <button
              onClick={handleReset}
              className="w-full h-10 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl transition flex items-center justify-center gap-2 text-sm"
            >
              ↺ Start Over
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Result banner for one question ──────────────────────────────────────────
function ResultBanner({
  sentences, answers,
}: {
  sentences: ImportanceSentence[]
  answers: Record<string, Answer>
}) {
  let correct = 0
  for (const s of sentences) {
    const a = answers[s.id]
    if (a === "important" && s.isImportant) correct++
    if (a === "not-important" && !s.isImportant) correct++
  }
  const total = sentences.length
  const pct = Math.round((correct / total) * 100)
  const perfect = correct === total

  return (
    <div className={`rounded-2xl border p-5 text-center space-y-1 ${perfect ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
      <p className={`text-3xl font-black ${perfect ? "text-emerald-600" : "text-amber-600"}`}>
        {correct}/{total} <span className="text-base font-semibold text-slate-500">correct</span>
      </p>
      <p className={`text-sm font-semibold ${perfect ? "text-emerald-700" : "text-amber-700"}`}>
        {perfect
          ? "Perfect! 🌟 You know exactly what matters!"
          : pct >= 67
          ? "Good job! 👍 Almost there!"
          : "Keep trying! 💪 Read the reasons below."}
      </p>
    </div>
  )
}
