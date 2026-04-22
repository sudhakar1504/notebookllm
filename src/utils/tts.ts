// Shared TTS singleton — one audio at a time across all views
let _activeKey = ""
const _subs = new Set<() => void>()
const _pub = () => _subs.forEach(f => f())

export function ttsPlay(text: string, key: string) {
  window.speechSynthesis.cancel()
  if (_activeKey === key) { _activeKey = ""; _pub(); return }
  _activeKey = key; _pub()
  const u = new SpeechSynthesisUtterance(text)
  u.rate = 0.88
  u.onend = u.onerror = () => { _activeKey = ""; _pub() }
  window.speechSynthesis.speak(u)
}

export function ttsSubscribe(fn: () => void): () => void {
  _subs.add(fn)
  return () => _subs.delete(fn)
}

export function ttsIsPlaying(key: string) {
  return _activeKey === key
}

export function ttsStop() {
  window.speechSynthesis.cancel()
  _activeKey = ""; _pub()
}
