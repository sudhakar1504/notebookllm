import { APP_CONFIG } from "./config/app.config"
import { useAppState } from "./hooks/useAppState"
import { useEffect, useState } from "react"
import { Sidebar } from "./components/layout/Sidebar"
import { Navbar } from "./components/layout/Navbar"
import { InputPanel } from "./components/input/InputPanel"
import { MindMapView } from "./components/views/MindMapView"
import { CardsView } from "./components/views/CardsView"
import { KeyPointsView } from "./components/views/KeyPointsView"
import { FlowView } from "./components/views/FlowView"
import { QnAView } from "./components/views/QnAView"
import { AudioView } from "./components/views/AudioView"
import { QuizView } from "./components/views/QuizView"
import { SyllableView } from "./components/views/SyllableView"
import { ChunkReadingView } from "./components/views/ChunkReadingView"
import { HighlightReadingView } from "./components/views/HighlightReadingView"
import { PredictView } from "./components/views/PredictView"
import { EchoReadingView } from "./components/views/EchoReadingView"
import { ExplainSimplyView } from "./components/views/ExplainSimplyView"
import { RepeatUntilView } from "./components/views/RepeatUntilView"
import { StoryBreakdownView } from "./components/views/StoryBreakdownView"
import { ImportanceView } from "./components/views/ImportanceView"
import { WhyView } from "./components/views/WhyView"
import { BeforeAfterView } from "./components/views/BeforeAfterView"
import { CauseEffectView } from "./components/views/CauseEffectView"
import { MainIdeaView } from "./components/views/MainIdeaView"
import { IGotItView } from "./components/views/IGotItView"
import { TurnReadingView } from "./components/views/TurnReadingView"
import { FocusBlurView } from "./components/views/FocusBlurView"
import type { ViewId, GeneratedContent, ViewStatus } from "./types"

// ── Per-view loading skeleton ──────────────────────────────────────────────

const VIEW_TIPS: Record<string, string[]> = {
  mindmap:    ["Mapping key ideas…", "Connecting concepts…", "Building your visual map…"],
  cards:      ["Creating flashcards…", "Picking the best words…", "Making cards you'll remember…"],
  keypoints:  ["Finding the highlights…", "Spotting what matters most…", "Summarising key ideas…"],
  flow:       ["Tracing the story path…", "Step by step…", "Building the journey…"],
  qa:         ["Writing smart questions…", "Finding the answers…", "Crafting a Q&A…"],
  audio:      ["Preparing audio tracks…", "Organising the playlist…", "Getting ready to listen…"],
  quiz:       ["Designing quiz questions…", "Picking tricky options…", "Setting up your quiz…"],
  syllable:   ["Breaking words apart…", "Syl·la·ble by syl·la·ble…", "Teaching pronunciation…"],
  chunking:   ["Splitting into chunks…", "Making it readable…", "One piece at a time…"],
  highlight:  ["Finding key words…", "Marking important phrases…", "Karaoke mode loading…"],
  prediction: ["Hiding words for guessing…", "Setting up predictions…", "Getting ready to predict…"],
  echo:       ["Preparing echo sentences…", "Listen, then repeat…", "Echo mode loading…"],
  simple:     ["Simplifying complex words…", "Finding easier ways to say it…", "Making it kid-friendly…"],
  repeat:     ["Setting up practice lines…", "Ready to repeat…", "Preparing your sentences…"],
  breakdown:  ["Answering who, what, where…", "Breaking the story down…", "Exploring every detail…"],
  importance: ["Sorting important bits…", "What really matters?", "Ranking the story…"],
  why:        ["Asking why things happen…", "Digging into reasons…", "Exploring cause & why…"],
  beforeafter:["Mapping what changed…", "Before and after loading…", "Tracking the sequence…"],
  causeeffect:["Linking causes to effects…", "Finding connections…", "Why → what happened…"],
  mainidea:   ["Finding the big idea…", "What's this story really about?", "Searching for the main idea…"],
  igotit:     ["Preparing comprehension checks…", "Did you get it?", "Setting up your reading check…"],
  turnreading:["Setting up turn reading…", "AI gets one line, you get the next…", "Preparing your turns…"],
  focusblur:  ["One line at a time…", "No distractions loading…", "Focus mode preparing…"],
}

const DEFAULT_TIPS = ["AI is thinking…", "Almost there…", "Processing your story…"]

