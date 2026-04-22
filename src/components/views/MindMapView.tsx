import { useState, useRef, useCallback, useEffect } from "react"
import type { MindMapData, MindMapTreeNode } from "../../types"

// ─── Layout constants ────────────────────────────────────────────
const NW = 168   // node width
const NH = 36    // node height
const HG = 52    // horizontal gap between parent right-edge and child left-edge
const VG = 10    // vertical gap between sibling nodes
const ROOT_X = 32  // canvas left padding

// ─── Color palette per depth ─────────────────────────────────────
const PALETTE = [
  { bg: "#4f46e5", text: "#ffffff", border: "transparent", line: "#818cf8" },
  { bg: "#e0e7ff", text: "#3730a3", border: "#a5b4fc", line: "#a5b4fc" },
  { bg: "#d1fae5", text: "#065f46", border: "#6ee7b7", line: "#6ee7b7" },
  { bg: "#fef3c7", text: "#92400e", border: "#fcd34d", line: "#fcd34d" },
  { bg: "#fce7f3", text: "#9d174d", border: "#f9a8d4", line: "#f9a8d4" },
]
const pal = (d: number) => PALETTE[Math.min(d, PALETTE.length - 1)]

// ─── Layout types & algorithm ────────────────────────────────────
interface LNode {
  id: string; label: string; x: number; y: number
  depth: number; parentId: string | null
  hasChildren: boolean; isExpanded: boolean
  syllables?: string; meaning?: string
}

function subtreeH(n: MindMapTreeNode, exp: Set<string>): number {
  if (!n.children?.length || !exp.has(n.id)) return NH
  const total = n.children.reduce((s, c) => s + subtreeH(c, exp) + VG, 0)
  return total - VG
}

function buildLayout(
  n: MindMapTreeNode, depth: number, startY: number,
  parentId: string | null, exp: Set<string>, out: LNode[],
) {
  const h = subtreeH(n, exp)
  out.push({
    id: n.id, label: n.label,
    x: ROOT_X + depth * (NW + HG),
    y: startY + (h - NH) / 2,
    depth, parentId,
    hasChildren: !!(n.children?.length),
    isExpanded: exp.has(n.id),
    syllables: n.syllables,
    meaning: n.meaning,
  })
  if (exp.has(n.id) && n.children?.length) {
    let cy = startY
    for (const c of n.children) {
      buildLayout(c, depth + 1, cy, n.id, exp, out)
      cy += subtreeH(c, exp) + VG
    }
  }
}

