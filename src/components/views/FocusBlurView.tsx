import { useState, useEffect, useRef, useCallback } from "react"
import type { FocusBlurData, FocusLine } from "../../types"
import { speak, stopAll } from "../../lib/tts"

// ─── Modes ────────────────────────────────────────────────────────────────────
type DisplayMode = "line" | "word"
type ReadMode    = "manual" | "auto"

// ─── Blur/opacity by distance ─────────────────────────────────────────────────
function lineStyle(dist: number): React.CSSProperties {
  if (dist === 0) return { filter: "none", opacity: 1 }
  if (dist === 1) return { filter: "blur(2px)", opacity: 0.35 }
  if (dist === 2) return { filter: "blur(3.5px)", opacity: 0.2 }
  return { filter: "blur(5px)", opacity: 0.1 }
}

// ─── Progress strip ───────────────────────────────────────────────────────────
function ProgressStrip({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
            i < current   ? "bg-slate-400" :
            i === current ? "bg-slate-900" :
            "bg-slate-200"
          }`}
        />
      ))}
    </div>
  )
}

// ─── Single line row ──────────────────────────────────────────────────────────
const LineRow = ({
  line, dist, isFocused, activeWordIdx,
  displayMode, activeWordInWordMode, divRef, onClick,
}: {
  line: FocusLine
  dist: number
  isFocused: boolean
  activeWordIdx: number
  displayMode: DisplayMode
  activeWordInWordMode: number
  divRef?: React.RefCallback<HTMLDivElement>
  onClick: () => void
}) => {
  const showSingleWord = displayMode === "word" && isFocused

  return (
    <div
      ref={divRef}
      onClick={onClick}
      className={`
        w-full rounded-2xl px-6 py-4 cursor-pointer select-none transition-all duration-300
        ${isFocused
          ? "bg-white shadow-lg border-2 border-slate-300 scale-[1.02]"
          : "bg-white/40 border border-transparent hover:border-slate-200"
        }
      `}
      style={lineStyle(dist)}
    >
      {showSingleWord ? (
        <p className="text-3xl md:text-4xl font-extrabold text-slate-900 text-center tracking-wide">
          {line.words[activeWordInWordMode] ?? ""}
        </p>
      ) : (
        <p className="text-lg md:text-xl font-semibold leading-relaxed text-slate-800 flex flex-wrap gap-x-1.5 gap-y-1">
          {line.words.map((w, i) => {
            const isActive = isFocused && activeWordIdx === i
            const isPast   = isFocused && activeWordIdx > i && activeWordIdx !== -1
            return (
              <span
                key={i}
                className={`px-1 rounded transition-all duration-100
                  ${isActive ? "bg-yellow-300 text-slate-900 font-black scale-110 shadow-sm" : ""}
                  ${isPast   ? "text-slate-400" : ""}
                `}
              >
                {w}
              </span>
            )
          })}
        </p>
      )}
    </div>
  )
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function FocusBlurView({ data }: { data: FocusBlurData }) {
  const { lines } = data

  const [focusIdx,     setFocusIdx]     = useState(0)
  const [displayMode,  setDisplayMode]  = useState<DisplayMode>("line")
  const [readMode,     setReadMode]     = useState<ReadMode>("manual")
  const [speaking,     setSpeaking]     = useState(false)
  const [activeWordIdx, setActiveWordIdx] = useState(-1)
  const [wordModeIdx,  setWordModeIdx]  = useState(0)
  const [completed,    setCompleted]    = useState(false)

  const autoActiveRef = useRef(false)          // true while auto loop is running
  const autoTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const focusedDivRef = useRef<HTMLDivElement | null>(null)  // ref to the focused line DOM node
  const touchStartY   = useRef(0)

  const line = lines[focusIdx]

  useEffect(() => () => {
    stopAll()
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current)
  }, [])

  // Reset word index when line changes
  useEffect(() => { setWordModeIdx(0) }, [focusIdx])

  // ── Auto-scroll: center the focused line whenever it changes ─────────────────
  useEffect(() => {
    focusedDivRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [focusIdx])

  // ── TTS ──────────────────────────────────────────────────────────────────────

  const speakLine = useCallback((idx: number, onDone?: () => void) => {
    const l = lines[idx]
    if (!l) return
    setSpeaking(true)
    setActiveWordIdx(-1)

    speak(l.text, l.words, {
      onWord: (wi) => setActiveWordIdx(wi),
      onEnd:  () => {
        setSpeaking(false)
        setActiveWordIdx(-1)
        onDone?.()
      },
    })
  }, [lines])

  const stopSpeaking = useCallback(() => {
    stopAll()
    setSpeaking(false)
    setActiveWordIdx(-1)
    autoActiveRef.current = false
    if (autoTimerRef.current) { clearTimeout(autoTimerRef.current); autoTimerRef.current = null }
  }, [])

  // ── Auto loop: speak → wait 1 s → advance → speak → … ───────────────────────

  const runAutoStep = useCallback((idx: number) => {
    if (!autoActiveRef.current) return
    speakLine(idx, () => {
      if (!autoActiveRef.current) return
      autoTimerRef.current = setTimeout(() => {
        if (!autoActiveRef.current) return
        const nextIdx = idx + 1
        if (nextIdx >= lines.length) {
          autoActiveRef.current = false
          setReadMode("manual")
          setCompleted(true)
          return
        }
        setFocusIdx(nextIdx)
        runAutoStep(nextIdx)
      }, 1000)
    })
  }, [speakLine, lines.length])

  // ── Navigation: move only, stop any audio ────────────────────────────────────

  const goTo = useCallback((idx: number) => {
    if (idx < 0) return
    if (idx >= lines.length) { setCompleted(true); return }
    stopSpeaking()          // cancels speech + auto loop + timer
    setReadMode("manual")   // turn off auto so user re-enables it manually
    setFocusIdx(idx)
  }, [lines.length, stopSpeaking])

  const next = useCallback(() => {
    if (displayMode === "word") {
      const maxWord = lines[focusIdx].words.length - 1
      if (wordModeIdx < maxWord) { setWordModeIdx(w => w + 1); return }
      setWordModeIdx(0)
    }
    if (focusIdx >= lines.length - 1) { setCompleted(true); return }
    goTo(focusIdx + 1)
  }, [displayMode, focusIdx, wordModeIdx, lines, goTo])

  const prev = useCallback(() => {
    if (displayMode === "word" && wordModeIdx > 0) { setWordModeIdx(w => w - 1); return }
    goTo(Math.max(0, focusIdx - 1))
  }, [displayMode, focusIdx, wordModeIdx, goTo])

  // ── Toggle auto mode ─────────────────────────────────────────────────────────

  const toggleAutoMode = useCallback(() => {
    if (readMode === "manual") {
      setReadMode("auto")
      autoActiveRef.current = true
      runAutoStep(focusIdx)
    } else {
      setReadMode("manual")
      stopSpeaking()
    }
  }, [readMode, focusIdx, runAutoStep, stopSpeaking])

  // ── Touch / swipe ────────────────────────────────────────────────────────────

  const onTouchStart = (e: React.TouchEvent) => { touchStartY.current = e.touches[0].clientY }
  const onTouchEnd   = (e: React.TouchEvent) => {
    const delta = touchStartY.current - e.changedTouches[0].clientY
    if (Math.abs(delta) < 40) return
    if (delta > 0) next(); else prev()
  }

  // ── Line click ───────────────────────────────────────────────────────────────

  const handleLineClick = useCallback((idx: number) => {
    if (idx === focusIdx) {
      // tap focused line → toggle speak (stops auto if running)
      if (speaking || readMode === "auto") stopSpeaking()
      else speakLine(focusIdx)
      setReadMode("manual")
    } else {
      // tap a different line → just move, stop audio
      goTo(idx)
    }
  }, [focusIdx, readMode, speaking, speakLine, stopSpeaking, goTo])

  // ── Keyboard ─────────────────────────────────────────────────────────────────

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") { e.preventDefault(); next() }
      if (e.key === "ArrowLeft"  || e.key === "ArrowUp")                    { e.preventDefault(); prev() }
      if (e.key === "Enter") speakLine(focusIdx)
    }
    window.addEventListener("keydown", h)
    return () => window.removeEventListener("keydown", h)
  }, [next, prev, focusIdx, speakLine])

  // ── Reset ────────────────────────────────────────────────────────────────────

  const reset = () => {
    stopSpeaking()
    setFocusIdx(0)
    setWordModeIdx(0)
    setReadMode("manual")
    setCompleted(false)
  }

  // ── Completion ───────────────────────────────────────────────────────────────

  if (completed) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white rounded-3xl border-2 border-slate-200 p-8 text-center shadow-xl space-y-5">
          <div className="text-6xl">🎉</div>
          <h2 className="text-2xl font-extrabold text-slate-900">You read all {lines.length} lines!</h2>
          <p className="text-slate-500 text-sm">Great concentration — you stayed focused!</p>
          <button onClick={reset} className="w-full h-12 bg-slate-900 hover:bg-slate-700 text-white font-bold rounded-2xl transition">
            🔁 Read Again
          </button>
        </div>
      </div>
    )
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div
      className="bg-slate-50 flex flex-col min-h-full"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* ── Top bar: progress + controls + nav ───────────────────── */}
      <div className="bg-white border-b border-slate-200 px-4 pt-3 pb-2 shrink-0 space-y-2 sticky top-0 z-10">

        {/* Row 1: title + counter */}
        <div className="flex items-center gap-2">
          <span className="text-base">🔦</span>
          <span className="text-sm font-extrabold text-slate-800">Focus Mode</span>
          <span className="text-xs text-slate-400 tabular-nums ml-auto">
            {focusIdx + 1} / {lines.length}
            {displayMode === "word" && ` · word ${wordModeIdx + 1}/${line.words.length}`}
          </span>
        </div>

        {/* Row 2: progress bar */}
        <ProgressStrip total={lines.length} current={focusIdx} />

        {/* Row 3: mode toggles + nav buttons */}
        <div className="flex items-center gap-2 pt-0.5">

          {/* Line / Word toggle */}
          <div className="flex items-center bg-slate-100 rounded-xl p-0.5 gap-0.5">
            <button
              onClick={() => { setDisplayMode("line"); setWordModeIdx(0) }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${displayMode === "line" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}
            >
              📄 Line
            </button>
            <button
              onClick={() => setDisplayMode("word")}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${displayMode === "word" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500"}`}
            >
              🔤 Word
            </button>
          </div>

          {/* Auto toggle */}
          <button
            onClick={toggleAutoMode}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition border ${
              readMode === "auto"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {readMode === "auto" ? "⏸ Auto" : "▶ Auto"}
          </button>

          {/* 🔊 Read (manual only) */}
          {readMode === "manual" && (
            <button
              onClick={() => speaking ? stopSpeaking() : speakLine(focusIdx)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition border ${
                speaking
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {speaking ? "⏹" : "🔊"}
            </button>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* ◀ ▶ navigation — now in the top bar */}
          <button
            onClick={prev}
            disabled={focusIdx === 0 && (displayMode === "line" || wordModeIdx === 0)}
            className="h-9 w-9 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold disabled:opacity-30 transition text-sm"
            aria-label="Previous"
          >◀</button>
          <button
            onClick={next}
            className="h-9 w-9 flex items-center justify-center bg-slate-900 hover:bg-slate-700 text-white rounded-xl font-bold transition text-sm"
            aria-label="Next"
          >▶</button>
        </div>
      </div>

      {/* ── Lines list (scrollable) ───────────────────────────────── */}
      <div className="flex-1 px-4 py-6 flex flex-col gap-3 max-w-2xl mx-auto w-full">

        {lines.map((l, i) => {
          const dist      = Math.abs(i - focusIdx)
          const isFocused = i === focusIdx

          return (
            <LineRow
              key={l.id}
              line={l}
              dist={dist}
              isFocused={isFocused}
              activeWordIdx={isFocused ? activeWordIdx : -1}
              displayMode={displayMode}
              activeWordInWordMode={isFocused ? wordModeIdx : 0}
              divRef={isFocused ? (el) => { focusedDivRef.current = el } : undefined}
              onClick={() => handleLineClick(i)}
            />
          )
        })}

        {/* Bottom padding so last line can scroll to center */}
        <div className="h-[40vh]" />
      </div>

      {/* ── Keyboard hint (desktop only) ────────────────────────────── */}
      <div className="hidden md:flex justify-center py-2 gap-3 text-[10px] text-slate-300 font-semibold sticky bottom-0 bg-slate-50">
        <span>← → keys</span><span>·</span><span>Space = next</span><span>·</span><span>Enter = read</span>
      </div>
    </div>
  )
}
