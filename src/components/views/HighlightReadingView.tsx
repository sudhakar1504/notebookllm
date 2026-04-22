import { useState, useEffect, useRef } from "react"
import type { HighlightReadingData, HighlightWord } from "../../types"

export function HighlightReadingView({ items }: { items: HighlightReadingData[] }) {
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [rate, setRate] = useState<number>(1)
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1)
  const [activeItemId, setActiveItemId] = useState<string | null>(null)
  const [selectedWord, setSelectedWord] = useState<HighlightWord | null>(null)

  const synth = window.speechSynthesis
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    return () => {
      synth.cancel()
    }
  }, [])

  const startPlaying = (item: HighlightReadingData) => {
    synth.cancel()
    setPlaying(true)
    setPaused(false)
    setActiveItemId(item.id)
    setActiveWordIndex(-1)

    // We recreate the utterance per play so it gets the latest rate
    const utterance = new SpeechSynthesisUtterance(item.paragraph)
    utterance.rate = rate

    utterance.onboundary = (e) => {
      if (e.name === "word") {
        const charIndex = e.charIndex
        const wordIdx = item.words.findIndex(w => {
          // If the charIndex lands inside the word
          return charIndex >= w.startChar && charIndex <= w.endChar
        })
        if (wordIdx !== -1) {
          setActiveWordIndex(wordIdx)
        } else {
          // Sometimes boundary charIndex happens to be on space or punctuation,
          // find nearest word
          const nearest = item.words.findIndex(w => w.startChar >= charIndex)
          if (nearest !== -1) {
            setActiveWordIndex(nearest)
          }
        }
      }
    }

    utterance.onend = () => {
      setPlaying(false)
      setPaused(false)
      setActiveWordIndex(-1)
      setActiveItemId(null)
    }

    utteranceRef.current = utterance
    synth.speak(utterance)
  }

  const togglePause = () => {
    if (paused) {
      synth.resume()
      setPaused(false)
    } else {
      synth.pause()
      setPaused(true)
    }
  }

  const stopPlayback = () => {
    synth.cancel()
    setPlaying(false)
    setPaused(false)
    setActiveWordIndex(-1)
    setActiveItemId(null)
  }

  const cycleRate = () => {
    setRate(r => {
      if (r === 1) return 1.5
      if (r === 1.5) return 2
      if (r === 2) return 0.5
      return 1
    })
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between mb-8 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
            <span>🎤</span> Karaoke Reading
          </h2>
          <p className="text-sm text-slate-500 mt-1">Highlighted word-by-word playback.</p>
        </div>

        <div className="flex items-center gap-3 mt-4 sm:mt-0">
          <button
            onClick={cycleRate}
            className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-semibold text-slate-700 transition"
          >
            <span>⏱️</span> {rate}x Speed
          </button>
        </div>
      </div>

      <div className="space-y-8">
        {items.map(item => (
          <div key={item.id} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">

            {/* Context Tooltip for Difficult word */}
            {selectedWord && selectedWord.isDifficult && (
              <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-between animate-in fade-in slide-in-from-top-2">
                <div>
                  <h4 className="text-sm font-bold text-rose-500 uppercase tracking-widest text-[10px]">Difficult Word</h4>
                  <p className="text-2xl font-black text-rose-900 mt-1">{selectedWord.text}</p>
                  {selectedWord.syllables && (
                    <p className="text-rose-700/80 font-mono mt-1 text-lg">{selectedWord.syllables}</p>
                  )}
                </div>
                <button onClick={() => setSelectedWord(null)} className="p-2 text-rose-400 hover:bg-rose-100 rounded-full">
                  ✕
                </button>
              </div>
            )}

            {/* Paragraph Rendering */}
            <div className="text-2xl md:text-3xl leading-[1.8] font-medium tracking-tight flex flex-wrap">
              {item.words.map((w, i) => {
                const isActive = activeItemId === item.id && activeWordIndex === i
                const isDifficult = w.isDifficult

                let classes = "px-1.5 py-0.5 rounded-lg transition-all duration-150 inline-block "

                if (isActive) {
                  classes += "bg-yellow-300 text-yellow-900 font-bold scale-110 shadow-sm "
                } else if (isDifficult) {
                  classes += "text-rose-600 border-b-4 border-dotted border-rose-300 hover:bg-rose-100 cursor-pointer "
                } else {
                  classes += "text-slate-700 hover:bg-slate-100 cursor-pointer "
                }

                return (
                  <span key={i} className="inline-block group relative">
                    <span
                      className={classes}
                      onClick={() => {
                        setSelectedWord(w)
                        // User requested syllables on tap for difficult words
                      }}
                    >
                      {w.text}
                    </span>
                    {/* Add a space */}
                    <span className="opacity-0 w-2 inline-block">_</span>
                  </span>
                )
              })}
            </div>

            {/* Controls */}
            <div className="mt-8 flex items-center justify-center gap-4 pt-6 border-t border-slate-100">
              {activeItemId === item.id && playing ? (
                <>
                  <button
                    onClick={togglePause}
                    className="h-14 px-8 bg-yellow-500 hover:bg-yellow-600 text-white font-bold rounded-full text-lg shadow-xl shadow-yellow-500/30 transition hover:-translate-y-1 active:translate-y-0"
                  >
                    {paused ? "▶️ Resume" : "⏸️ Pause"}
                  </button>
                  <button
                    onClick={stopPlayback}
                    className="h-14 w-14 flex items-center justify-center bg-slate-100 hover:bg-rose-100 hover:text-rose-600 text-slate-500 rounded-full text-xl transition"
                    title="Stop"
                  >
                    ⏹️
                  </button>
                </>
              ) : (
                <button
                  onClick={() => startPlaying(item)}
                  className="h-14 px-8 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-full text-lg shadow-xl shadow-slate-900/20 transition hover:-translate-y-1 active:translate-y-0 flex items-center gap-3"
                >
                  <span>🎧</span> Read Aloud
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
