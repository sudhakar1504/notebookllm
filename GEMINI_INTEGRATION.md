# BookLLM — Google AI Studio (Gemini) Integration Guide

This document is the step-by-step plan for replacing mock data with real
Gemini API calls. Read this before touching any code.

---

## Table of Contents

1. [Developer Mode Flag](#1-developer-mode-flag)
2. [Architecture Overview](#2-architecture-overview)
3. [Loading Screen Plan](#3-loading-screen-plan)
4. [State Caching Strategy](#4-state-caching-strategy)
5. [Gemini API Setup](#5-gemini-api-setup)
6. [Per-View Prompt + JSON Schema](#6-per-view-prompt--json-schema)
7. [Implementation Checklist](#7-implementation-checklist)

---

## 1. Developer Mode Flag

Add one flag to `src/config/app.config.ts`:

```ts
// src/config/app.config.ts
export const APP_CONFIG = {
  // ── Developer settings ──────────────────────────────────────
  dev: {
    mockData: true,   // ← true  = use static mock (current behavior)
                      //   false = use Gemini API (real data)
  },
  // ... rest of config unchanged
}
```

**Rule:** every place that currently calls `generateMockContent()` must first
check `APP_CONFIG.dev.mockData`. If `true` → call mock. If `false` → call API.

Only one file calls `generateMockContent()`:
`src/hooks/useAppState.ts` line 42 inside `generateContent`.

---

## 2. Architecture Overview

### Current flow
```
InputPanel → generateContent() → generateMockContent() → all 23 views at once
```

### New flow
```
InputPanel
  └─ generateContent()
       ├─ if (APP_CONFIG.dev.mockData) → generateMockContent()   [unchanged]
       └─ else → geminiGenerateAll(text, difficulty, language, selectedOutputs)
                      │
                      ├─ for each selectedOutput:
                      │     geminiGenerateView(viewId, text, ...)
                      │     → update state.generatedContent[viewId] as each arrives
                      │
                      └─ when all done → kind = "generated"
```

### Key principle — generate per view, stream results in

Do **not** ask Gemini for all 23 views in a single prompt.
Each view is its own API call with its own focused prompt.
This means:
- Views that finish early can render immediately
- A failed view doesn't block all others
- Token cost is lower (only generate selected views)

---

## 3. Loading Screen Plan

### Global loading (input → generating)

The existing `"generating"` state in `useAppState` covers this.
Current animated spinner stays unchanged.

### Per-view loading (while that specific view's data arrives)

`GeneratedContent` keys become nullable:

```ts
// src/types/index.ts — change the Aggregated section
export interface GeneratedContent {
  mindmap?:     MindMapData         // undefined = not yet fetched
  cards?:       LearningCard[]
  keypoints?:   KeyPoint[]
  // ... all 23 views become optional (?)
}
```

Each view component receives `data | undefined`. When `undefined`, show its
own skeleton loader instead of the real content.

**Skeleton pattern (copy this in every view):**

```tsx
// Top of each view component
if (!data) {
  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4 animate-pulse">
      <div className="h-8 bg-slate-200 rounded-xl w-1/2" />
      <div className="h-32 bg-slate-100 rounded-2xl" />
      <div className="h-32 bg-slate-100 rounded-2xl" />
    </div>
  )
}
```

### Tab bar badge

While a view is still loading, show a spinner dot on its tab:

```tsx
// In App.tsx tab bar
<button ...>
  <span>{view.icon}</span>
  <span>{view.label}</span>
  {state.generatedContent?.[view.id as ViewId] === undefined && state.kind === "generating" && (
    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse ml-1" />
  )}
</button>
```

---

## 4. State Caching Strategy

### Within a session (React state)

`state.generatedContent` in `useAppState` already holds all generated data.
Switching tabs never re-fetches — the data stays in state until the user
clicks "New Document".

```ts
// In generateContent() — check cache before calling API
const generateView = async (viewId: ViewId) => {
  // If data already exists for this view, skip the API call
  if (state.generatedContent?.[viewId] != null) return

  const result = await geminiGenerateView(viewId, state.content, ...)
  setState(s => ({
    ...s,
    generatedContent: { ...s.generatedContent, [viewId]: result }
  }))
}
```

### Across sessions (localStorage)

```ts
// src/lib/cache.ts  (create this file)

const CACHE_KEY = "bookllm_cache_v1"

interface CacheEntry {
  storyHash: string           // SHA-256 of input text (first 200 chars)
  difficulty: DifficultyLevel
  language: Language
  content: Partial<GeneratedContent>
  savedAt: string             // ISO 8601
}

export function saveToCache(entry: CacheEntry) {
  try {
    const all = loadAllCache()
    // Keep max 10 entries, drop oldest
    const trimmed = [entry, ...all].slice(0, 10)
    localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed))
  } catch { /* storage full — skip */ }
}

export function loadFromCache(
  storyHash: string,
  difficulty: DifficultyLevel,
  language: Language
): Partial<GeneratedContent> | null {
  const all = loadAllCache()
  return all.find(e =>
    e.storyHash === storyHash &&
    e.difficulty === difficulty &&
    e.language === language
  )?.content ?? null
}

function loadAllCache(): CacheEntry[] {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "[]") }
  catch { return [] }
}

// Simple hash: use first 200 chars of story as fingerprint
export function storyHash(text: string) {
  return text.trim().slice(0, 200)
}
```

**In `generateContent()`:**

```ts
// Before calling Gemini, check cache
const hash = storyHash(state.content)
const cached = loadFromCache(hash, state.difficulty, state.language)
if (cached) {
  setState(s => ({ ...s, kind: "generated", generatedContent: cached as GeneratedContent }))
  return
}
```

---

## 5. Gemini API Setup

### Model & SDK

This project uses the **`@google/generative-ai`** npm package — the same SDK
used in `gemma.html`. The model is **`gemma-4-26b-a4b-it`** via Google AI Studio.

```
npm install @google/generative-ai    ← already installed
```

### API key — two options

| Option | Where | When to use |
|--------|-------|-------------|
| `app.config.ts` `ai.apiKey` | Committed to repo | Development / quick testing |
| `VITE_GEMINI_API_KEY` in `.env.local` | Git-ignored | Staging / production |

The key in `app.config.ts` is the fallback. The env variable always wins.

```
# .env.local  (git-ignored — create this file)
VITE_GEMINI_API_KEY=AIzaSyCrfdKGdjCTvqdGdBYZYB0NWv9X3gNE2JY
```

### How the centralized API layer works

Everything lives in **`src/lib/gemini.ts`** (already created).

```ts
// src/lib/gemini.ts — key pieces

import { GoogleGenerativeAI } from "@google/generative-ai"
import { APP_CONFIG } from "../config/app.config"

// 1. Key: env variable first, config fallback second
const apiKey = import.meta.env.VITE_GEMINI_API_KEY ?? APP_CONFIG.ai.apiKey

// 2. SDK client (singleton)
const genAI = new GoogleGenerativeAI(apiKey)

// 3. Model with all settings from app.config.ts
const model = genAI.getGenerativeModel({
  model: APP_CONFIG.ai.model,                      // "gemma-4-26b-a4b-it"
  systemInstruction: APP_CONFIG.ai.systemInstruction, // "Output raw JSON only..."
  generationConfig: {
    responseMimeType: "application/json",           // forces clean JSON, no markdown
    temperature:      APP_CONFIG.ai.temperature,    // 0.4
    maxOutputTokens:  APP_CONFIG.ai.maxOutputTokens, // 8192
  },
})

// 4. Public function — call this from anywhere
export async function geminiJSON<T>(prompt: string, viewId?: string): Promise<T> {
  const result   = await model.generateContent(prompt)
  const text     = result.response.text()
  return JSON.parse(text) as T
}
```

This mirrors exactly what `gemma.html` does:
```js
// gemma.html (reference)
const model = genAI.getGenerativeModel({
  model: "gemma-4-26b-a4b-it",
  systemInstruction: "Output raw JSON only. No markdown, no talk, No prose.",
  generationConfig: { responseMimeType: "application/json" }
})
const result = await model.generateContent(prompt)
const text   = result.response.text()
```

### Change model or settings

Edit only `app.config.ts` — never hunt through source files:

```ts
ai: {
  apiKey:          "...",
  model:           "gemma-4-26b-a4b-it",  // swap model here
  temperature:     0.4,
  maxOutputTokens: 8192,
  systemInstruction: "Output raw JSON only. No markdown, no talk, No prose.",
},
```

### Per-view orchestrator

**`src/lib/generateView.ts`** (already created) dispatches to the right prompt
for each view and returns a typed partial result:

```ts
// Usage in useAppState.ts:
const partial = await generateView("mindmap", story, difficulty, language)
// partial = { mindmap: MindMapData }
// merge into state.generatedContent
```

---

## 6. Per-View Prompt + JSON Schema

For each view, paste this section into `src/prompts/<viewId>.ts`.
The prompt has three parts:
1. **Role** — what kind of expert Gemini should act as
2. **Task** — what to do with the story
3. **Schema** — exact JSON to return (copy from mock data as example)

---

### 6.1 Mind Map (`mindmap`)

```ts
// src/prompts/mindmap.ts
export function mindmapPrompt(story: string, difficulty: string, language: string) {
  return `
You are a children's reading teacher. Analyse the story and return a mind map as JSON.

STORY:
"""
${story}
"""

DIFFICULTY: ${difficulty}
LANGUAGE: ${language}

Return ONLY this JSON structure (no explanation, no markdown):
{
  "center": "Story Title",
  "branches": [
    { "id": "characters", "label": "Characters", "color": "#6366f1", "children": ["Name1", "Name2"] },
    { "id": "setting",    "label": "Setting",    "color": "#10b981", "children": ["Place1"] },
    { "id": "events",     "label": "Key Events", "color": "#f59e0b", "children": ["Event1", "Event2"] },
    { "id": "themes",     "label": "Themes",     "color": "#ec4899", "children": ["Theme1"] },
    { "id": "moral",      "label": "Moral",      "color": "#8b5cf6", "children": ["Lesson1"] }
  ],
  "tree": {
    "id": "root",
    "label": "Story Title",
    "syllables": "Sto·ry Ti·tle",
    "meaning": "One sentence summary of the story.",
    "children": [
      {
        "id": "characters",
        "label": "Characters",
        "syllables": "Char·ac·ters",
        "meaning": "The animals or people in the story.",
        "children": [
          { "id": "c1", "label": "The Lion", "syllables": "Li·on", "meaning": "The main character." }
        ]
      }
    ]
  }
}

Rules:
- syllables: use · (middle dot) to separate syllables
- meaning: use simple words a 6-year-old would understand
- difficulty easy = max 3 children per branch; hard = up to 7
- language ${language}: write all labels and meanings in ${language === "EN" ? "English" : language === "TA" ? "Tamil" : "Hindi"}
`
}
```

---

### 6.2 Cards (`cards`)

```ts
export function cardsPrompt(story: string, difficulty: string) {
  return `
You are a children's flashcard creator. Create learning cards for this story.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY this JSON (array of objects):
[
  {
    "id": "1",
    "title": "The Lion",
    "content": "A mighty animal who showed unexpected kindness.",
    "syllables": "Li·on",
    "emoji": "🦁"
  }
]

Rules:
- easy: 3–4 cards, simple sentences (max 10 words each)
- medium: 5–6 cards
- hard: 7–8 cards, richer vocabulary
- syllables: break the title word with · separator
- emoji: pick one that matches the card topic
`
}
```

---

### 6.3 Key Points (`keypoints`)

```ts
export function keypointsPrompt(story: string, difficulty: string) {
  return `
Extract the key points from this story as a JSON array.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  { "id": "1", "title": "Short title", "content": "One sentence explanation.", "icon": "👟" }
]

Rules:
- easy: 3 points; medium: 5–6; hard: 6–8
- icon: single emoji that matches the point
`
}
```

---

### 6.4 Flow (`flow`)

```ts
export function flowPrompt(story: string, difficulty: string) {
  return `
Break this story into sequential steps for a child to follow.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  { "id": "1", "step": 1, "title": "Step title", "description": "What happens.", "icon": "😴" }
]

Rules:
- easy: 4–5 steps; medium: 6–7; hard: 8–10
- description: one clear sentence per step
`
}
```

---

### 6.5 Q&A (`qa`)

```ts
export function qaPrompt(story: string, difficulty: string) {
  return `
Create comprehension questions and answers for this story.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  { "id": "1", "question": "Why did X happen?", "answer": "Because..." }
]

Rules:
- easy: 3 simple who/what questions
- medium: 5 questions including why/how
- hard: 7 questions including inference and moral
`
}
```

---

### 6.6 Audio (`audio`)

```ts
export function audioPrompt(story: string) {
  return `
Split this story into narration segments for audio playback.

STORY: """${story}"""

Return ONLY:
[
  { "id": "1", "title": "Introduction", "duration": "0:45", "content": "The narration text for this segment." }
]

Rules:
- 4–6 segments that cover the whole story
- each segment content should be 2–4 sentences
- duration: estimate based on ~130 words per minute reading speed
`
}
```

---

### 6.7 Quiz (`quiz`)

```ts
export function quizPrompt(story: string, difficulty: string) {
  return `
Create a multiple-choice quiz for this story.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "question": "What woke the lion up?",
    "options": ["Thunder", "A mouse", "Rain", "A hunter"],
    "correctIndex": 1,
    "explanation": "The mouse ran over the lion's nose."
  }
]

Rules:
- easy: 3 questions, obvious answers
- medium: 5 questions
- hard: 7 questions with tricky distractors
- correctIndex: 0-based index into options array
- always 4 options
`
}
```

---

### 6.8 Syllable (`syllable`)

```ts
export function syllablePrompt(story: string, difficulty: string) {
  return `
Extract important words from the story and break them into syllables.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  { "id": "1", "word": "jungle", "syllables": "jun·gle" }
]

Rules:
- easy: 10–12 simple words (1–2 syllables)
- medium: 15–18 words (2–3 syllables)
- hard: 20+ words including complex vocabulary
- syllables: use · (U+00B7 middle dot) between each syllable
`
}
```

---

### 6.9 Chunk Reading (`chunking`)

```ts
export function chunkingPrompt(story: string, difficulty: string) {
  return `
Split the story into reading chunks with word-level syllable data.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "text": "The lion was sleeping.",
    "chunks": ["The lion", "was sleeping"],
    "words": [
      { "word": "The",     "syllables": "The"     },
      { "word": "lion",    "syllables": "li·on"   },
      { "word": "was",     "syllables": "was"     },
      { "word": "sleeping","syllables": "sleep·ing"}
    ]
  }
]