// ─── Node popup ───────────────────────────────────────────────────
function NodePopup({ node, onClose }: { node: LNode; onClose: () => void }) {
  const [playing, setPlaying] = useState(false)
  const p = pal(node.depth)
  const syls = (node.syllables ?? "").split("·").filter(Boolean)

  const play = () => {
    if (playing) return
    setPlaying(true)
    const utterance = new SpeechSynthesisUtterance(node.label)
    utterance.onend = () => setPlaying(false)
    utterance.onerror = () => setPlaying(false)
    window.speechSynthesis.speak(utterance)
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: "rgba(15,15,25,0.55)", backdropFilter: "blur(6px)" }}
      onMouseDown={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
        onMouseDown={e => e.stopPropagation()}
      >
        {/* Accent stripe */}
        <div className="h-1" style={{ background: `linear-gradient(90deg, ${p.bg}, ${p.line})` }} />

        <div className="p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200
                       flex items-center justify-center text-slate-500 text-xs transition-colors"
          >✕</button>

          {/* Word */}
          <h2 className="text-[22px] font-extrabold text-slate-800 leading-tight mb-1 pr-8">
            {node.label}
          </h2>

          {/* Syllables */}
          {syls.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              {syls.map((s, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg text-sm font-bold tracking-wider"
                  style={{
                    background: i % 2 === 0 ? "#e0e7ff" : "#ede9fe",
                    color: i % 2 === 0 ? "#3730a3" : "#5b21b6",
                  }}
                >
                  {s}
                </span>
              ))}
            </div>
          )}

          {/* Audio */}
          <button
            onClick={play}
            className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-semibold
                       mb-4 w-full transition-all"
            style={{ background: playing ? p.bg : "#f1f5f9", color: playing ? p.text : "#475569" }}
          >
            <span className="text-lg leading-none">{playing ? "🔊" : "🔈"}</span>
            <span className="flex-1 text-left">
              {playing ? "Playing pronunciation…" : "Listen to pronunciation"}
            </span>
            {playing && (
              <span className="flex items-end gap-px h-5">
                {[3, 6, 9, 5, 8, 4, 7, 3, 6].map((h, i) => (
                  <span
                    key={i}
                    className="w-[3px] rounded-full"
                    style={{
                      height: h * 2,
                      background: p.text,
                      animation: `mmWave 0.5s ${i * 0.06}s ease-in-out infinite alternate`,
                    }}
                  />
                ))}
              </span>
            )}
          </button>

          {/* Meaning */}
          {node.meaning && (
            <div className="rounded-xl p-4 border border-slate-100 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">
                Meaning
              </p>
              <p className="text-sm text-slate-700 leading-relaxed">{node.meaning}</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes mmWave { from { transform:scaleY(.3); } to { transform:scaleY(1); } }
      `}</style>
    </div>
  )
}

// ─── SVG connector ───────────────────────────────────────────────
function Connector({
  parent, child, offsets,
}: {
  parent: LNode; child: LNode
  offsets: Record<string, { dx: number; dy: number }>
}) {
  const po = offsets[parent.id] ?? { dx: 0, dy: 0 }
  const co = offsets[child.id] ?? { dx: 0, dy: 0 }
  const px = parent.x + po.dx + NW
  const py = parent.y + po.dy + NH / 2
  const cx = child.x + co.dx
  const cy = child.y + co.dy + NH / 2
  const mx = px + (cx - px) * 0.55
  const p = pal(parent.depth)
  return (
    <path
      d={`M${px},${py} C${mx},${py} ${mx},${cy} ${cx},${cy}`}
      fill="none" stroke={p.line} strokeWidth={1.5} strokeOpacity={0.7}
    />
  )
}

// ─── SVG node ────────────────────────────────────────────────────
function MapNode({
  node, offset, onExpand, onOpen,
}: {
  node: LNode
  offset: { dx: number; dy: number }
  onExpand: (id: string, e: React.MouseEvent) => void
  onOpen: (n: LNode) => void
}) {
  const p = pal(node.depth)
  const nx = node.x + offset.dx
  const ny = node.y + offset.dy
  const isRoot = node.depth === 0
  const maxCh = node.hasChildren ? 16 : 21
  const label = node.label.length > maxCh ? node.label.slice(0, maxCh - 1) + "…" : node.label

  return (
    <g data-nid={node.id}>
      {/* Root drop shadow */}
      {isRoot && (
        <rect
          x={nx + 2} y={ny + 3} width={NW} height={NH} rx={NH / 2}
          fill="#3730a3" fillOpacity={0.22}
        />
      )}

      {/* Body */}
      <rect
        x={nx} y={ny} width={NW} height={NH} rx={NH / 2}
        fill={p.bg} stroke={p.border} strokeWidth={isRoot ? 0 : 1.5}
        style={{ cursor: "pointer" }}
        onClick={() => onOpen(node)}
      />

      {/* Label */}
      <text
        x={nx + 14} y={ny + NH / 2 + 4.5}
        fontSize={12} fontWeight={isRoot ? "700" : "600"}
        fill={p.text} fontFamily="Inter, system-ui, sans-serif"
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        {label}
      </text>

      {/* Expand/collapse badge */}
      {node.hasChildren && (
        <g data-expand="1" onClick={e => onExpand(node.id, e)} style={{ cursor: "pointer" }}>
          <rect
            x={nx + NW - 30} y={ny} width={30} height={NH} rx={NH / 2}
            fill="transparent"
          />
          <circle cx={nx + NW - 14} cy={ny + NH / 2} r={9} fill={p.text} fillOpacity={0.13} />
          <text
            x={nx + NW - 14} y={ny + NH / 2 + 4.5}
            fontSize={12} fontWeight="800" fill={p.text}
            textAnchor="middle"
            style={{ pointerEvents: "none", userSelect: "none" }}
          >
            {node.isExpanded ? "−" : "+"}
          </text>
        </g>
      )}

      {/* Leaf dot */}
      {!node.hasChildren && (
        <circle cx={nx + NW - 14} cy={ny + NH / 2} r={3} fill={p.text} fillOpacity={0.3} />
      )}
    </g>
  )
}

// ─── Main ────────────────────────────────────────────────────────
export function MindMapView({ data }: { data: MindMapData }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const s = new Set<string>([data.tree.id])
    data.tree.children?.slice(0, 2).forEach(c => s.add(c.id))
    return s
  })

  const [selected, setSelected] = useState<LNode | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [tx, setTx] = useState(40)
  const [ty, setTy] = useState(60)
  const [scale, setScale] = useState(0.92)
  const [offsets, setOffsets] = useState<Record<string, { dx: number; dy: number }>>({})

  // Interaction refs
  const isPanning = useRef(false)
  const draggingNode = useRef<string | null>(null)
  const didMove = useRef(false)
  const anchor = useRef({ mx: 0, my: 0, ptx: 0, pty: 0, ndx: 0, ndy: 0 })

  // ── Layout ───────────────────────────────────────────────────
  const nodes: LNode[] = []
  buildLayout(data.tree, 0, 20, null, expanded, nodes)
  const nodeMap = new Map(nodes.map(n => [n.id, n]))

  // ── Collect all ids ──────────────────────────────────────────
  const allIds = useCallback(() => {
    const s = new Set<string>()
    const w = (n: MindMapTreeNode) => { s.add(n.id); n.children?.forEach(w) }
    w(data.tree)
    return s
  }, [data.tree])

  const expandAll = useCallback(() => setExpanded(allIds()), [allIds])
  const collapseAll = useCallback(() => setExpanded(new Set([data.tree.id])), [data.tree.id])

  const toggleExpand = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }, [])

  // ── Wheel zoom ───────────────────────────────────────────────
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault()
    const d = e.deltaY < 0 ? 0.09 : -0.09
    setScale(prev => {
      const ns = Math.max(0.18, Math.min(3.0, prev + d))
      if (!svgRef.current) return ns
      const r = svgRef.current.getBoundingClientRect()
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      const ratio = ns / prev
      setTx(t => mx - ratio * (mx - t))
      setTy(t => my - ratio * (my - t))
      return ns
    })
  }, [])

  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    el.addEventListener("wheel", handleWheel, { passive: false })
    return () => el.removeEventListener("wheel", handleWheel)
  }, [handleWheel])

  // ── Mouse handlers ───────────────────────────────────────────
  const onMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest("[data-expand]")) return
    const nid = (e.target as Element).closest("[data-nid]")?.getAttribute("data-nid") ?? null
    didMove.current = false

    if (nid) {
      const off = offsets[nid] ?? { dx: 0, dy: 0 }
      draggingNode.current = nid
      anchor.current = { mx: e.clientX, my: e.clientY, ptx: tx, pty: ty, ndx: off.dx, ndy: off.dy }
    } else {
      isPanning.current = true
      anchor.current = { mx: e.clientX, my: e.clientY, ptx: tx, pty: ty, ndx: 0, ndy: 0 }
      e.preventDefault()
    }
  }, [tx, ty, offsets])

  const onMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const adx = e.clientX - anchor.current.mx
    const ady = e.clientY - anchor.current.my
    if (Math.hypot(adx, ady) > 3) didMove.current = true

    if (isPanning.current) {
      setTx(anchor.current.ptx + adx)
      setTy(anchor.current.pty + ady)
    } else if (draggingNode.current) {
      const id = draggingNode.current
      setOffsets(prev => ({
        ...prev,
        [id]: { dx: anchor.current.ndx + adx / scale, dy: anchor.current.ndy + ady / scale },
      }))
    }
  }, [scale])

  const onMouseUp = useCallback(() => {
    if (draggingNode.current && !didMove.current) {
      const node = nodeMap.get(draggingNode.current)
      if (node) setSelected(node)
    }
    isPanning.current = false
    draggingNode.current = null
  }, [nodeMap])

  // ── Fullscreen ───────────────────────────────────────────────
  const toggleFullscreen = useCallback(() => {
    if (!fullscreen) {
      containerRef.current?.requestFullscreen?.().catch(() => { })
      setFullscreen(true)
    } else {
      document.exitFullscreen?.().catch(() => { })
      setFullscreen(false)
    }
  }, [fullscreen])

  useEffect(() => {
    const h = () => { if (!document.fullscreenElement) setFullscreen(false) }
    document.addEventListener("fullscreenchange", h)
    return () => document.removeEventListener("fullscreenchange", h)
  }, [])

  const zoomBy = (d: number) => setScale(s => Math.max(0.18, Math.min(3.0, s + d)))
  const resetView = () => { setTx(40); setTy(60); setScale(0.92) }
  const totalCount = allIds().size

  return (
    <div className="h-full">
      <div
        ref={containerRef}
        className="flex flex-col bg-slate-50"
        style={{ height: fullscreen ? "100vh" : "calc(100vh - 100px)", minHeight: 380 }}
      >
        {/* ── Toolbar ─────────────────────────────────────── */}
        <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-slate-200 shrink-0">
          <span className="text-sm font-bold text-slate-700 mr-1">🗺️ Mind Map</span>
          <div className="flex-1" />

          {/* Expand / Collapse all */}
          <button
            onClick={expanded.size >= totalCount ? collapseAll : expandAll}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100
                       text-slate-600 hover:bg-slate-200 transition-colors"
          >
            {expanded.size >= totalCount ? "Collapse All" : "Expand All"}
          </button>

          {/* Zoom strip */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
            <button
              onClick={() => zoomBy(-0.15)}
              className="w-7 h-7 rounded-md text-slate-600 hover:bg-white hover:shadow-sm
                         transition-all text-base font-black flex items-center justify-center"
            >−</button>
            <span className="text-xs font-semibold text-slate-500 w-11 text-center tabular-nums">
              {Math.round(scale * 100)}%
            </span>
            <button
              onClick={() => zoomBy(0.15)}
              className="w-7 h-7 rounded-md text-slate-600 hover:bg-white hover:shadow-sm
                         transition-all text-base font-black flex items-center justify-center"
            >+</button>
          </div>

          {/* Reset */}
          <button
            onClick={resetView} title="Reset view"
            className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200
                       transition-colors flex items-center justify-center"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5" />
            </svg>
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200
                       transition-colors flex items-center justify-center"
          >
            {fullscreen ? (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M9 9L4 4m0 0v5m0-5h5m6 0l5-5m0 0v5m0-5h-5M9 15l-5 5m0 0v-5m0 5h5m6 0l5 5m0 0v-5m0 5h-5" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5" />
              </svg>
            )}
          </button>
        </div>

        {/* ── SVG canvas ────────────────────────────────────── */}
        <div className="flex-1 overflow-hidden relative">
          <svg
            ref={svgRef}
            className="w-full h-full"
            style={{ userSelect: "none", cursor: "grab" }}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
          >
            <defs>
              <pattern id="mm-dots" width="28" height="28" patternUnits="userSpaceOnUse">
                <circle cx="14" cy="14" r="1.1" fill="#cbd5e1" fillOpacity="0.5" />
              </pattern>
            </defs>

            {/* Background pan target */}
            <rect width="100%" height="100%" fill="url(#mm-dots)" />

            <g transform={`translate(${tx},${ty}) scale(${scale})`}>
              {/* Connectors */}
              {nodes
                .filter(n => n.parentId !== null)
                .map(n => {
                  const parent = nodeMap.get(n.parentId!)
                  if (!parent) return null
                  return (
                    <Connector
                      key={`c-${n.id}`}
                      parent={parent} child={n} offsets={offsets}
                    />
                  )
                })}

              {/* Nodes */}
              {nodes.map(n => (
                <MapNode
                  key={n.id}
                  node={n}
                  offset={offsets[n.id] ?? { dx: 0, dy: 0 }}
                  onExpand={toggleExpand}
                  onOpen={setSelected}
                />
              ))}
            </g>
          </svg>

          {/* Hint pill */}
          <div
            className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-none
                       flex items-center gap-3 text-[11px] text-slate-400
                       bg-white/80 backdrop-blur-sm px-4 py-1.5 rounded-full
                       border border-slate-200 shadow-sm whitespace-nowrap"
          >
            <span>🖱 Scroll → zoom</span>
            <span className="w-px h-3 bg-slate-200" />
            <span>✋ Drag canvas → pan</span>
            <span className="w-px h-3 bg-slate-200" />
            <span>⠿ Drag node → move</span>
            <span className="w-px h-3 bg-slate-200" />
            <span>Click node → details</span>
          </div>
        </div>
      </div>

      {/* Popup */}
      {selected && <NodePopup node={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
