import { APP_CONFIG } from "../../config/app.config"
import type { ViewId } from "../../types"

const BTN_STYLES: Record<string, string> = {
  mindmap: "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-200",
  cards: "bg-blue-600 hover:bg-blue-500 shadow-blue-200",
  keypoints: "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-200",
  flow: "bg-amber-500 hover:bg-amber-400 shadow-amber-200",
  qa: "bg-pink-600 hover:bg-pink-500 shadow-pink-200",
  audio: "bg-violet-600 hover:bg-violet-500 shadow-violet-200",
  quiz: "bg-orange-500 hover:bg-orange-400 shadow-orange-200",
}

interface BottomBarProps {
  activeView: ViewId
  onAction: (actionId: string) => void
}

export function BottomBar({ activeView, onAction }: BottomBarProps) {
  const actions = APP_CONFIG.bottomBarActions[activeView] ?? []

  return (
    <div className="h-14 hidden bg-white border-t border-slate-200 flex items-center justify-center gap-2 px-4 shrink-0">
      {(actions as readonly { id: string; label: string; icon: string }[]).map(action => (
        <button
          key={action.id}
          onClick={() => onAction(action.id)}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold
            transition-all hover:-translate-y-0.5 active:scale-95 shadow-sm
            ${BTN_STYLES[activeView] ?? "bg-slate-600 hover:bg-slate-500 shadow-slate-200"}
          `}
        >
          <span className="text-sm">{action.icon}</span>
          <span className="hidden sm:inline">{action.label}</span>
        </button>
      ))}
    </div>
  )
}
