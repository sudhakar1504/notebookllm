import { APP_CONFIG } from "../../config/app.config"
import type { ViewId, AppStateKind, Document } from "../../types"

const VIEW_ACTIVE_STYLES: Record<string, string> = {
  mindmap: "bg-indigo-500/15 text-indigo-300 border-l-2 border-indigo-400",
  cards: "bg-blue-500/15 text-blue-300 border-l-2 border-blue-400",
  keypoints: "bg-emerald-500/15 text-emerald-300 border-l-2 border-emerald-400",
  flow: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  qa: "bg-pink-500/15 text-pink-300 border-l-2 border-pink-400",
  audio: "bg-violet-500/15 text-violet-300 border-l-2 border-violet-400",
  quiz: "bg-orange-500/15 text-orange-300 border-l-2 border-orange-400",
  syllable: "bg-teal-500/15 text-teal-300 border-l-2 border-teal-400",
  chunking: "bg-sky-500/15 text-sky-300 border-l-2 border-sky-400",
  highlight: "bg-rose-500/15 text-rose-300 border-l-2 border-rose-400",
  prediction: "bg-pink-500/15 text-pink-300 border-l-2 border-pink-400",
  echo: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  simple: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  repeat: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  breakdown: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  importance: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  why: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  beforeafter: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  causeeffect: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  mainidea: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  igotit: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  turnreading: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
  focusblur: "bg-amber-500/15 text-amber-300 border-l-2 border-amber-400",
}

const VIEW_DOT_STYLES: Record<string, string> = {
  mindmap: "bg-indigo-500", cards: "bg-blue-500", keypoints: "bg-emerald-500",
  flow: "bg-amber-500", qa: "bg-pink-500", audio: "bg-violet-500", quiz: "bg-orange-500",
  syllable: "bg-teal-500", chunking: "bg-sky-500", highlight: "bg-rose-500", prediction: "bg-pink-500", echo: "bg-amber-500", simple: "bg-amber-500", repeat: "bg-amber-500", breakdown: "bg-amber-500", importance: "bg-amber-500", why: "bg-amber-500", beforeafter: "bg-amber-500", causeeffect: "bg-amber-500", mainidea: "bg-amber-500", igotit: "bg-amber-500", turnreading: "bg-amber-500", focusblur: "bg-amber-500",
}

interface SidebarProps {
  isOpen: boolean
  appKind: AppStateKind
  activeView: ViewId
  documents: Document[]
  onViewChange: (view: ViewId) => void
  onNewDocument: () => void
  onLoadDocument: (doc: Document) => void
  onClose: () => void
}

export function Sidebar({ isOpen, appKind, activeView, documents, onViewChange, onNewDocument, onLoadDocument, onClose }: SidebarProps) {
  return (
    <>
      {isOpen && (
        <div className="lg:hidden fixed inset-0 bg-black/60 z-20 backdrop-blur-sm" onClick={onClose} />
      )}

      <aside
        style={{ backgroundColor: APP_CONFIG.colors.sidebar }}
        className={`
          fixed lg:static top-0 left-0 h-full z-30
          w-64 flex flex-col shrink-0
          border-r border-white/5
          transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 h-14 border-b border-white/5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-base shadow-lg">
            {APP_CONFIG.app.logo}
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-none">{APP_CONFIG.app.name}</p>
            <p className="text-[10px] text-white/40 leading-none mt-0.5">Learning Notebook</p>
          </div>
        </div>

        {/* New Document */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          <button
            onClick={onNewDocument}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-all hover:shadow-lg hover:shadow-indigo-900/30 active:scale-95"
          >
            <span className="text-base leading-none">+</span>
            {APP_CONFIG.labels.newDocument}
          </button>
        </div>

        {/* View Switcher */}
        {appKind === "generated" && (
          <div className="px-3 py-1 shrink-0">
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-2 mb-1.5">Views</p>
            <nav className="space-y-0.5 overflow-y-auto max-h-[calc(100vh-300px)] sidebar-container">
              {APP_CONFIG.views.map(view => {
                const isActive = activeView === view.id
                return (
                  <button
                    key={view.id}
                    onClick={() => onViewChange(view.id as ViewId)}
                    className={`
                      w-full flex items-center gap-3 pl-3 pr-3 py-2 rounded-lg text-sm font-medium
                      transition-all duration-150
                      ${isActive
                        ? VIEW_ACTIVE_STYLES[view.id]
                        : "text-white/50 hover:text-white/80 hover:bg-white/5"
                      }
                    `}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${isActive ? VIEW_DOT_STYLES[view.id] : "bg-white/20"}`} />
                    <span className="text-base">{view.icon}</span>
                    <span>{view.label}</span>
                  </button>
                )
              })}
            </nav>
          </div>
        )}

        <div className="flex-1" />

        {/* Recent Documents */}
        {documents.length > 0 && (
          <div className="border-t border-white/5 px-3 py-3 max-h-44 overflow-y-auto scrollbar-none">
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-2 mb-1.5">Recent</p>
            {documents.map(doc => (
              <button
                key={doc.id}
                onClick={() => onLoadDocument(doc)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors text-left"
              >
                <span className="text-base">📄</span>
                <span className="truncate">{doc.title}</span>
              </button>
            ))}
          </div>
        )}
      </aside>
    </>
  )
}