Rules:
- easy: 2–3 chunks per paragraph, short sentences only
- chunk = a natural phrase a child can read in one breath (3–5 words)
`
}
```

---

### 6.10 Highlight Reading (`highlight`)

```ts
export function highlightPrompt(story: string, difficulty: string) {
  return `
Prepare the story for karaoke-style highlight reading.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY (one object per paragraph):
[
  {
    "id": "1",
    "paragraph": "The lion was very hungry.",
    "words": [
      { "text": "The",    "startChar": 0,  "endChar": 2,  "isDifficult": false },
      { "text": "lion",   "startChar": 4,  "endChar": 7,  "isDifficult": false, "syllables": "li·on" },
      { "text": "hungry", "startChar": 18, "endChar": 23, "isDifficult": true,  "syllables": "hun·gry" }
    ]
  }
]

Rules:
- startChar / endChar: character index within the paragraph string
- isDifficult: true for words a child at this difficulty level might struggle with
- include syllables only for isDifficult words
`
}
```

---

### 6.11 Prediction (`prediction`)

```ts
export function predictionPrompt(story: string) {
  return `
Create word prediction exercises from this story.

STORY: """${story}"""

Return ONLY:
[
  { "id": "1", "prefix": "The lion was very", "hiddenWord": "hungry" }
]

