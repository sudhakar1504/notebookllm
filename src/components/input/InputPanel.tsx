import { APP_CONFIG } from "../../config/app.config"
import type { DifficultyLevel, ViewId } from "../../types"

interface InputPanelProps {
  content: string
  difficulty: DifficultyLevel
  selectedOutputs: ViewId[]
  isGenerating: boolean
  onContentChange: (v: string) => void
  onDifficultyChange: (v: DifficultyLevel) => void
  onToggleOutput: (v: ViewId) => void
  onGenerate: () => void
  onUseSample: () => void
}

const DIFF_ACTIVE: Record<string, string> = {
  easy: "border-emerald-400 bg-emerald-500 text-white shadow-emerald-100",
  medium: "border-amber-400   bg-amber-500   text-white shadow-amber-100",
  hard: "border-red-400     bg-red-500     text-white shadow-red-100",
}

const OUTPUT_ACTIVE: Record<string, string> = {
  mindmap: "border-indigo-300 bg-indigo-50 text-indigo-700",
  cards: "border-blue-300   bg-blue-50   text-blue-700",
  keypoints: "border-emerald-300 bg-emerald-50 text-emerald-700",
  flow: "border-amber-300  bg-amber-50  text-amber-700",
  qa: "border-pink-300   bg-pink-50   text-pink-700",
  audio: "border-violet-300 bg-violet-50 text-violet-700",
  quiz: "border-orange-300 bg-orange-50 text-orange-700",
}

export function InputPanel({ content, difficulty, selectedOutputs, isGenerating, onContentChange, onDifficultyChange, onToggleOutput, onGenerate, onUseSample }: InputPanelProps) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      {/* Hero */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">
          ✨ AI Learning Notebook
        </h1>
        <p className="text-slate-500 text-sm">
          Paste any story or text — AI transforms it into interactive learning experiences
        </p>
      </div>

      {/* Text Area */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/80">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span>📖</span> Story Content
          </span>
          <button onClick={onUseSample} className="text-xs font-semibold text-indigo-500 hover:text-indigo-700 transition-colors">
            {APP_CONFIG.labels.trySample}
          </button>
        </div>
        <textarea
          value={content}
          onChange={e => onContentChange(e.target.value)}
          placeholder={APP_CONFIG.labels.pasteStoryPlaceholder}
          rows={12}
          className="w-full px-4 py-4 text-sm text-slate-700 leading-relaxed resize-none outline-none placeholder:text-slate-300 font-sans"
        />
        <div className="flex items-center justify-between px-4 py-2 border-t border-slate-100 bg-slate-50/80">
          <span className="text-xs text-slate-400">{content.length.toLocaleString()} characters</span>
          {content && <button onClick={() => onContentChange("")} className="text-xs text-slate-400 hover:text-red-500 transition-colors">Clear ✕</button>}
        </div>
      </div>

      {/* Settings Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 hidden">
        {/* Difficulty */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">{APP_CONFIG.labels.difficultyLabel}</p>
          <div className="grid grid-cols-3 gap-2">
            {APP_CONFIG.difficultyLevels.map(level => (
              <button
                key={level.id}
                onClick={() => onDifficultyChange(level.id as DifficultyLevel)}
                className={`py-2 rounded-xl text-sm font-bold border-2 transition-all shadow-sm hover:-translate-y-0.5 ${difficulty === level.id ? DIFF_ACTIVE[level.id] : "border-slate-200 text-slate-500 hover:border-slate-300"
                  }`}
              >
                <div>{level.emoji}</div>
                <div className="text-xs mt-0.5">{level.label}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Output selection */}
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">{APP_CONFIG.labels.outputSelectionLabel}</p>
          <div className="flex flex-wrap gap-1.5">
            {APP_CONFIG.views.map(view => {
              const isSelected = selectedOutputs.includes(view.id as ViewId)
              return (
                <button
                  key={view.id}
                  onClick={() => onToggleOutput(view.id as ViewId)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${isSelected ? OUTPUT_ACTIVE[view.id] : "border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-500"
                    }`}
                >
                  {view.icon} {view.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* CTA */}
      <button
        onClick={onGenerate}
        disabled={!content.trim() || isGenerating}
        className={`w-full py-4 rounded-2xl text-white font-extrabold text-base transition-all ${!content.trim() || isGenerating
            ? "bg-slate-200 text-slate-400 cursor-not-allowed"
            : "bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-xl shadow-indigo-200 hover:shadow-indigo-300 hover:-translate-y-0.5 active:scale-[.98]"
          }`}
      >
        {isGenerating ? (
          <span className="flex items-center justify-center gap-3">
            <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {APP_CONFIG.labels.generating}
          </span>
        ) : `✨ ${APP_CONFIG.labels.generate}`}
      </button>
    </div>
  )
}
