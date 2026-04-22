import { useState, useEffect } from "react"
import { ttsPlay, ttsSubscribe, ttsIsPlaying } from "../../utils/tts"

interface Props {
  text: string
  ttsKey: string
  size?: "xs" | "sm" | "md"
  label?: string
  color?: string  // tailwind bg class when playing, default violet
}

export function AudioButton({ text, ttsKey, size = "sm", label, color = "bg-violet-100 text-violet-600 hover:bg-violet-200" }: Props) {
  const [, tick] = useState(0)

  useEffect(() => ttsSubscribe(() => tick(n => n + 1)), [])

  const playing = ttsIsPlaying(ttsKey)

  const dims =
    size === "xs" ? "h-6 w-6 text-xs rounded-lg" :
    size === "md" ? "h-9 px-3 rounded-xl text-sm gap-2" :
                   "h-8 w-8 rounded-xl text-sm"

  return (
    <button
      onClick={e => { e.stopPropagation(); ttsPlay(text, ttsKey) }}
      title={playing ? "Stop" : "Listen"}
      className={`shrink-0 flex items-center justify-center transition font-medium
        ${dims}
        ${playing ? color : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700"}`}
    >
      {playing ? "⏹" : "🔊"}
      {size === "md" && label && <span>{playing ? "Stop" : label}</span>}
    </button>
  )
}