Rules:
- 4–6 items
- prefix: enough context to make the hidden word predictable but not obvious
- hiddenWord: a meaningful content word (not "the", "a", "is")
`
}
```

---

### 6.12 Echo Reading (`echo`)

```ts
export function echoPrompt(story: string, difficulty: string) {
  return `
Select sentences from the story for echo reading practice.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "sentence": "The lion was sleeping under a tree.",
    "words": ["The", "lion", "was", "sleeping", "under", "a", "tree"]
  }
]

Rules:
- easy: 6–8 short sentences (under 8 words each)
- medium: 8–10 sentences
- hard: 10–12 longer sentences
- words: array must match exactly the words in sentence (split on spaces, no punctuation in words)
`
}
```

---

### 6.13 Explain Simply (`simple`)

```ts
export function simplePrompt(story: string, difficulty: string) {
  return `
Find complex sentences and simplify them step by step.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "complex": "The magnanimous lion decided to release the trembling mouse.",
    "parts": ["The lion was generous", "He decided to let the mouse go"],
    "swaps": [
      { "original": "magnanimous", "simple": "very kind" },
      { "original": "release",     "simple": "let go"    }
    ],
    "simple": ["The kind lion let the mouse go free."]
  }
]

Rules:
- find 4–7 sentences that contain difficult vocabulary
- parts: break into 2–3 simpler clauses
- swaps: hard word → easy word pairs (2–4 per sentence)
- simple: the final simplified version (1–2 short sentences)
`
}
```

