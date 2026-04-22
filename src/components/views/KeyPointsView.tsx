import { useState } from "react"
import type { KeyPoint } from "../../types"
import { SpeakButton } from "./SpeakButton"

export function KeyPointsView({ keypoints }: { keypoints: KeyPoint[] }) {
  const [open, setOpen] = useState<Set<string>>(new Set())

  const toggle = (id: string) => setOpen(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
  })

  return (
    <div className="p-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-slate-800">📌 {keypoints.length} Key Points</h2>
        <div className="flex gap-2">
          <button onClick={() => setOpen(new Set(keypoints.map(k => k.id)))} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors">Expand All</button>
          <button onClick={() => setOpen(new Set())} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors">Collapse</button>
        </div>
      </div>
      <div className="space-y-2">
        {keypoints.map((pt, i) => {
          const isOpen = open.has(pt.id)
          return (
            <div
              key={pt.id}
              onClick={() => toggle(pt.id)}
              className={`bg-white rounded-xl border cursor-pointer transition-all overflow-hidden ${isOpen ? "border-emerald-300 shadow-sm shadow-emerald-50" : "border-slate-200 hover:border-slate-300"}`}
            >
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="w-7 h-7 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</div>
                {pt.icon && <span className="text-lg shrink-0">{pt.icon}</span>}
                <span className="text-sm font-semibold text-slate-800 flex-1">{pt.title}</span>
                <SpeakButton text={pt.title} className="hover:bg-slate-100 text-slate-400" />
                <span className={`text-slate-400 text-xs transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>▼</span>
              </div>
              {isOpen && (
                <div className="px-4 pb-4">
                  <div className="ml-10 pt-2 text-sm text-slate-600 leading-relaxed border-t border-slate-100 flex items-start gap-3">
                     <span className="flex-1">{pt.content}</span>
                     <SpeakButton text={pt.content} className="hover:bg-slate-100 text-slate-400 mt-[-4px]" />
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