function ViewSkeleton({ status, viewId }: { status: ViewStatus; viewId?: ViewId }) {
  const [tipIdx, setTipIdx] = useState(0)
  const tips = (viewId ? VIEW_TIPS[viewId] : null) ?? DEFAULT_TIPS

  useEffect(() => {
    if (status !== "loading" && status !== "idle") return
    const id = setInterval(() => setTipIdx(i => (i + 1) % tips.length), 1800)
    return () => clearInterval(id)
  }, [status, tips.length])

  if (status === "error") {
    return (
      <div className="flex items-center justify-center h-full min-h-[40vh]">
        <div className="text-center space-y-3">
          <div className="text-5xl">⚠️</div>
          <p className="text-slate-700 font-semibold">Something went wrong</p>
          <p className="text-slate-400 text-sm">Check the browser console for details.</p>
        </div>
      </div>
    )
  }

  const viewMeta = viewId ? APP_CONFIG.views.find(v => v.id === viewId) : undefined

  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[55vh] px-6 select-none">
      {/* Animated icon */}
      <div className="relative mb-6">
        <div
          className="w-24 h-24 rounded-3xl flex items-center justify-center text-5xl shadow-lg"
          style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)" }}
        >
          {viewMeta?.icon ?? "✨"}
        </div>
        {/* Orbiting dot */}
        <span
          className="absolute w-4 h-4 bg-indigo-300 rounded-full"
          style={{
            top: "50%", left: "50%",
            transformOrigin: "36px 0",
            animation: "spin 1.4s linear infinite",
            marginTop: "-8px", marginLeft: "-8px",
          }}
        />
      </div>

      {/* View label */}
      {viewMeta && (
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-400 mb-2">
          {viewMeta.label}
        </p>
      )}

      {/* Rotating tip */}
      <h2
        key={tipIdx}
        className="text-xl font-extrabold text-slate-800 text-center mb-1"
        style={{ animation: "fadeIn 0.4s ease" }}
      >
        {tips[tipIdx]}
      </h2>
      <p className="text-slate-400 text-sm text-center max-w-xs">
        Gemini AI is reading your story and crafting this view just for you.
      </p>

      {/* Bouncing dots */}
      <div className="flex gap-2 mt-6">
        {[0, 1, 2, 3].map(i => (
          <span
            key={i}
            className="w-2.5 h-2.5 rounded-full bg-indigo-400"
            style={{ animation: `bounce 1.1s ease-in-out ${i * 0.18}s infinite` }}
          />
        ))}
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin   { from { transform: rotate(0deg) translateX(42px); } to { transform: rotate(360deg) translateX(42px); } }
        @keyframes bounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
      `}</style>
    </div>
  )
}

// ── View renderer ──────────────────────────────────────────────────────────

function ViewRenderer({
  view, data, status,
}: {
  view: ViewId
  data: Partial<GeneratedContent>
  status: ViewStatus
}) {
  const sk = <ViewSkeleton status={status} viewId={view} />

  // Show skeleton while loading or not yet fetched
  if (status === "loading" || status === "idle") return sk
  if (status === "error") return <ViewSkeleton status="error" viewId={view} />

  switch (view) {
    case "mindmap":     return data.mindmap    ? <MindMapView data={data.mindmap} />              : sk
    case "cards":       return data.cards      ? <CardsView cards={data.cards} />                  : sk
    case "keypoints":   return data.keypoints  ? <KeyPointsView keypoints={data.keypoints} />      : sk
    case "flow":        return data.flow       ? <FlowView steps={data.flow} />                    : sk
    case "qa":          return data.qa         ? <QnAView items={data.qa} />                       : sk
    case "audio":       return data.audio      ? <AudioView tracks={data.audio} />                 : sk
    case "quiz":        return data.quiz       ? <QuizView questions={data.quiz} />                : sk
    case "syllable":    return data.syllable   ? <SyllableView cards={data.syllable} />            : sk
    case "chunking":    return data.chunking   ? <ChunkReadingView items={data.chunking} />        : sk
    case "highlight":   return data.highlight  ? <HighlightReadingView items={data.highlight} />   : sk
    case "prediction":  return data.prediction ? <PredictView items={data.prediction} />           : sk
    case "echo":        return data.echo       ? <EchoReadingView sentences={data.echo} />         : sk
    case "simple":      return data.simple     ? <ExplainSimplyView items={data.simple} />         : sk
    case "repeat":      return data.repeat     ? <RepeatUntilView sentences={data.repeat} />       : sk
    case "breakdown":   return data.breakdown  ? <StoryBreakdownView items={data.breakdown} />     : sk
    case "importance":  return data.importance ? <ImportanceView questions={data.importance} />    : sk
    case "why":         return data.why        ? <WhyView events={data.why} />                     : sk
    case "beforeafter": return data.beforeafter? <BeforeAfterView items={data.beforeafter} />      : sk
    case "causeeffect": return data.causeeffect? <CauseEffectView pairs={data.causeeffect} />      : sk
    case "mainidea":    return data.mainidea   ? <MainIdeaView data={data.mainidea} />             : sk
    case "igotit":      return data.igotit     ? <IGotItView data={data.igotit} />                 : sk
    case "turnreading": return data.turnreading? <TurnReadingView data={data.turnreading} />       : sk
    case "focusblur":   return data.focusblur  ? <FocusBlurView data={data.focusblur} />           : sk
  }
}

const TAB_ACTIVE: Record<string, string> = {
  mindmap: "text-indigo-600   border-indigo-500",
  cards: "text-blue-600     border-blue-500",
  keypoints: "text-emerald-600  border-emerald-500",
  flow: "text-amber-600    border-amber-500",
  qa: "text-pink-600     border-pink-500",
  audio: "text-violet-600   border-violet-500",
  quiz: "text-orange-600   border-orange-500",
  syllable: "text-teal-600 border-teal-500",
  chunking: "text-sky-600 border-sky-500",
  highlight: "text-yellow-600 border-yellow-500",
  prediction: "text-pink-600 border-pink-500",
  echo: "text-cyan-600 border-cyan-500",
  simple: "text-lime-600 border-lime-500",
  repeat: "text-rose-600 border-rose-500",
  breakdown: "text-purple-600 border-purple-500",
  importance:  "text-fuchsia-600 border-fuchsia-500",
  why:         "text-orange-600  border-orange-500",
  beforeafter: "text-sky-600     border-sky-500",
  causeeffect: "text-green-600   border-green-500",
  mainidea:    "text-violet-700  border-violet-600",
  igotit:      "text-emerald-600 border-emerald-500",
  turnreading: "text-violet-600  border-violet-500",
  focusblur:   "text-slate-800   border-slate-700",
}

export default function App() {
  const {
    state, setActiveView, setContent, setLanguage, setDifficulty,
    toggleSidebar, toggleAudio, toggleOutput, generateContent,
    newDocument, loadDocument, useSampleContent, updateDocumentTitle,
  } = useAppState()

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: APP_CONFIG.colors.bg }}>
      <Sidebar
        isOpen={state.sidebarOpen}
        appKind={state.kind}
        activeView={state.activeView}
        documents={state.documents}
        onViewChange={setActiveView}
        onNewDocument={newDocument}
        onLoadDocument={loadDocument}
        onClose={toggleSidebar}
      />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden  h-full">
        <Navbar
          documentTitle={state.activeDocument?.title ?? ""}
          language={state.language}
          audioEnabled={state.audioEnabled}
          onLanguageChange={setLanguage}
          onAudioToggle={toggleAudio}
          onSidebarToggle={toggleSidebar}
          onTitleChange={updateDocumentTitle}
        />

        {/* View Tab Bar — visible when generated */}
        {state.kind === "generated" && (
          <div className="bg-white border-b border-slate-200 flex gap-0 overflow-x-auto scrollbar-none shrink-0">
            {APP_CONFIG.views.map(view => {
              const isActive = state.activeView === view.id
              return (
                <button
                  key={view.id}
                  onClick={() => setActiveView(view.id as ViewId)}
                  className={`
                    flex items-center gap-1.5 px-4 py-3 text-xs font-semibold whitespace-nowrap
                    border-b-2 transition-all
                    ${isActive
                      ? `${TAB_ACTIVE[view.id]} bg-slate-50`
                      : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                    }
                  `}
                >
                  <span>{view.icon}</span>
                  <span>{view.label}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Main scrollable area */}
        <main className="flex-1 overflow-y-auto h-full">
          {state.kind === "input" && (
            <InputPanel
              content={state.content}
              difficulty={state.difficulty}
              selectedOutputs={state.selectedOutputs}
              isGenerating={false}
              onContentChange={setContent}
              onDifficultyChange={setDifficulty}
              onToggleOutput={toggleOutput}
              onGenerate={generateContent}
              onUseSample={useSampleContent}
            />
          )}

          {state.kind === "generating" && (
            <div className="flex items-center justify-center h-full min-h-[60vh]">
              <div className="text-center space-y-4">
                <div className="text-6xl animate-bounce">✨</div>
                <h2 className="text-xl font-extrabold text-slate-800">Generating Learning Content</h2>
                <p className="text-slate-500 text-sm max-w-xs mx-auto">
                  AI is transforming your story into Mind Maps, Cards, Quizzes, and more…
                </p>
                <div className="flex justify-center gap-1 mt-2">
                  {APP_CONFIG.views.map((v, i) => (
                    <div
                      key={v.id}
                      className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce"
                      style={{ animationDelay: `${i * 0.1}s` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {state.kind === "generated" && (
            <ViewRenderer
              view={state.activeView}
              data={state.generatedContent}
              status={state.viewStatus[state.activeView]}
            />
          )}
        </main>

        {/* Bottom action bar */}
        {/* {state.kind === "generated" && (
          <BottomBar activeView={state.activeView} onAction={id => console.log("action:", id)} />
        )} */}
      </div>
    </div>
  )
}
