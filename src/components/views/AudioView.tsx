import { useState, useEffect, useRef } from "react"
import type { AudioTrack } from "../../types"
import { APP_CONFIG } from "../../config/app.config"

const WAVEFORM_HEIGHTS = [12, 20, 16, 28, 14, 24, 10, 20, 18, 26, 12, 22]

function WaveBar({ height, playing, delay }: { height: number; playing: boolean; delay: number }) {
  return (
    <div
      className={`w-1 rounded-full transition-colors ${playing ? "bg-violet-400" : "bg-slate-300"}`}
      style={{
        height: `${height}px`,
        animation: playing ? `bounce 0.6s ease-in-out ${delay}s infinite alternate` : "none",
      }}
    />
  )
}

export function AudioView({ tracks }: { tracks: AudioTrack[] }) {
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    window.speechSynthesis.cancel()

    if (playingId) {
      const track = tracks.find(t => t.id === playingId)
      if (track) {
        const utterance = new SpeechSynthesisUtterance(track.title + ". " + track.content)
        utterance.onend = () => setPlayingId(null)
        utterance.onerror = () => setPlayingId(null)

        const words = (track.title + " " + track.content).split(' ').length
        const [m, s] = track.duration.split(':').map(Number)
        let totalSecs = (m * 60) + (s || 0)
        if (isNaN(totalSecs)) totalSecs = Math.max(words * 0.4, 2)
        const estimatedDurationMs = totalSecs * 1000
        const stepMs = estimatedDurationMs / 100

        intervalRef.current = setInterval(() => {
          setProgress(p => {
            if (p >= 100) return 100
            return p + 1
          })
        }, stepMs)

        window.speechSynthesis.speak(utterance)
      }
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
      setProgress(0)
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
      window.speechSynthesis.cancel()
    }
  }, [playingId, tracks])

  const handlePlay = (id: string) => setPlayingId(prev => prev === id ? null : id)

  const playingTrack = tracks.find(t => t.id === playingId)
  
  let currentDurationStr = "0:00"
  if (playingTrack) {
    const [m, s] = playingTrack.duration.split(':').map(Number)
    let totalSecs = (m * 60) + (s || 0)
    if (isNaN(totalSecs)) totalSecs = 0;
    const currentSecs = Math.floor((progress / 100) * totalSecs)
    const cm = Math.floor(currentSecs / 60)
    const cs = Math.floor(currentSecs % 60)
    currentDurationStr = `${cm}:${cs.toString().padStart(2, '0')}`
  }

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <h2 className="text-base font-bold text-slate-800 mb-4">🎵 Audio Playlist</h2>

      {/* Now Playing Card */}
      {playingTrack ? (
        <div className="bg-gradient-to-br from-violet-600 to-purple-700 rounded-2xl p-5 mb-4 text-white shadow-xl shadow-violet-200">
          <p className="text-violet-300 text-xs font-semibold mb-1">{APP_CONFIG.labels.nowPlaying}</p>
          <h3 className="font-bold text-lg mb-3">{playingTrack.title}</h3>
          <div className="w-full bg-white/20 rounded-full h-1.5 mb-2">
            <div className="bg-white h-1.5 rounded-full transition-all duration-100" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex justify-between text-xs text-violet-300">
            <span>{currentDurationStr}</span><span>{playingTrack.duration}</span>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-2xl p-5 mb-4 border border-violet-100 text-center">
          <p className="text-sm text-violet-400">Select a track to start listening</p>
        </div>
      )}

      <style>{`@keyframes bounce { from { transform: scaleY(0.4); } to { transform: scaleY(1); } }`}</style>

      {/* Track List */}
      <div className="space-y-2">
        {tracks.map((track, i) => {
          const isPlaying = playingId === track.id
          return (
            <div
              key={track.id}
              onClick={() => handlePlay(track.id)}
              className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${isPlaying ? "bg-violet-50 border-violet-300 shadow-sm" : "bg-white border-slate-200 hover:border-slate-300"}`}
            >
              <button className={`w-10 h-10 rounded-full flex items-center justify-center text-sm shrink-0 transition-all ${isPlaying ? "bg-violet-500 text-white shadow-md shadow-violet-200" : "bg-slate-100 text-slate-600 hover:bg-violet-100"}`}>
                {isPlaying ? "⏸" : "▶"}
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-400">Track {i + 1}</p>
                <p className="text-sm font-semibold text-slate-800">{track.title}</p>
                {isPlaying && <p className="text-xs text-slate-400 mt-0.5 truncate">{track.content}</p>}
              </div>
              <div className="flex items-end gap-0.5 h-7 shrink-0">
                {WAVEFORM_HEIGHTS.map((h, wi) => <WaveBar key={wi} height={h} playing={isPlaying} delay={wi * 0.05} />)}
              </div>
              <span className="text-xs text-slate-400 font-mono shrink-0">{track.duration}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