---

### 6.14 Repeat Until (`repeat`)

```ts
export function repeatPrompt(story: string, difficulty: string) {
  return `
Select sentences for repeat-reading practice, identifying a focus word in each.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "sentence": "The lion roared loudly in the jungle.",
    "words": ["The", "lion", "roared", "loudly", "in", "the", "jungle"],
    "focusWord": "roared"
  }
]

Rules:
- 8–12 sentences from the story
- focusWord: the most important or difficult word in the sentence
`
}
```

---

### 6.15 Story Breakdown (`breakdown`)

```ts
export function breakdownPrompt(story: string) {
  return `
Break the story into parts and answer WHO WHAT WHERE WHEN WHY HOW for each.

STORY: """${story}"""

Return ONLY:
[
  {
    "id": "1",
    "title": "Part 1 — The Meeting",
    "excerpt": "The relevant paragraph text.",
    "entries": [
      { "key": "who",   "answer": "The lion and the mouse", "detail": "Kid-friendly extra detail." },
      { "key": "what",  "answer": "They met by accident",   "detail": "Extra detail." },
      { "key": "where", "answer": "Under a tree",            "detail": "Extra detail." },
      { "key": "when",  "answer": "One afternoon",           "detail": "Extra detail." },
      { "key": "why",   "answer": "The mouse was playing",   "detail": "Extra detail." },
      { "key": "how",   "answer": "By running over his nose","detail": "Extra detail." }
    ]
  }
]

