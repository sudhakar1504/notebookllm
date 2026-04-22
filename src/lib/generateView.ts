/**
 * src/lib/generateView.ts
 *
 * Orchestrates one Gemini call per view.
 * Each view gets a focused prompt + the exact JSON schema it expects.
 *
 * To add a new view:
 *   1. Add its prompt function below.
 *   2. Add a case in generateView().
 *
 * Usage (inside useAppState):
 *   const partial = await generateView("mindmap", story, difficulty, language)
 *   setState(s => ({ ...s, generatedContent: { ...s.generatedContent, ...partial } }))
 */

import { geminiJSON } from "./gemini"
import type {
  ViewId, DifficultyLevel, Language,
  MindMapData, LearningCard, KeyPoint, FlowStep, QnAItem,
  AudioTrack, QuizQuestion, SyllableCard, ChunkData, HighlightReadingData,
  PredictionData, EchoSentence, SimplifyItem, RepeatSentence, StoryBreakdown,
  ImportanceQuestion, WhyEvent, BeforeAfterItem, CauseEffectPair, MainIdeaData,
  IGotItData, TurnReadingData, FocusBlurData,
} from "../types"

// ─── Return type ──────────────────────────────────────────────────────────────
// Each call returns only the one key it generated.
// The caller merges it into generatedContent in state.

type ViewResult = Partial<{
  mindmap:     MindMapData
  cards:       LearningCard[]
  keypoints:   KeyPoint[]
  flow:        FlowStep[]
  qa:          QnAItem[]
  audio:       AudioTrack[]
  quiz:        QuizQuestion[]
  syllable:    SyllableCard[]
  chunking:    ChunkData[]
  highlight:   HighlightReadingData[]
  prediction:  PredictionData[]
  echo:        EchoSentence[]
  simple:      SimplifyItem[]
  repeat:      RepeatSentence[]
  breakdown:   StoryBreakdown[]
  importance:  ImportanceQuestion[]
  why:         WhyEvent[]
  beforeafter: BeforeAfterItem[]
  causeeffect: CauseEffectPair[]
  mainidea:    MainIdeaData
  igotit:      IGotItData
  turnreading: TurnReadingData
  focusblur:   FocusBlurData
}>

// ─── Main dispatcher ──────────────────────────────────────────────────────────

