export type ViewId = "mindmap" | "cards" | "keypoints" | "flow" | "qa" | "audio" | "quiz" | "syllable" | "chunking" | "highlight" | "prediction" | "echo" | "simple" | "repeat" | "breakdown" | "importance" | "why" | "beforeafter" | "causeeffect" | "mainidea" | "igotit" | "turnreading" | "focusblur"
export type DifficultyLevel = "easy" | "medium" | "hard"
export type Language = "EN" | "TA" | "HI"
export type AppStateKind = "input" | "generating" | "generated"

export interface Document {
  id: string
  title: string
  content: string
  createdAt: Date
}

// ── Mind Map ─────────────────────────────────────────────────────
export interface MindMapBranch {
  id: string
  label: string
  color: string
  children: string[]
}

/** Recursive tree node for the interactive mind map */
export interface MindMapTreeNode {
  id: string
  label: string
  syllables?: string   // e.g. "Char·ac·ters"
  meaning?: string     // definition shown in popup
  children?: MindMapTreeNode[]
}

export interface MindMapData {
  center: string
  branches: MindMapBranch[]   // legacy flat structure (unused by new view)
  tree: MindMapTreeNode       // tree structure used by MindMapView
}

// ── Cards ────────────────────────────────────────────────────────
export interface LearningCard {
  id: string
  title: string
  content: string
  syllables?: string
  emoji?: string
}

// ── Key Points ───────────────────────────────────────────────────
export interface KeyPoint {
  id: string
  title: string
  content: string
  icon?: string
}

// ── Flow ─────────────────────────────────────────────────────────
export interface FlowStep {
  id: string
  step: number
  title: string
  description: string
  icon?: string
}

// ── Q&A ──────────────────────────────────────────────────────────
export interface QnAItem {
  id: string
  question: string
  answer: string
}

// ── Audio ────────────────────────────────────────────────────────
export interface AudioTrack {
  id: string
  title: string
  duration: string
  content: string
}

// ── Quiz ─────────────────────────────────────────────────────────
export interface QuizQuestion {
  id: string
  question: string
  options: string[]
  correctIndex: number
  explanation?: string
}

// ── Syllable ───────────────────────────────────────────────────────
export interface SyllableCard {
  id: string
  word: string
  syllables: string
}

// ── Chunk Reading ──────────────────────────────────────────────────
export interface ChunkData {
  id: string
  text: string
  chunks: string[]
  words: { word: string; syllables: string }[]
}

// ── Highlight Reading ────────────────────────────────────────────────
export interface HighlightWord {
  text: string
  startChar: number // Index in the full paragraph
  endChar: number
  isDifficult?: boolean
  syllables?: string
}

export interface HighlightReadingData {
  id: string
  paragraph: string
  words: HighlightWord[]
}

// ── Prediction ───────────────────────────────────────────────────
export interface PredictionData {
  id: string
  prefix: string
  hiddenWord: string
}

// ── Why Analysis ────────────────────────────────────────────────
export interface WhyEvent {
  id: string
  event: string
  answer: string
  simpleExplanation: string
}

// ── Before & After ───────────────────────────────────────────────
export interface BeforeAfterItem {
  id: string
  event: string
  before: string
  after: string
}

// ── Cause & Effect ───────────────────────────────────────────────
export interface CauseEffectPair {
  id: string
  cause: string
  effect: string
}

// ── Main Idea ────────────────────────────────────────────────────
export interface MainIdeaData {
  question: string
  correctAnswer: string
  wrongOptions: string[]
  simpleExplanation: string
}

// ── Important vs Not Important ───────────────────────────────────
export interface ImportanceSentence {
  id: string
  text: string
  isImportant: boolean
  reason: string        // kid-friendly explanation
}

export interface ImportanceQuestion {
  id: string
  context: string       // short story paragraph these sentences come from
  sentences: ImportanceSentence[]
}

// ── Story Breakdown ──────────────────────────────────────────────
export type BreakdownKey = "who" | "what" | "where" | "when" | "why" | "how"

export interface BreakdownEntry {
  key: BreakdownKey
  answer: string
  detail?: string   // extra explanation for the child
}

export interface StoryBreakdown {
  id: string
  title: string     // e.g. "Part 1"
  excerpt: string   // the paragraph being analysed
  entries: BreakdownEntry[]
}

// ── Explain Simply ───────────────────────────────────────────────
export interface WordSwap {
  original: string
  simple: string
}

export interface SimplifyItem {
  id: string
  complex: string         // original hard sentence
  parts: string[]         // step 1: broken into clauses
  swaps: WordSwap[]       // step 2: hard → easy word replacements
  simple: string[]        // step 3: final simple sentences
}

// ── Repeat Until You Get It ──────────────────────────────────────
export interface RepeatSentence {
  id: string
  sentence: string
  words: string[]         // clean word list for comparison
  focusWord?: string      // word to especially stress in hints
}

// ── Echo Reading ─────────────────────────────────────────────────
export interface EchoSentence {
  id: string
  sentence: string
  words: string[]
}

// ── Focus Blur ───────────────────────────────────────────────────
export interface FocusLine {
  id: string
  text: string
  words: string[]  // pre-split so TTS boundary can highlight word-by-word
}

export interface FocusBlurData {
  lines: FocusLine[]
}

// ── Turn-by-Turn Reading ─────────────────────────────────────────
export interface TurnReadingPair {
  id: string
  systemLine: string    // AI reads this line aloud
  systemWords: string[]
  childLine: string     // Child reads this line
  childWords: string[]
  // explanations for specific child words that might be tricky
  wordHints: Record<string, { meaning: string; emoji?: string }>
}

export interface TurnReadingData {
  pairs: TurnReadingPair[]
}

// ── I Got It ─────────────────────────────────────────────────────
export interface IGotItSentence {
  id: string
  sentence: string          // sentence the child reads/hears
  simpleVersion: string     // simpler restatement shown on "Not Yet"
  hint: string              // extra hint if child is still stuck
  checkQuestion: string     // quick comprehension check after "I Got It!"
  checkOptions: string[]    // 2–3 options for the check
  checkCorrectIndex: number // index into checkOptions
}

export interface IGotItData {
  items: IGotItSentence[]
}

// ── Aggregated ───────────────────────────────────────────────────
export interface GeneratedContent {
  mindmap:   MindMapData
  cards:     LearningCard[]
  keypoints: KeyPoint[]
  flow:      FlowStep[]
  qa:        QnAItem[]
  audio:     AudioTrack[]
  quiz:      QuizQuestion[]
  syllable:  SyllableCard[]
  chunking:  ChunkData[]
  highlight: HighlightReadingData[]
  prediction: PredictionData[]
  echo:       EchoSentence[]
  simple:     SimplifyItem[]
  repeat:     RepeatSentence[]
  breakdown:  StoryBreakdown[]
  importance:   ImportanceQuestion[]
  why:          WhyEvent[]
  beforeafter:  BeforeAfterItem[]
  causeeffect:  CauseEffectPair[]
  mainidea:     MainIdeaData
  igotit:       IGotItData
  turnreading:  TurnReadingData
  focusblur:    FocusBlurData
}

export type ViewStatus = "idle" | "loading" | "loaded" | "error"

export interface AppState {
  kind:             AppStateKind
  activeView:       ViewId
  activeDocument:   Document | null
  documents:        Document[]
  content:          string
  language:         Language
  difficulty:       DifficultyLevel
  selectedOutputs:  ViewId[]
  generatedContent: Partial<GeneratedContent>
  viewStatus:       Record<ViewId, ViewStatus>
  sidebarOpen:      boolean
  audioEnabled:     boolean
}
