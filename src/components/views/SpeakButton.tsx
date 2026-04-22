import { useState } from "react"
import { speak, stopAll } from "../../lib/tts"

export function SpeakButton({
  text,
  className = "p-1.5",
  iconClassName = "text-base leading-none",
}: {
  text: string
  className?: string
  iconClassName?: string
}) {
  const [playing, setPlaying] = useState(false)

  const handlePlay = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (playing) {
      stopAll()
      setPlaying(false)
      return
    }
    setPlaying(true)
    await speak(text, [], { onEnd: () => setPlaying(false) })
  }

  return (
    <button
      onClick={handlePlay}
      className={`rounded-full flex items-center justify-center transition-all shrink-0 ${className} ${playing ? "text-indigo-600 bg-white/60 shadow-sm" : "hover:bg-black/5"}`}
      title="Listen"
      aria-label="Listen"
    >
      <span className={iconClassName}>{playing ? "🔊" : "🔈"}</span>
    </button>
  )
}