Rules:
- 3–4 story parts covering beginning, middle, end
- all 6 keys (who/what/where/when/why/how) required per part
- detail: 1 sentence, simple words, friendly for a child
`
}
```

---

### 6.16 Importance (`importance`)

```ts
export function importancePrompt(story: string, difficulty: string) {
  return `
Create "important vs not important" sentence exercises.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "context": "Short story context paragraph.",
    "sentences": [
      { "id": "1a", "text": "The lion caught the mouse.", "isImportant": true,  "reason": "Kid-friendly reason." },
      { "id": "1b", "text": "The lion had a brown mane.", "isImportant": false, "reason": "Kid-friendly reason." }
    ]
  }
]

Rules:
- 4–6 question groups
- each group: 3 sentences (mix of important and not-important)
- reason: simple explanation a child would understand
`
}
```

---

### 6.17 Why? (`why`)

```ts
export function whyPrompt(story: string, difficulty: string) {
  return `
Create "why did this happen?" exercises from story events.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  {
    "id": "1",
    "event": "The lion let the mouse go free.",
    "answer": "Because the lion was feeling generous that day.",
    "simpleExplanation": "The lion was in a good mood and decided to be kind."
  }
]

Rules:
- easy: 4 events; medium: 5–6; hard: 7
- simpleExplanation: rephrase for a young child (no big words)
`
}
```

