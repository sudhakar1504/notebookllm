import { useState } from "react"
import { APP_CONFIG } from "../../config/app.config"
import type { Language } from "../../types"

interface NavbarProps {
  documentTitle: string
  language: Language
  audioEnabled: boolean
  onLanguageChange: (lang: Language) => void
  onAudioToggle: () => void
  onSidebarToggle: () => void
  onTitleChange: (title: string) => void
}

export function Navbar({ documentTitle, language, audioEnabled: _audioEnabled, onLanguageChange, onAudioToggle: _onAudioToggle, onSidebarToggle, onTitleChange }: NavbarProps) {
  const [editing, setEditing] = useState(false)
  const [titleVal, setTitleVal] = useState(documentTitle)

  const commit = () => { setEditing(false); onTitleChange(titleVal) }

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center gap-3 px-4 shrink-0 z-10">
      <button
        onClick={onSidebarToggle}
        className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
        aria-label="Toggle sidebar"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* App name on mobile */}
      <span className="lg:hidden text-sm font-bold text-indigo-600">{APP_CONFIG.app.name}</span>

      {/* Document title */}
      <div className="flex-1 min-w-0 hidden lg:flex items-center">
        {editing ? (
          <input
            className="text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg px-3 py-1.5 max-w-xs outline-none ring-2 ring-indigo-400"
            value={titleVal}
            onChange={e => setTitleVal(e.target.value)}
            onBlur={commit}
            onKeyDown={e => e.key === "Enter" && commit()}
            autoFocus
          />
        ) : (
          <button
            onClick={() => { setTitleVal(documentTitle); setEditing(true) }}
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors group"
          >
            <span className="truncate">{documentTitle || APP_CONFIG.labels.untitledDocument}</span>
            <svg className="w-3.5 h-3.5 opacity-0 group-hover:opacity-50 transition-opacity" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 012.828 2.828L11.828 15.83a4 4 0 01-1.897 1.06l-2.686.671.671-2.686A4 4 0 019 13z" />
            </svg>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {/* Language toggle */}
        <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
          {APP_CONFIG.languages.map(lang => (
            <button
              key={lang.code}
              onClick={() => onLanguageChange(lang.code as Language)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${language === lang.code
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-slate-400 hover:text-slate-600"
                }`}
            >
              {lang.code}
            </button>
          ))}
        </div>


      </div>
    </header>
  )
}
