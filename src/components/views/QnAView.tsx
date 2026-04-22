import { useState } from "react"
import type { QnAItem } from "../../types"
import { SpeakButton } from "./SpeakButton"

export function QnAView({ items }: { items: QnAItem[] }) {
  const [open, setOpen] = useState<Set<string>>(new Set())

  const toggle = (id: string) => setOpen(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
  })

  return (
    <div className="p-4 max-w-3xl mx-auto">
      <h2 className="text-base font-bold text-slate-800 mb-4">💬 {items.length} Questions & Answers</h2>
      <div className="space-y-3">
        {items.map((item, i) => {
          const isOpen = open.has(item.id)
          return (
            <div key={item.id} className={`rounded-xl border overflow-hidden transition-all ${isOpen ? "border-pink-300 shadow-sm" : "border-slate-200"}`}>
              <div className="w-full flex items-start gap-2 px-4 py-4 text-left hover:bg-slate-50 transition-colors">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 transition-colors ${isOpen ? "bg-pink-500 text-white" : "bg-pink-100 text-pink-600"}`}>
                  Q{i + 1}
                </span>
                <button onClick={() => toggle(item.id)} className="flex-1 text-sm font-semibold text-slate-800 text-left pt-1.5 focus:outline-none">{item.question}</button>
                <SpeakButton text={item.question} className="hover:bg-pink-100 text-pink-400 mt-0.5" />
                <button onClick={() => toggle(item.id)} className="focus:outline-none pt-1">
                  <span className={`text-slate-400 text-xs transition-transform duration-200 block ${isOpen ? "rotate-180" : ""}`}>▼</span>
                </button>
              </div>
              {isOpen && (
                <div className="px-4 pb-4">
                  <div className="ml-10 p-3 rounded-xl bg-pink-50 border border-pink-100 flex items-start gap-3">
                    <div className="flex-1">
                      <p className="text-xs font-bold text-pink-500 mb-1">Answer</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{item.answer}</p>
                    </div>
                    <SpeakButton text={item.answer} className="hover:bg-pink-100 text-pink-500" />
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