---

### 6.18 Before & After (`beforeafter`)

```ts
export function beforeAfterPrompt(story: string) {
  return `
Create before-and-after pairs showing how things changed in the story.

STORY: """${story}"""

Return ONLY:
[
  {
    "id": "1",
    "event": "The lion meets the mouse",
    "before": "The lion was angry and wanted to eat the mouse.",
    "after": "The lion decided to be kind and let the mouse go."
  }
]

Rules:
- 4–6 pairs covering key turning points
- before/after: short, clear sentences
`
}
```

---

### 6.19 Cause & Effect (`causeeffect`)

```ts
export function causeEffectPrompt(story: string, difficulty: string) {
  return `
Find cause-and-effect relationships in the story.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
[
  { "id": "1", "cause": "The mouse ran over the lion's nose.", "effect": "The lion woke up angry." }
]

Rules:
- easy: 4 pairs; medium: 5–6; hard: 7
- cause and effect: short, clear sentences
`
}
```

---

### 6.20 Main Idea (`mainidea`)

```ts
export function mainIdeaPrompt(story: string) {
  return `
Identify the main idea of the story and create a multiple-choice question.

STORY: """${story}"""

Return ONLY this single object:
{
  "question": "What is the main idea of this story?",
  "correctAnswer": "Even small creatures can help mighty ones when shown kindness.",
  "wrongOptions": [
    "Lions are the strongest animals in the jungle.",
    "Mice should stay away from sleeping lions.",
    "Hunters use nets to catch animals."
  ],
  "simpleExplanation": "The story teaches us that being kind to others, even when they are small or weak, can come back to help you."
}

Rules:
- wrongOptions: 3 plausible but clearly incorrect options
- simpleExplanation: 1–2 sentences, child-friendly
`
}
```

---

### 6.21 I Got It! (`igotit`)

```ts
export function igotitPrompt(story: string, difficulty: string) {
  return `
Create self-check comprehension items for this story.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY this JSON (array of objects inside an object):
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

Rules:
- 5–8 items covering key story moments
- checkOptions: always 3 options
- checkCorrectIndex: 0-based index of the correct option
`
}
```

---

### 6.22 Turn Reading (`turnreading`)

```ts
export function turnReadingPrompt(story: string, difficulty: string) {
  return `
Split the story into pairs of lines for turn-based reading (AI line + child line alternating).

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY this JSON:
{
  "pairs": [
    {
      "id": "tr1",
      "systemLine": "First sentence (AI reads this).",
      "systemWords": ["First", "sentence", "AI", "reads", "this"],
      "childLine": "Second sentence (child reads this).",
      "childWords": ["Second", "sentence", "child", "reads", "this"],
      "wordHints": {
        "sentence": { "meaning": "a group of words that makes sense", "emoji": "📝" }
      }
    }
  ]
}

Rules:
- 5–8 pairs covering the whole story
- systemWords / childWords: split the sentence on spaces, strip punctuation from individual words
- wordHints: include hints for 2–4 potentially tricky words in the child line
- easy: short lines (6–8 words); hard: longer lines (12–16 words)
`
}
```

---

### 6.23 Focus Blur (`focusblur`)

```ts
export function focusBlurPrompt(story: string, difficulty: string) {
  return `
Split the story into short reading lines for Focus Mode.

