import { useState } from "react"
import type { QuizQuestion } from "../../types"
import { APP_CONFIG } from "../../config/app.config"
import { SpeakButton } from "./SpeakButton"

export function QuizView({ questions }: { questions: QuizQuestion[] }) {
  const [started, setStarted] = useState(false)
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [showResult, setShowResult] = useState(false)
  const [score, setScore] = useState(0)
  const [done, setDone] = useState(false)

  const q = questions[idx]
  const isCorrect = selected === q?.correctIndex

  const handleSelect = (i: number) => {
    if (showResult) return
    setSelected(i); setShowResult(true)
    if (i === q.correctIndex) setScore(s => s + 1)
  }

  const handleNext = () => {
    if (idx < questions.length - 1) { setIdx(i => i + 1); setSelected(null); setShowResult(false) }
    else setDone(true)
  }

  const reset = () => { setStarted(false); setIdx(0); setSelected(null); setShowResult(false); setScore(0); setDone(false) }

  if (!started) return (
    <div className="p-4 max-w-lg mx-auto text-center py-16">
      <div className="text-7xl mb-5">🎯</div>
      <h2 className="text-2xl font-extrabold text-slate-800 mb-2">Knowledge Quiz</h2>
      <p className="text-slate-500 mb-1">{questions.length} questions to test your understanding</p>
      <p className="text-slate-400 text-sm mb-8">Select the best answer for each question</p>
      <button onClick={() => setStarted(true)} className="px-10 py-4 bg-gradient-to-r from-orange-500 to-amber-400 text-white font-extrabold text-lg rounded-2xl shadow-xl shadow-orange-200 hover:-translate-y-0.5 hover:shadow-orange-300 transition-all active:scale-95">
        🎮 {APP_CONFIG.labels.quizStart}
      </button>
    </div>
  )

  if (done) {
    const pct = Math.round((score / questions.length) * 100)
    return (
      <div className="p-4 max-w-lg mx-auto text-center py-12">
        <div className="text-7xl mb-4">{pct >= 80 ? "🏆" : pct >= 60 ? "🥈" : "📚"}</div>
        <h2 className="text-2xl font-extrabold text-slate-800 mb-2">{APP_CONFIG.labels.quizComplete}</h2>
        <p className="text-6xl font-black text-orange-500 mb-2">{pct}%</p>
        <p className="text-slate-600 mb-2">{score} of {questions.length} correct</p>
        <p className="text-slate-400 text-sm mb-8">{pct >= 80 ? "Excellent work! 🎉" : pct >= 60 ? "Good job! Keep learning 📖" : "Keep practicing! 💪"}</p>
        <button onClick={reset} className="px-8 py-3 bg-gradient-to-r from-orange-500 to-amber-400 text-white font-bold rounded-xl hover:-translate-y-0.5 transition-all">Try Again ↺</button>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-slate-500">Question {idx + 1} of {questions.length}</span>
        <span className="text-sm font-bold text-orange-600">Score: {score}/{idx}</span>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2 mb-5 overflow-hidden">
        <div className="bg-gradient-to-r from-orange-500 to-amber-400 h-2 rounded-full transition-all duration-500" style={{ width: `${(idx / questions.length) * 100}%` }} />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-4 shadow-sm flex items-start gap-3">
        <p className="text-lg font-bold text-slate-800 leading-relaxed flex-1">{q.question}</p>
        <SpeakButton text={q.question} className="hover:bg-slate-100 text-slate-400 mt-[-4px]" />
      </div>

      <div className="space-y-2 mb-4">
        {q.options.map((opt, i) => {
          let cls = "border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50"
          if (showResult) {
            if (i === q.correctIndex) cls = "border-emerald-400 bg-emerald-50 text-emerald-800"
            else if (i === selected) cls = "border-red-400 bg-red-50 text-red-700"
            else cls = "border-slate-100 bg-slate-50 text-slate-400"
          }
          return (
            <div key={i} className={`flex items-center gap-2 w-full p-4 rounded-xl border-2 text-left transition-all ${cls} ${!showResult ? "cursor-pointer" : ""}`} onClick={() => { if (!showResult) handleSelect(i) }}>
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                showResult && i === q.correctIndex ? "bg-emerald-500 text-white"
                : showResult && i === selected ? "bg-red-500 text-white"
                : "bg-slate-100 text-slate-600"
              }`}>{String.fromCharCode(65 + i)}</span>
              <span className="text-sm font-medium flex-1">{opt}</span>
              <SpeakButton text={opt} className="hover:bg-black/5 mix-blend-multiply opacity-50 hover:opacity-100 scale-90" />
            </div>
          )
        })}
      </div>

      {showResult && (
        <>
          <div className={`p-4 rounded-xl mb-4 ${isCorrect ? "bg-emerald-50 border border-emerald-200" : "bg-red-50 border border-red-200"}`}>
            <p className={`font-bold mb-1 text-sm ${isCorrect ? "text-emerald-700" : "text-red-600"}`}>
              {isCorrect ? APP_CONFIG.labels.correct : APP_CONFIG.labels.incorrect}
            </p>
            {q.explanation && (
              <div className="flex items-start gap-2">
                <p className={`text-sm flex-1 ${isCorrect ? "text-emerald-800" : "text-red-800"}`}>{q.explanation}</p>
                <SpeakButton text={q.explanation} className={`scale-90 mt-[-4px] ${isCorrect ? "hover:bg-emerald-100 text-emerald-600" : "hover:bg-red-100 text-red-600"}`} />
              </div>
            )}
          </div>
          <button onClick={handleNext} className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-400 text-white font-bold rounded-xl hover:-translate-y-0.5 transition-all active:scale-95">
            {idx < questions.length - 1 ? "Next Question →" : "See Results 🏆"}
          </button>
        </>
      )}
    </div>
  )
}
