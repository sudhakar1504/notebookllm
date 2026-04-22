import { useState } from "react"
import type { SyllableCard } from "../../types"

function SyllableCardItem({ card }: { card: SyllableCard }) {
  const [playing, setPlaying] = useState(false)

  const handlePlay = () => {
    if (playing) return
    setPlaying(true)
    const utterance = new SpeechSynthesisUtterance(card.word)
    utterance.onend = () => setPlaying(false)
    utterance.onerror = () => setPlaying(false)
    window.speechSynthesis.speak(utterance)
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col items-center justify-center relative hover:shadow-md transition-shadow h-40">
      <h3 className="text-2xl font-extrabold text-slate-800 mb-2">{card.word}</h3>
      <p className="text-lg font-medium text-teal-600 tracking-[0.3em] uppercase">{card.syllables}</p>
      
      <button 
        onClick={handlePlay}
        className={`absolute top-4 right-4 p-2.5 rounded-full transition-all ${
          playing ? "bg-teal-100 text-teal-600" : "bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        }`}
        aria-label="Play pronunciation"
      >
        {playing ? "🔊" : "🔈"}
      </button>
    </div>
  )
}

export function SyllableView({ cards }: { cards: SyllableCard[] }) {
  if (!cards || cards.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        No syllable data available for this content.
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-slate-800">🗣️ Syllable Practice</h2>
        <div className="text-sm text-slate-500 font-medium">{cards.length} Words</div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {cards.map(card => (
          <SyllableCardItem key={card.id} card={card} />
        ))}
      </div>
    </div>
  )
}