STORY: """${story}"""
DIFFICULTY: ${difficulty}

Return ONLY:
{
  "lines": [
    {
      "id": "fl1",
      "text": "Once upon a time, a lion lived in the jungle.",
      "words": ["Once", "upon", "a", "time", "a", "lion", "lived", "in", "the", "jungle"]
    }
  ]
}

Rules:
- easy: 10–15 lines, max 10 words each
- medium: 10–15 lines, max 14 words each
- hard: 12–18 lines, max 18 words each
- words: split text on spaces, keep punctuation attached to its word
- break at natural clause boundaries, not mid-phrase
`
}
```

---

## 7. Implementation Checklist

Work through these steps in order. Check each off before moving to the next.

### Phase 1 — Infrastructure

- [ ] Add `dev.mockData: true` to `APP_CONFIG` in `app.config.ts`
- [ ] Create `.env.local` with `VITE_GEMINI_API_KEY=...`
- [ ] Add `.env.local` to `.gitignore` (check it isn't already committed)
- [ ] Create `src/lib/gemini.ts` with `geminiJSON<T>()` function
- [ ] Create `src/lib/cache.ts` with `saveToCache` / `loadFromCache` / `storyHash`
- [ ] Create `src/prompts/` directory with one `.ts` file per view (23 files)

### Phase 2 — Types

- [ ] Make all keys in `GeneratedContent` optional (`?`) in `types/index.ts`
- [ ] Update `AppState.generatedContent` type to `Partial<GeneratedContent> | null`

### Phase 3 — Loading skeletons

- [ ] Add `if (!data) return <SkeletonLoader />` at the top of all 23 view components
- [ ] Add spinner dot to tab bar for loading views (in `App.tsx`)

### Phase 4 — State & generation

- [ ] Update `useAppState.generateContent()`:
  - Check `APP_CONFIG.dev.mockData` — if `true` keep existing mock path
  - Add cache check (`loadFromCache`) before calling API
  - For each `selectedOutput`, call `geminiGenerateView(viewId, ...)`
  - Update `state.generatedContent[viewId]` as each view finishes
  - Save to cache when all views done (`saveToCache`)

- [ ] Create `src/lib/generateView.ts`:
  ```ts
  export async function generateView(
    viewId: ViewId,
    story: string,
    difficulty: DifficultyLevel,
    language: Language
  ): Promise<Partial<GeneratedContent>> {
    switch (viewId) {
      case "mindmap":     return { mindmap:     await geminiJSON(mindmapPrompt(story, difficulty, language)) }
      case "cards":       return { cards:       await geminiJSON(cardsPrompt(story, difficulty)) }
      // ... all 23 cases
    }
  }
  ```

### Phase 5 — Test

- [ ] Set `dev.mockData: false`, paste a new story, verify each view loads real data
- [ ] Test with a story in Tamil (`language: "TA"`) — check labels render correctly
- [ ] Test cache: generate the same story twice — second time should be instant (no API call)
- [ ] Test error handling: use an invalid API key — confirm error is shown, not a blank screen
- [ ] Set `dev.mockData: true` again — confirm static data still works perfectly

### Phase 6 — Error handling

- [ ] Wrap each `generateView` call in try/catch
- [ ] On error: set a per-view `error` flag in state and show a retry button in that view
- [ ] Global error: if all views fail, show a friendly error screen with "Try again" button

---

## Quick Reference

| Thing | File to change |
|-------|---------------|
| Toggle mock ↔ real | `src/config/app.config.ts` → `dev.mockData` |
| API key | `.env.local` → `VITE_GEMINI_API_KEY` |
| Gemini call wrapper | `src/lib/gemini.ts` |
| Per-view prompts | `src/prompts/<viewId>.ts` |
| Caching | `src/lib/cache.ts` |
| Generation orchestrator | `src/lib/generateView.ts` |
| Where mock is currently called | `src/hooks/useAppState.ts` line 42 |
| Where to add skeleton | Top of each `src/components/views/*.tsx` |
