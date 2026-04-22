import { useState, useMemo } from "react"
import type { LearningCard } from "../../types"
import { SpeakButton } from "./SpeakButton"

function FlipCard({ card }: { card: LearningCard }) {
  const [flipped, setFlipped] = useState(false)

  return (
    <div className="h-52 cursor-pointer relative group" style={{ perspective: "1000px" }} onClick={() => setFlipped(f => !f)}>
      <div
        className="relative w-full h-full transition-all duration-500 preserve-3d"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", transformStyle: "preserve-3d" }}
      >
        {/* Front */}
        <div className="absolute inset-0 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col items-center justify-center backface-hidden group" style={{ backfaceVisibility: "hidden" }}>
          <div className="text-5xl mb-3">{card.emoji}</div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-slate-800 text-center">{card.title}</h3>
            <SpeakButton text={card.title} className="text-slate-400 hover:bg-slate-100" />
          </div>
          {card.syllables && (
            <div className="flex items-center gap-2 mt-1">
              <p className="text-xs text-slate-400 tracking-[.2em]">{card.syllables}</p>
              <SpeakButton text={card.syllables} className="text-slate-400 hover:bg-slate-100 scale-90" />
            </div>
          )}
          <p className="text-xs text-slate-300 mt-3">Tap to flip ↕</p>
        </div>
        {/* Back */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-2xl p-5 flex flex-col justify-between"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          <div>
            <h3 className="text-xs font-bold text-white/70 mb-2 uppercase tracking-wide">{card.title}</h3>
            <p className="text-sm text-white leading-relaxed">{card.content}</p>
          </div>
          <div className="flex items-center justify-between">
            {card.syllables && <span className="text-xs text-white/50 tracking-[.2em]">{card.syllables}</span>}
            <SpeakButton text={card.content} className="bg-white/20 text-white hover:bg-white/40" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function CardsView({ cards }: { cards: LearningCard[] }) {
  const [shuffled, setShuffled] = useState(false)
  const [idx, setIdx] = useState(0)
  const [swipeMode, setSwipeMode] = useState(false)

  const cardList = useMemo(() => shuffled ? [...cards].sort(() => Math.random() - 0.5) : cards, [cards, shuffled])

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-slate-800">🃏 {cards.length} Learning Cards</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setSwipeMode(m => !m)} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors">
            {swipeMode ? "Grid" : "Swipe"}
          </button>
          <button onClick={() => setShuffled(s => !s)} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition-colors">
            🔀 Shuffle
          </button>
        </div>
      </div>

      {swipeMode ? (
        <div className="max-w-sm mx-auto">
          <FlipCard key={cardList[idx]?.id} card={cardList[idx]} />
          <div className="flex items-center justify-between mt-4">
            <button onClick={() => setIdx(i => Math.max(0, i - 1))} disabled={idx === 0} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-sm font-semibold disabled:opacity-40 hover:bg-slate-200 transition-colors">← Prev</button>
            <span className="text-sm text-slate-400">{idx + 1} / {cardList.length}</span>
            <button onClick={() => setIdx(i => Math.min(cardList.length - 1, i + 1))} disabled={idx === cardList.length - 1} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-sm font-semibold disabled:opacity-40 hover:bg-slate-200 transition-colors">Next →</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cardList.map(card => <FlipCard key={card.id} card={card} />)}
        </div>
      )}
    </div>
  )
}
