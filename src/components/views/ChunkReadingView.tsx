import { useState } from "react"
import type { ChunkData } from "../../types"
import { SpeakButton } from "./SpeakButton"

export function ChunkReadingView({ items }: { items: ChunkData[] }) {
  const [mode, setMode] = useState<"words" | "syllables" | "chunks">("chunks")

  return (
    <div className="p-4 max-w-3xl mx-auto">
      {/* Header and Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <span>📖</span> Chunk Reading Mode
          </h2>
          <p className="text-sm text-slate-500 mt-1">Helps Dyslexic learners and Early readers to focus.</p>
        </div>
        <div className="flex bg-slate-100 p-1.5 rounded-xl self-start sm:self-auto">
          {(["words", "syllables", "chunks"] as const).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-4 py-1.5 text-sm font-bold rounded-lg capitalize transition-all ${
                mode === m ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Sentences container */}
      <div className="space-y-6">
        {items.map(item => (
          <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm transition-all hover:border-sky-200">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-3 leading-loose text-xl text-slate-700">
              
              {/* CHUNKS MODE */}
              {mode === "chunks" && item.chunks.map((chunk, i) => (
                <div key={i} className="flex items-center group">
                  <span className="font-semibold bg-sky-50 px-3 py-1 rounded-lg border border-sky-100 text-sky-900 transition-colors">
                    {chunk}
                  </span>
                  <SpeakButton text={chunk} className="scale-75 opacity-40 group-hover:opacity-100 text-sky-600 transition-opacity ml-1" />
                  {i < item.chunks.length - 1 && <span className="text-slate-300 mx-2 font-light text-3xl">|</span>}
                </div>
              ))}

              {/* WORDS MODE */}
              {mode === "words" && item.words.map((w, i) => (
                <div key={i} className="flex items-center group">
                  <span className="font-medium hover:bg-amber-100 px-1 py-0.5 rounded transition-colors text-slate-800">
                    {w.word}
                  </span>
                  <SpeakButton text={w.word} className="scale-50 opacity-0 group-hover:opacity-100 text-amber-600 transition-opacity -ml-1 -mr-1" />
                </div>
              ))}

              {/* SYLLABLES MODE */}
              {mode === "syllables" && item.words.map((w, i) => (
                <div key={i} className="flex items-center group">
                  <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 tracking-widest text-lg">
                    {w.syllables}
                  </span>
                  <SpeakButton text={w.word} className="scale-75 opacity-0 group-hover:opacity-100 text-emerald-600 transition-opacity -ml-1 mr-1" />
                </div>
              ))}

            </div>
            
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3">
              <SpeakButton text={item.text} className="bg-slate-50 text-slate-500 hover:bg-sky-100 hover:text-sky-600 p-3 shadow-sm border border-slate-100" iconClassName="text-xl" />
              <span className="text-sm font-semibold text-slate-400">Play full sentence</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
