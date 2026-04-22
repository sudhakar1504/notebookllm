import { useState, useRef } from "react"
import type { FlowStep } from "../../types"
import { SpeakButton } from "./SpeakButton"

export function FlowView({ steps }: { steps: FlowStep[] }) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [animating, setAnimating] = useState(false)
  const cancelRef = useRef(false)

  const runAnimation = async () => {
    cancelRef.current = false
    setAnimating(true)
    for (let i = 0; i < steps.length; i++) {
      if (cancelRef.current) break
      setActiveIdx(i)
      await new Promise(r => setTimeout(r, 700))
    }
    setAnimating(false)
  }

  const reset = () => { cancelRef.current = true; setActiveIdx(0); setAnimating(false) }

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-base font-bold text-slate-800">🔄 Story Flow ({steps.length} steps)</h2>
        <div className="flex gap-2">
          <button onClick={runAnimation} disabled={animating} className="px-4 py-2 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-400 disabled:opacity-60 transition-colors">
            ▶ {animating ? "Animating…" : "Animate"}
          </button>
          <button onClick={reset} className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-sm font-semibold hover:bg-slate-200 transition-colors">↺</button>
        </div>
      </div>

      <div className="relative">
        <div className="absolute left-[22px] top-10 bottom-10 w-0.5 bg-amber-100 rounded-full" />
        <div className="space-y-2">
          {steps.map((step, i) => {
            const isActive = i === activeIdx
            const isPast = i < activeIdx
            return (
              <div
                key={step.id}
                onClick={() => setActiveIdx(i)}
                className={`relative flex gap-4 p-4 rounded-xl cursor-pointer transition-all duration-300 ${
                  isActive  ? "bg-amber-50 border-2 border-amber-300 shadow-sm"
                  : isPast  ? "bg-white border border-slate-200"
                            : "bg-slate-50 border border-slate-100 opacity-50"
                }`}
              >
                <div className={`w-11 h-11 rounded-full flex items-center justify-center text-xl shrink-0 z-10 transition-all duration-300 ${
                  isActive ? "bg-amber-500 shadow-lg shadow-amber-200 scale-110" : isPast ? "bg-amber-400" : "bg-slate-200"
                }`}>
                  {(isActive || isPast) ? step.icon : <span className="text-sm font-bold text-white">{step.step}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-amber-600 mb-0.5">Step {step.step}</p>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-800">{step.title}</h3>
                    {(isActive || isPast) && <SpeakButton text={step.title} className="hover:bg-slate-100 text-slate-400 scale-90" />}
                  </div>
                  {(isActive || isPast) && (
                    <div className="flex items-start gap-2 mt-1">
                      <p className="text-sm text-slate-500 leading-relaxed flex-1">{step.description}</p>
                      <SpeakButton text={step.description} className="hover:bg-slate-100 text-slate-400 scale-90 mt-[-2px]" />
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
