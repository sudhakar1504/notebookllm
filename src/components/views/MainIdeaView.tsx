import { useState, useEffect, useMemo } from "react"
import type { MainIdeaData } from "../../types"
import { ttsStop } from "../../utils/tts"
import { AudioButton } from "../shared/AudioButton"

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5)
}

export function MainIdeaView({ data }: { data: MainIdeaData }) {
  const [selected, setSelected]   = useState<string | null>(null)
  const [revealed, setRevealed]   = useState(false)
  const [attempts, setAttempts]   = useState(0)

  // Shuffle options once on mount / reset
  const options = useMemo(() => shuffle([data.correctAnswer, ...data.wrongOptions]), [data])

  useEffect(() => () => { ttsStop() }, [])

  const handleSelect = (opt: string) => {
    if (revealed) return
    setSelected(opt)
  }

  const handleCheck = () => {
    if (!selected) return
    setAttempts(a => a + 1)
    setRevealed(true)
  }

  const handleReset = () => {
    setSelected(null); setRevealed(false); setAttempts(0)
  }

  const isCorrect = selected === data.correctAnswer

  return (
    <div className="p-4 max-w-2xl mx-auto pb-10 space-y-4">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">🎯 Find the Main Idea</h2>
        <p className="text-sm text-slate-500 mt-0.5">Choose the sentence that best describes the whole story</p>
      </div>

      {/* Question */}
      <div className="bg-violet-50 border border-violet-200 rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-lg font-extrabold text-violet-800">{data.question}</p>
          <AudioButton text={data.question} ttsKey="mainidea-q" color="bg-violet-100 text-violet-700 hover:bg-violet-200" />
        </div>
      </div>

      {/* Options */}
      <div className="space-y-3">
        {options.map((opt, i) => {
          const letter = String.fromCharCode(65 + i)
          const isSelected = selected === opt
          const isRight = opt === data.correctAnswer

          let cls = "w-full rounded-2xl border-2 p-4 text-left transition-all duration-200 flex items-start gap-3 "

          if (!revealed) {
            cls += isSelected
              ? "border-violet-500 bg-violet-50 shadow-md shadow-violet-500/10"
              : "border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50/50"
          } else {
            if (isRight)          cls += "border-emerald-400 bg-emerald-50"
            else if (isSelected)  cls += "border-rose-400    bg-rose-50"
            else                  cls += "border-slate-200   bg-white opacity-60"
          }

          return (
            <button key={opt} onClick={() => handleSelect(opt)} className={cls}>
              {/* Letter badge */}
              <span className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 mt-0.5
                ${!revealed
                  ? isSelected ? "bg-violet-500 text-white" : "bg-slate-100 text-slate-500"
                  : isRight    ? "bg-emerald-500 text-white"
                  : isSelected ? "bg-rose-500 text-white"
                  :              "bg-slate-100 text-slate-400"
                }`}
              >
                {revealed
                  ? isRight    ? "✓"
                  : isSelected ? "✗"
                  :              letter
                  : letter
                }
              </span>

              <p className={`flex-1 text-sm font-medium leading-snug ${
                revealed
                  ? isRight ? "text-emerald-800 font-bold" : isSelected ? "text-rose-700" : "text-slate-500"
                  : "text-slate-800"
              }`}>
                {opt}
              </p>

              <AudioButton
                text={opt}
                ttsKey={`mainidea-opt-${i}`}
                color={isRight && revealed ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}
              />
            </button>
          )
        })}
      </div>

      {/* Explanation (after reveal) */}
      {revealed && (
        <div className={`rounded-2xl border p-5 space-y-3 ${isCorrect ? "bg-emerald-50 border-emerald-200" : "bg-rose-50 border-rose-200"}`}>
          <div className="flex items-center gap-3">
            <span className="text-3xl">{isCorrect ? "🌟" : "💡"}</span>
            <div>
              <p className={`font-extrabold ${isCorrect ? "text-emerald-700" : "text-rose-700"}`}>
                {isCorrect
                  ? attempts === 1 ? "Perfect! 🎉 You found the main idea!" : "Correct! Well done!"
                  : `Not quite! The main idea is: "${data.correctAnswer}"`}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 bg-white/70 rounded-xl p-4">
            <div className="flex-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Why?</p>
              <p className="text-sm text-slate-700 leading-relaxed">{data.simpleExplanation}</p>
            </div>
            <AudioButton text={data.simpleExplanation} ttsKey="mainidea-exp" color="bg-violet-100 text-violet-700 hover:bg-violet-200" />
          </div>
        </div>
      )}

      {/* Action */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        {!revealed ? (
          <button
            onClick={handleCheck}
            disabled={!selected}
            className="w-full h-12 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl shadow-lg shadow-violet-600/20 transition disabled:opacity-35 flex items-center justify-center gap-2"
          >
            {selected ? "✅ Check My Answer" : "Select an option above"}
          </button>
        ) : (
          <button
            onClick={handleReset}
            className="w-full h-12 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition flex items-center justify-center gap-2"
          >
            ↺ Try Again
          </button>
        )}
      </div>
    </div>
  )
}