export async function generateView(
  viewId: ViewId,
  story: string,
  difficulty: DifficultyLevel,
  language: Language,
): Promise<ViewResult> {
  const d = difficulty
  const l = language

  switch (viewId) {

    case "mindmap":
      return { mindmap: await geminiJSON<MindMapData>(mindmapPrompt(story, d, l), viewId) }

    case "cards":
      return { cards: await geminiJSON<LearningCard[]>(cardsPrompt(story, d), viewId) }

    case "keypoints":
      return { keypoints: await geminiJSON<KeyPoint[]>(keypointsPrompt(story, d), viewId) }

    case "flow":
      return { flow: await geminiJSON<FlowStep[]>(flowPrompt(story, d), viewId) }

    case "qa":
      return { qa: await geminiJSON<QnAItem[]>(qaPrompt(story, d), viewId) }

    case "audio":
      return { audio: await geminiJSON<AudioTrack[]>(audioPrompt(story), viewId) }

    case "quiz":
      return { quiz: await geminiJSON<QuizQuestion[]>(quizPrompt(story, d), viewId) }

    case "syllable":
      return { syllable: await geminiJSON<SyllableCard[]>(syllablePrompt(story, d), viewId) }

    case "chunking":
      return { chunking: await geminiJSON<ChunkData[]>(chunkingPrompt(story, d), viewId) }

    case "highlight":
      return { highlight: await geminiJSON<HighlightReadingData[]>(highlightPrompt(story, d), viewId) }

    case "prediction":
      return { prediction: await geminiJSON<PredictionData[]>(predictionPrompt(story), viewId) }

    case "echo":
      return { echo: await geminiJSON<EchoSentence[]>(echoPrompt(story, d), viewId) }

    case "simple":
      return { simple: await geminiJSON<SimplifyItem[]>(simplePrompt(story, d), viewId) }

    case "repeat":
      return { repeat: await geminiJSON<RepeatSentence[]>(repeatPrompt(story, d), viewId) }

    case "breakdown":
      return { breakdown: await geminiJSON<StoryBreakdown[]>(breakdownPrompt(story), viewId) }

    case "importance":
      return { importance: await geminiJSON<ImportanceQuestion[]>(importancePrompt(story, d), viewId) }

    case "why":
      return { why: await geminiJSON<WhyEvent[]>(whyPrompt(story, d), viewId) }

    case "beforeafter":
      return { beforeafter: await geminiJSON<BeforeAfterItem[]>(beforeAfterPrompt(story), viewId) }

    case "causeeffect":
      return { causeeffect: await geminiJSON<CauseEffectPair[]>(causeEffectPrompt(story, d), viewId) }

    case "mainidea":
      return { mainidea: await geminiJSON<MainIdeaData>(mainIdeaPrompt(story), viewId) }

    case "igotit":
      return { igotit: await geminiJSON<IGotItData>(igotitPrompt(story, d), viewId) }

    case "turnreading":
      return { turnreading: await geminiJSON<TurnReadingData>(turnReadingPrompt(story, d), viewId) }

    case "focusblur":
      return { focusblur: await geminiJSON<FocusBlurData>(focusBlurPrompt(story, d), viewId) }

    default:
      return {}
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PROMPTS
// Each prompt function:
//   1. Tells Gemini its role
//   2. Passes the story
//   3. Shows an exact JSON example so the model returns the right shape
// ─────────────────────────────────────────────────────────────────────────────

function mindmapPrompt(story: string, d: DifficultyLevel, l: Language) {
  const lang = l === "EN" ? "English" : l === "TA" ? "Tamil" : "Hindi"
  return `
You are a children's reading teacher. Analyse this story and build a mind map.
Write all labels and meanings in ${lang}.
Difficulty: ${d} (easy=max 3 children per branch, hard=up to 7).

STORY:
"""
${story}
"""

Return ONLY this JSON shape:
{
  "center": "Story Title",
  "branches": [
    { "id": "characters", "label": "Characters", "color": "#6366f1", "children": ["Name1"] },
    { "id": "setting",    "label": "Setting",    "color": "#10b981", "children": ["Place1"] },
    { "id": "events",     "label": "Key Events", "color": "#f59e0b", "children": ["Event1"] },
    { "id": "themes",     "label": "Themes",     "color": "#ec4899", "children": ["Theme1"] },
    { "id": "moral",      "label": "Moral",      "color": "#8b5cf6", "children": ["Lesson1"] }
  ],
  "tree": {
    "id": "root", "label": "Story Title",
    "syllables": "Sto·ry Ti·tle",
    "meaning": "One sentence summary.",
    "children": [
      {
        "id": "characters", "label": "Characters",
        "syllables": "Char·ac·ters",
        "meaning": "Animals/people in the story.",
        "children": [
          { "id": "c1", "label": "The Lion", "syllables": "Li·on", "meaning": "The main character." }
        ]
      }
    ]
  }
}`.trim()
}

function cardsPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "3–4" : d === "medium" ? "5–6" : "7–8"
  return `
You are a children's flashcard creator. Create ${count} learning cards for this story.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "title": "The Lion", "content": "A mighty animal who showed kindness.", "syllables": "Li·on", "emoji": "🦁" }
]
Rules: syllables = title word with · separator. emoji = one matching emoji.`.trim()
}

function keypointsPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "3" : d === "medium" ? "5–6" : "6–8"
  return `
Extract ${count} key points from this story.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "title": "Short title", "content": "One sentence.", "icon": "👟" }
]`.trim()
}

function flowPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "4–5" : d === "medium" ? "6–7" : "8–10"
  return `
Break this story into ${count} sequential steps.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "step": 1, "title": "Step title", "description": "What happens in one clear sentence.", "icon": "😴" }
]`.trim()
}

function qaPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "3 simple who/what questions" : d === "medium" ? "5 questions including why/how" : "7 questions including inference"
  return `
Create ${count} for this story.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "question": "Why did X happen?", "answer": "Because..." }
]`.trim()
}

function audioPrompt(story: string) {
  return `
Split this story into 4–6 narration segments for audio playback.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "title": "Introduction", "duration": "0:45", "content": "The narration text for this segment." }
]
Rules: estimate duration at ~130 words per minute.`.trim()
}

function quizPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "3, obvious answers" : d === "medium" ? "5" : "7, tricky distractors"
  return `
Create ${count} multiple-choice questions for this story. Always 4 options.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "question": "What woke the lion up?",
    "options": ["Thunder", "A mouse", "Rain", "A hunter"],
    "correctIndex": 1,
    "explanation": "The mouse ran over the lion's nose."
  }
]
correctIndex = 0-based index of the correct option.`.trim()
}

function syllablePrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "10–12 simple words (1–2 syllables)" : d === "medium" ? "15–18 words" : "20+ words"
  return `
Extract ${count} from this story and break them into syllables.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "word": "jungle", "syllables": "jun·gle" }
]
Use · (U+00B7 middle dot) between syllables.`.trim()
}

function chunkingPrompt(story: string, d: DifficultyLevel) {
  return `
Split this story into reading chunks. Difficulty: ${d}.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "text": "The lion was sleeping.",
    "chunks": ["The lion", "was sleeping"],
    "words": [
      { "word": "The",      "syllables": "The"      },
      { "word": "lion",     "syllables": "li·on"    },
      { "word": "sleeping", "syllables": "sleep·ing" }
    ]
  }
]
chunks = natural phrases of 3–5 words each.`.trim()
}

function highlightPrompt(story: string, d: DifficultyLevel) {
  return `
Prepare this story for karaoke-style reading. Difficulty: ${d}.

STORY: """${story}"""

Return ONLY a JSON array (one object per paragraph):
[
  {
    "id": "1",
    "paragraph": "The lion was very hungry.",
    "words": [
      { "text": "The",    "startChar": 0,  "endChar": 2,  "isDifficult": false },
      { "text": "hungry", "startChar": 18, "endChar": 23, "isDifficult": true, "syllables": "hun·gry" }
    ]
  }
]
startChar/endChar = character index within the paragraph string.
isDifficult = true for words a child at ${d} level may struggle with.`.trim()
}

function predictionPrompt(story: string) {
  return `
Create 4–6 word prediction exercises from this story.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "prefix": "The lion was very", "hiddenWord": "hungry" }
]
hiddenWord = a meaningful content word (not "the", "a", "is").`.trim()
}

function echoPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "6–8 short sentences (under 8 words)" : d === "medium" ? "8–10 sentences" : "10–12 longer sentences"
  return `
Select ${count} for echo reading practice.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "sentence": "The lion was sleeping under a tree.",
    "words": ["The", "lion", "was", "sleeping", "under", "a", "tree"]
  }
]
words array must match exactly the words in sentence (no punctuation inside words).`.trim()
}

function simplePrompt(story: string, d: DifficultyLevel) {
  return `
Find 4–7 complex sentences and simplify them step by step. Difficulty: ${d}.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "complex": "The magnanimous lion released the trembling mouse.",
    "parts": ["The lion was generous", "He let the mouse go"],
    "swaps": [
      { "original": "magnanimous", "simple": "very kind" },
      { "original": "released",    "simple": "let go"    }
    ],
    "simple": ["The kind lion let the mouse go free."]
  }
]`.trim()
}

function repeatPrompt(story: string, d: DifficultyLevel) {
  return `
Select 8–12 sentences for repeat-reading practice. Difficulty: ${d}.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "sentence": "The lion roared loudly in the jungle.",
    "words": ["The", "lion", "roared", "loudly", "in", "the", "jungle"],
    "focusWord": "roared"
  }
]
focusWord = the most important or difficult word in the sentence.`.trim()
}

function breakdownPrompt(story: string) {
  return `
Break this story into 3–4 parts and answer WHO WHAT WHERE WHEN WHY HOW for each.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "title": "Part 1 — The Meeting",
    "excerpt": "The relevant paragraph.",
    "entries": [
      { "key": "who",   "answer": "The lion and the mouse", "detail": "Kid-friendly detail." },
      { "key": "what",  "answer": "They met by accident",   "detail": "Extra detail." },
      { "key": "where", "answer": "Under a tree",            "detail": "Extra detail." },
      { "key": "when",  "answer": "One afternoon",           "detail": "Extra detail." },
      { "key": "why",   "answer": "The mouse was playing",   "detail": "Extra detail." },
      { "key": "how",   "answer": "By running over his nose","detail": "Extra detail." }
    ]
  }
]
All 6 keys required per part. detail = 1 simple child-friendly sentence.`.trim()
}

function importancePrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "4" : d === "medium" ? "5" : "6"
  return `
Create ${count} "important vs not important" sentence exercises.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "context": "Short paragraph giving context.",
    "sentences": [
      { "id": "1a", "text": "The lion caught the mouse.", "isImportant": true,  "reason": "Kid-friendly reason." },
      { "id": "1b", "text": "The lion had a brown mane.", "isImportant": false, "reason": "Kid-friendly reason." },
      { "id": "1c", "text": "The mouse promised to help.", "isImportant": true, "reason": "Kid-friendly reason." }
    ]
  }
]
Each group needs exactly 3 sentences (mix important/not-important).`.trim()
}

function whyPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "4" : d === "medium" ? "5–6" : "7"
  return `
Create ${count} "why did this happen?" items from story events.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "event": "The lion let the mouse go free.",
    "answer": "Because the lion was feeling generous.",
    "simpleExplanation": "The lion was in a good mood and decided to be kind."
  }
]
simpleExplanation = rephrase for a young child (no big words).`.trim()
}

function beforeAfterPrompt(story: string) {
  return `
Create 4–6 before-and-after pairs showing how things changed in this story.

STORY: """${story}"""

Return ONLY a JSON array:
[
  {
    "id": "1",
    "event": "The lion meets the mouse",
    "before": "The lion was angry and wanted to eat the mouse.",
    "after": "The lion decided to be kind and let the mouse go."
  }
]`.trim()
}

function causeEffectPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "4" : d === "medium" ? "5–6" : "7"
  return `
Find ${count} cause-and-effect relationships in this story.

STORY: """${story}"""

Return ONLY a JSON array:
[
  { "id": "1", "cause": "The mouse ran over the lion's nose.", "effect": "The lion woke up angry." }
]`.trim()
}

function mainIdeaPrompt(story: string) {
  return `
Identify the main idea of this story and create a multiple-choice question.

STORY: """${story}"""

Return ONLY this single JSON object:
{
  "question": "What is the main idea of this story?",
  "correctAnswer": "Even small creatures can help mighty ones when shown kindness.",
  "wrongOptions": [
    "Lions are the strongest animals in the jungle.",
    "Mice should stay away from sleeping lions.",
    "Hunters use nets to catch animals."
  ],
  "simpleExplanation": "The story teaches us that being kind to others can come back to help you."
}
wrongOptions = 3 plausible but clearly wrong choices.`.trim()
}

function igotitPrompt(story: string, d: DifficultyLevel) {
  const count = d === "easy" ? "5" : d === "medium" ? "6" : "8"
  return `
Create ${count} self-check comprehension items.

STORY: """${story}"""

Return ONLY this JSON:
{
  "items": [
    {
      "id": "1",
      "sentence": "A key sentence from the story.",
      "simpleVersion": "Same idea in easier words.",
      "hint": "A clue to help the child understand.",
      "checkQuestion": "A simple question to verify understanding.",
      "checkOptions": ["Wrong option", "Correct answer", "Wrong option"],
      "checkCorrectIndex": 1
    }
  ]
}
checkOptions = always 3 options. checkCorrectIndex = 0-based index of correct answer.`.trim()
}

function turnReadingPrompt(story: string, d: DifficultyLevel) {
  const wordCount = d === "easy" ? "6–8" : d === "medium" ? "8–12" : "12–16"
  return `
Split this story into 5–8 pairs of lines for turn-based reading.
Each pair: AI reads the first line, child reads the second line.
Line length: ${wordCount} words each. Difficulty: ${d}.

STORY: """${story}"""

Return ONLY this JSON:
{
  "pairs": [
    {
      "id": "tr1",
      "systemLine": "Once upon a time a lion slept under a tree.",
      "systemWords": ["Once", "upon", "a", "time", "a", "lion", "slept", "under", "a", "tree"],
      "childLine": "A small mouse was playing nearby.",
      "childWords": ["A", "small", "mouse", "was", "playing", "nearby"],
      "wordHints": {
        "nearby": { "meaning": "not far away", "emoji": "📍" }
      }
    }
  ]
}
wordHints = hints for 2–4 potentially tricky words in the child line only.`.trim()
}

function focusBlurPrompt(story: string, d: DifficultyLevel) {
  const maxWords = d === "easy" ? "10" : d === "medium" ? "14" : "18"
  const lineCount = d === "easy" ? "10–15" : "12–18"
  return `
Split this story into ${lineCount} short reading lines, max ${maxWords} words each.
Break at natural clause boundaries, never mid-phrase.

STORY: """${story}"""

Return ONLY this JSON:
{
  "lines": [
    {
      "id": "fl1",
      "text": "Once upon a time, a lion lived in the jungle.",
      "words": ["Once", "upon", "a", "time", "a", "lion", "lived", "in", "the", "jungle"]
    }
  ]
}
words = split text on spaces, keep punctuation attached to its word.`.trim()
}
