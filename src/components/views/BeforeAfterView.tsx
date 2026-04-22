import { useEffect } from "react"
import type { BeforeAfterItem } from "../../types"
import { ttsStop } from "../../utils/tts"
import { AudioButton } from "../shared/AudioButton"

const BEFORE_STYLE  = "bg-blue-50   border-blue-200   text-blue-800"
const EVENT_STYLE   = "bg-slate-800 border-slate-700  text-white"
const AFTER_STYLE   = "bg-emerald-50 border-emerald-200 text-emerald-800"

function Block({
  label, icon, text, ttsKey, colorStyle, labelColor,
}: {
  label: string; icon: string; text: string; ttsKey: string
  colorStyle: string; labelColor: string
}) {
  return (
    <div className={`rounded-2xl border-2 p-4 ${colorStyle}`}>
      <div className="flex items-center justify-between mb-2">
        <span className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-1 ${labelColor}`}>
          {icon} {label}
        </span>
        <AudioButton
          text={text}
          ttsKey={ttsKey}
          color={label === "Event" ? "bg-white/20 text-white hover:bg-white/30" : "bg-white/70 text-slate-600 hover:bg-white"}
        />
      </div>
      <p className="text-sm font-medium leading-snug">{text}</p>
    </div>
  )
}

export function BeforeAfterView({ items }: { items: BeforeAfterItem[] }) {
  useEffect(() => () => { ttsStop() }, [])

  return (
    <div className="p-4 max-w-2xl mx-auto pb-10 space-y-4">

      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">⏳ Before &amp; After</h2>
        <p className="text-sm text-slate-500 mt-0.5">See what changed at each key moment in the story</p>

        {/* Legend */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px] font-bold uppercase tracking-widest">
          <div className="bg-blue-50 border border-blue-200 text-blue-700 rounded-xl py-2">🕐 Before</div>
          <div className="bg-slate-800 text-white rounded-xl py-2">⚡ Event</div>
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl py-2">✅ After</div>
        </div>
      </div>

      {/* Cards */}
      {items.map((item, i) => (
        <div key={item.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs font-black flex items-center justify-center shrink-0">
              {i + 1}
            </span>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Moment {i + 1}</p>
          </div>

          {/* Before */}
          <Block
            label="Before" icon="🕐" text={item.before}
            ttsKey={`ba-before-${item.id}`}
            colorStyle={BEFORE_STYLE}
            labelColor="text-blue-600"
          />

          {/* Arrow */}
          <div className="flex justify-center text-slate-400 text-lg">↓</div>

          {/* Event */}
          <Block
            label="Event" icon="⚡" text={item.event}
            ttsKey={`ba-event-${item.id}`}
            colorStyle={EVENT_STYLE}
            labelColor="text-slate-300"
          />

          {/* Arrow */}
          <div className="flex justify-center text-slate-400 text-lg">↓</div>

          {/* After */}
          <Block
            label="After" icon="✅" text={item.after}
            ttsKey={`ba-after-${item.id}`}
            colorStyle={AFTER_STYLE}
            labelColor="text-emerald-600"
          />
        </div>
      ))}
    </div>
  )
}
