import { useState, useEffect } from "react"
import type { PredictionData } from "../../types"
import { SpeakButton } from "./SpeakButton"

export function PredictView({ items }: { items: PredictionData[] }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [timeLeft, setTimeLeft] = useState(5)

  const currentItem = items[currentIndex]

  // Reset state when switching items
  useEffect(() => {
    setRevealed(false)
    setTimeLeft(5)
  }, [currentIndex])

  // Countdown timer
  useEffect(() => {
    if (revealed) return

    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(t => t - 1), 1000)
      return () => clearTimeout(timer)
    } else {
      setRevealed(true)
    }
  }, [timeLeft, revealed])

  if (!currentItem) return <div className="p-8 text-center text-slate-500">No predictions available.</div>

  const handleNext = () => {
    if (currentIndex < items.length - 1) {
      setCurrentIndex(c => c + 1)
    }
  }

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(c => c - 1)
    }
  }

  // Allow manual reveal before 5 seconds if desired, but user just said wait 5 seconds.
  // Adding manual click to reveal is a nice interactive touch.
  const forceReveal = () => setRevealed(true)

  return (
    <div className="p-4 sm:p-8 max-w-3xl mx-auto flex flex-col items-center min-h-[60vh] justify-center">

      {/* Title & Progress */}
      <div className="mb-10 w-full flex items-center justify-between">
        <h2 className="text-2xl font-black text-slate-800 flex items-center gap-3">
          <span className="text-4xl">🔮</span> Predict & Reveal
        </h2>
        <span className="text-sm font-bold text-slate-400 bg-slate-100 px-4 py-1.5 rounded-full">
          {currentIndex + 1} / {items.length}
        </span>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-[2.5rem] border-[6px] border-pink-100 p-8 sm:p-12 shadow-2xl shadow-pink-200/40 w-full relative overflow-hidden transition-all duration-500">

        {/* The Sentence */}
        <div className="text-3xl sm:text-4xl font-extrabold text-slate-800 leading-relaxed text-center min-h-[160px] flex flex-wrap justify-center items-center gap-x-4 gap-y-6 flex-col sm:flex-row">
          <span>{currentItem.prefix}</span>

          {revealed ? (
            <span className="text-pink-500 bg-pink-50 px-6 py-2 px-2 border-b-8 border-pink-500 rounded-xl animate-in zoom-in spin-in-2 duration-300 ml-4">
              {currentItem.hiddenWord}
            </span>
          ) : (
            <button
              onClick={forceReveal}
              className="bg-slate-100 text-slate-300 border-b-8 border-slate-200 px-6 py-2 rounded-xl hover:bg-slate-200 cursor-pointer transition-colors"
            >
              {"_".repeat(Math.max(5, currentItem.hiddenWord.length))}
            </button>
          )}
        </div>

        {/* Timer & Audio Container */}
        <div className="mt-12 min-h-[120px] flex flex-col items-center justify-center">
          {!revealed ? (
            <div className="flex flex-col items-center animate-in fade-in duration-500">
              <span className="text-slate-400 font-bold uppercase tracking-widest text-sm mb-4">Guess the word in</span>
              <div className="text-4xl font-black bg-pink-500 text-white !w-[24px] !h-[20px] flex items-center justify-center rounded-full animate-bounce shadow-[0_0_40px_-5px_rgba(236,72,153,0.6)] border-4 border-white p-5">
                {timeLeft}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center animate-in slide-in-from-bottom-8 duration-500">
              <span className="text-pink-500 font-bold uppercase tracking-widest text-sm mb-4">Awesome! Listen to it:</span>
              <div className="scale-150 relative group">
                <div className="absolute inset-0 bg-pink-300 rounded-full blur-lg opacity-50 group-hover:opacity-80 transition-opacity"></div>
                <SpeakButton
                  text={`${currentItem.prefix} ${currentItem.hiddenWord}`}
                  className="bg-pink-500 hover:bg-pink-600 text-white p-5 rounded-full shadow-xl shadow-pink-500/50 transition-transform relative z-10 hover:scale-110"
                  iconClassName="text-3xl drop-shadow-md"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Controls */}
      <div className="flex gap-4 mt-8 w-full justify-center">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="px-8 py-4 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:hover:bg-slate-100 text-slate-600 font-bold rounded-2xl transition shadow-sm"
        >
          &larr; Previous
        </button>
        <button
          onClick={handleNext}
          disabled={currentIndex === items.length - 1}
          className="px-8 py-4 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-slate-900 text-white font-bold rounded-2xl transition shadow-xl shadow-slate-900/20"
        >
          Next &rarr;
        </button>
      </div>

    </div>
  )
}
