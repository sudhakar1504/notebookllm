import { useState, useEffect } from "react"
import type { CauseEffectPair } from "../../types"
import { ttsStop } from "../../utils/tts"
import { AudioButton } from "../shared/AudioButton"

export function CauseEffectView({ pairs }: { pairs: CauseEffectPair[] }) {
  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  const [allRevealed, setAllRevealed] = useState(false)

  useEffect(() => () => { ttsStop() }, [])

  const reveal = (id: string) => setRevealed(prev => new Set([...prev, id]))

  const revealAll = () => {
    setRevealed(new Set(pairs.map(p => p.id)))
    setAllRevealed(true)
  }

  const reset = () => { setRevealed(new Set()); setAllRevealed(false) }

  return (
    <div className="p-4 max-w-2xl mx-auto pb-10 space-y-4">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">⚡ Cause &amp; Effect</h2>
            <p className="text-sm text-slate-500 mt-0.5">See how one thing leads to another</p>
          </div>
          <div className="flex gap-2">
            {!allRevealed
              ? <button onClick={revealAll} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-green-600/20 transition">▶ Show All</button>
              : <button onClick={reset}     className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-bold rounded-xl transition">↺ Reset</button>
            }
          </div>
        </div>

        {/* Legend */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 text-center">
            <p className="text-[10px] font-black uppercase tracking-widest text-rose-600">💥 Cause</p>
            <p className="text-xs text-rose-700 mt-0.5">What happened first</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl px-3 py-2 text-center">
            <p className="text-[10px] font-black uppercase tracking-widest text-green-600">🌊 Effect</p>
            <p className="text-xs text-green-700 mt-0.5">What happened because of it</p>
          </div>
        </div>
      </div>

      {/* Pairs */}
      {pairs.map((pair, i) => {
        const isRevealed = revealed.has(pair.id)
        return (
          <div key={pair.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

            {/* Cause */}
            <div className="bg-rose-50 p-4 border-b border-rose-100">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-rose-500 text-white text-xs font-black flex items-center justify-center shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1">
                  <p className="text-[10px] font-black uppercase tracking-widest text-rose-500 mb-1">💥 Cause</p>
                  <p className="text-sm font-semibold text-rose-900 leading-snug">{pair.cause}</p>
                </div>
                <AudioButton text={pair.cause} ttsKey={`ce-cause-${pair.id}`} color="bg-rose-100 text-rose-600 hover:bg-rose-200" />
              </div>
            </div>

            {/* Connector */}
            <div className="flex items-center gap-3 px-5 py-2 bg-slate-50">
              <div className="flex-1 h-0.5 bg-slate-200" />
              <span className="text-slate-400 font-bold text-sm">therefore ↓</span>
              <div className="flex-1 h-0.5 bg-slate-200" />
            </div>

            {/* Effect — revealed or hidden */}
            {isRevealed ? (
              <div className="bg-green-50 p-4 border-t border-green-100">
                <div className="flex items-start gap-3">
                  <span className="text-xl shrink-0 mt-0.5">🌊</span>
                  <div className="flex-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-green-600 mb-1">Effect</p>
                    <p className="text-sm font-semibold text-green-900 leading-snug">{pair.effect}</p>
                  </div>
                  <AudioButton text={pair.effect} ttsKey={`ce-effect-${pair.id}`} color="bg-green-100 text-green-700 hover:bg-green-200" />
                </div>
              </div>
            ) : (
              <div className="p-4">
                <button
                  onClick={() => reveal(pair.id)}
                  className="w-full h-10 bg-green-50 hover:bg-green-100 border-2 border-green-200 text-green-700 font-bold rounded-xl transition text-sm flex items-center justify-center gap-2"
                >
                  🌊 What happened because of this?
                </button>
              </div>
            )}
          </div>
        )
      })}

      {/* All revealed summary */}
      {allRevealed && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-5 text-center space-y-1">
          <p className="text-2xl">🎉</p>
          <p className="font-extrabold text-green-700">You've seen all {pairs.length} cause &amp; effect pairs!</p>
          <button onClick={reset} className="mt-2 px-5 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-xl transition">
            ↺ Practice Again
          </button>
        </div>
      )}
    </div>
  )
}
