import { useState, useEffect } from "react"
import type { WhyEvent } from "../../types"
import { ttsStop } from "../../utils/tts"
import { AudioButton } from "../shared/AudioButton"

export function WhyView({ events }: { events: WhyEvent[] }) {
  const [open, setOpen] = useState<Set<string>>(new Set())

  useEffect(() => () => { ttsStop() }, [])

  const toggle = (id: string) =>
    setOpen(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  const expandAll = () => setOpen(new Set(events.map(e => e.id)))

  return (
    <div className="p-4 max-w-2xl mx-auto pb-10 space-y-4">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">🤔 Why Did This Happen?</h2>
            <p className="text-sm text-slate-500 mt-0.5">Understand the reasons behind each event</p>
          </div>
          <button
            onClick={expandAll}
            className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-xl shadow-lg shadow-orange-500/20 transition"
          >
            ⬇ Show All Reasons
          </button>
        </div>
      </div>

      {/* Event cards */}
      {events.map((ev, idx) => {
        const isOpen = open.has(ev.id)
        return (
          <div key={ev.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

            {/* Event row */}
            <div className="flex items-start gap-3 p-5">
              <span className="w-7 h-7 rounded-full bg-orange-100 text-orange-700 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Event</p>
                <p className="text-base font-semibold text-slate-800 leading-snug">{ev.event}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <AudioButton text={ev.event} ttsKey={`why-ev-${ev.id}`} color="bg-orange-100 text-orange-600 hover:bg-orange-200" />
              </div>
            </div>

            {/* Why button */}
            {!isOpen && (
              <div className="px-5 pb-5">
                <button
                  onClick={() => toggle(ev.id)}
                  className="w-full h-11 bg-orange-50 hover:bg-orange-100 border-2 border-orange-200 text-orange-700 font-bold rounded-xl transition flex items-center justify-center gap-2 text-sm"
                >
                  🤔 Why did this happen?
                </button>
              </div>
            )}

            {/* Answer revealed */}
            {isOpen && (
              <div className="border-t border-slate-100">
                {/* Because... */}
                <div className="p-5 bg-orange-50/70">
                  <div className="flex items-start gap-3">
                    <span className="text-xl shrink-0 mt-0.5">💡</span>
                    <div className="flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500 mb-1">Because…</p>
                      <p className="text-base font-semibold text-slate-800 leading-snug">{ev.answer}</p>
                    </div>
                    <AudioButton text={ev.answer} ttsKey={`why-ans-${ev.id}`} color="bg-orange-100 text-orange-600 hover:bg-orange-200" />
                  </div>
                </div>

                {/* Simple explanation */}
                <div className="p-5 bg-amber-50/60 border-t border-amber-100">
                  <div className="flex items-start gap-3">
                    <span className="text-xl shrink-0 mt-0.5">📝</span>
                    <div className="flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-1">Simple Explanation</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{ev.simpleExplanation}</p>
                    </div>
                    <AudioButton text={ev.simpleExplanation} ttsKey={`why-exp-${ev.id}`} color="bg-amber-100 text-amber-700 hover:bg-amber-200" />
                  </div>
                </div>

                {/* Collapse */}
                <div className="px-5 pb-4 pt-2">
                  <button
                    onClick={() => toggle(ev.id)}
                    className="text-xs text-slate-400 hover:text-slate-600 font-semibold transition"
                  >
                    ▲ Hide
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
