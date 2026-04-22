# BookLLM — Upcoming Features & Integration Guide

This document captures everything that must be **predefined, designed, or contracted** before
implementing real AI-powered features. It is the single reference for developers picking up any
new feature.

---

## Table of Contents

1. [AI Content Generation (Backend API)](#1-ai-content-generation-backend-api)
2. [Audio System](#2-audio-system)
3. [Syllable & Reading-Level Analysis](#3-syllable--reading-level-analysis)
4. [Language & Translation](#4-language--translation)
5. [Difficulty-Aware Generation](#5-difficulty-aware-generation)
6. [Speech Recognition (Echo Reading)](#6-speech-recognition-echo-reading)
7. [Document Persistence](#7-document-persistence)
8. [New Views Roadmap](#8-new-views-roadmap)
9. [Shared / Cross-Cutting Contracts](#9-shared--cross-cutting-contracts)

---

## 1. AI Content Generation (Backend API)

### Current state

`src/hooks/useAppState.ts` waits 2.2 s then calls `generateMockContent()` — identical output
every time regardless of input.

### What must be defined before implementation

#### 1.1 API contract

```ts
// POST /api/generate
interface GenerateRequest {
  text: string;           // raw story / chapter text (≤ 20 000 chars)
  difficulty: "easy" | "medium" | "hard";
  language: "EN" | "TA" | "HI";
  selectedOutputs: ViewId[]; // only generate requested views — reduces cost & latency
}

// Response: GeneratedContent (see src/types/index.ts)
```

**Decisions needed before writing code:**
- [ ] Which LLM provider? (OpenAI, Anthropic, local)
- [ ] Streaming vs. single JSON response?
- [ ] One mega-prompt or one request per view?
- [ ] Max input length and truncation strategy
- [ ] Error shape (`{ error: string; code: string }`)

#### 1.2 Prompt templates per view

Each view needs its own system prompt that describes the expected JSON shape.
Store prompts in `src/prompts/` (one file per view) so they can be versioned and tuned
independently. Example file: `src/prompts/syllable.ts`.

#### 1.3 Fallback / partial generation

If only 3 of 20 views are selected, the other `GeneratedContent` keys must be `null | undefined`
and each view must handle a missing-data state gracefully (skeleton / "not generated" message).

---

## 2. Audio System

### Current state

`AudioView` uses hardcoded track durations (`"0:45"`, etc.). All playback is via
`window.speechSynthesis` (browser TTS). No real audio files exist.

### What must be defined before implementation

#### 2.1 Audio source strategy — choose one

| Option | Pros | Cons |
|--------|------|------|
| **Web Speech API (keep current)** | Zero infra, works offline | Robot voice, no caching, varies by OS |
| **Server-side TTS** (Google, ElevenLabs, AWS Polly) | High quality, consistent | Cost, latency, storage |
| **Pre-generated MP3s** bundled at build | Fastest, offline | Only works for static stories |

Decision needed: **which option per language** (EN / TA / HI voices may need different vendors).

#### 2.2 `AudioTrack` type extension

```ts
// src/types/index.ts — add fields once strategy is chosen
interface AudioTrack {
  id: string;
  title: string;
  duration: number;      // seconds (real value, not mock string)
  // Option A — Web Speech:
  text: string;          // the text to synthesise
  voice?: string;        // SpeechSynthesisVoice.name
  rate?: number;         // default 0.88
  // Option B — served file:
  url: string;           // presigned URL or CDN path
  mimeType: "audio/mpeg" | "audio/ogg";
}
```

#### 2.3 Waveform visualisation

`AudioView` renders a mock animated waveform (CSS animation). For real audio:
- Web Speech API → use `AnalyserNode` (already done in `HighlightReadingView` — reuse that logic)
- Served file → pipe `<audio>` element through `AudioContext.createMediaElementSource()`

#### 2.4 Playback speed control

Already present in `HighlightReadingView` (0.5× – 2×). Must be lifted to a shared hook
`src/hooks/useAudioPlayer.ts` and reused across `AudioView` and `HighlightReadingView`.

#### 2.5 Karaoke / word-highlight sync (`HighlightReadingView`)

Current implementation relies on `SpeechSynthesisUtterance.onboundary` which is **unreliable in
Firefox and Safari**. Before shipping:
- [ ] Define fallback: estimate word timing from character offset + average speaking rate
- [ ] Document which browsers are supported targets
- [ ] Add a `data-word-index` attribute approach as alternative

---

## 3. Syllable & Reading-Level Analysis

### Current state

Syllable data (`"li·on"`, `"mo·use"`) is hardcoded in `mockGenerator.ts`.
`SyllableView`, `ChunkReadingView`, `MindMapView` node tooltips, and `CardsView` all consume
this data.

### What must be defined before implementation

#### 3.1 Syllable breakdown service — choose one

| Option | Notes |
|--------|-------|
| **Client-side library** (`hyphenation.js`, `hypher`) | Zero latency, works offline, EN only |
| **Backend NLP** (spaCy, NLTK `syllapy`) | Multi-language, accurate, needs API |
| **Dictionary API** (Merriam-Webster, CMU Pronouncing Dictionary) | High quality EN, limited language support |

**For Tamil (TA) and Hindi (HI):** browser libraries do not support these scripts. A backend
service or a dedicated multilingual library (e.g., `indic-nlp-library`) is required.

#### 3.2 Format contract

All views expect dot-separated syllables: `"im·por·tant"`.
This must remain the canonical format. The generation API must emit this format or the
client must normalise before storing.

#### 3.3 Reading-level metrics to compute

| Metric | Use in app |
|--------|-----------|
| Flesch-Kincaid Grade Level | Suggest difficulty level to user |
| Flesch Reading Ease | Badge on InputPanel |
| Average syllables per word | Feed into `SyllableView` colouring |
| Difficult words list (≥ 3 syllables) | `HighlightReadingView` — which words to highlight |

These must be returned by the generation API inside a `readingLevel` object:

```ts
interface ReadingLevel {
  fleschKincaid: number;   // grade level, e.g. 3.2
  fleschEase: number;      // 0–100
  avgSyllablesPerWord: number;
  difficultWords: string[];
}
```

#### 3.4 Difficulty → vocabulary mapping

| Difficulty | Syllable threshold | Highlight policy |
|------------|-------------------|-----------------|
| easy | ≤ 2 syllables | Highlight words ≥ 3 syllables |
| medium | ≤ 3 syllables | Highlight words ≥ 4 syllables |
| hard | no limit | Highlight only ≥ 5 syllables |

Define this table in `src/config/app.config.ts` so views can read it without hardcoding numbers.

---

## 4. Language & Translation

### Current state

`language` state (`EN | TA | HI`) is stored and shown in the UI but **has zero effect on
generated content**. Mock data is always English.

### What must be defined before implementation

#### 4.1 Translation strategy — choose one

| Strategy | Description |
|----------|-------------|
| **Generate in target language** | LLM generates all content directly in TA/HI |
| **Post-translate** | Generate in EN, then translate each field |
| **Bilingual output** | Return both EN and target language, let user toggle |

**Recommendation:** bilingual for MVP (keeps EN as fallback if translation is poor).

#### 4.2 UI label translation (`app.config.ts`)

All labels (button text, difficulty names, view descriptions) are currently English.
Add a `labels` map keyed by `Language`:

```ts
// app.config.ts
const LABELS: Record<Language, typeof BASE_LABELS> = {
  EN: { generate: "Generate", easy: "Easy", ... },
  TA: { generate: "உருவாக்கு", easy: "எளிது", ... },
  HI: { generate: "उत्पन्न करें", easy: "आसान", ... },
};
```

#### 4.3 Font requirements

Tamil and Hindi scripts require specific system fonts. Add to `src/index.css`:

```css
/* Tamil */
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil&display=swap');
/* Hindi */
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari&display=swap');
```

Apply conditionally based on active language.

#### 4.4 TTS voice selection per language

`src/utils/tts.ts` must be updated to select a matching `SpeechSynthesisVoice` for each language:

```ts
const LANG_CODE: Record<Language, string> = {
  EN: "en-US",
  TA: "ta-IN",
  HI: "hi-IN",
};
```

Fall back to default voice if no matching voice is installed.

---

## 5. Difficulty-Aware Generation

### Current state

`difficulty` state is stored and shown in the UI but is **passed to `generateMockContent()`
and ignored** — output is identical for all levels.

### What must be defined before implementation

#### 5.1 Per-difficulty generation rules

| View | easy | medium | hard |
|------|------|--------|------|
| Cards | 3–4 cards, simple vocab | 5–6 cards | 7–8 cards, advanced terms |
| Quiz | 3 questions, obvious distractors | 5 questions | 7 questions, tricky distractors |
| KeyPoints | 3 points, short sentences | 5–6 points | 6–8 points, complex reasoning |
| Why / CauseEffect | 3 events | 5 events | 7 events |
| Syllable | only 1–2 syllable words highlighted | common multi-syllable | all difficult words |
| Flow | max 5 steps | 6–8 steps | 9–10 steps with sub-events |

Add a `DIFFICULTY_RULES` constant to `app.config.ts` so prompts and views read from it.

#### 5.2 Adaptive UI hints

When `difficulty === "easy"`, views should:
- Show larger font sizes
- Reduce information density
- Add more emoji/visual cues

This can be handled via a `useDifficultyClass()` hook that returns Tailwind modifier classes.

---

## 6. Speech Recognition (Echo Reading)

### Current state

`EchoReadingView` uses `window.SpeechRecognition` to capture mic input. The word-matching
algorithm compares the full transcript against the expected sentence (rough string match).

### What must be defined before implementation

#### 6.1 Word matching algorithm

Current implementation: `transcript.toLowerCase().includes(word.toLowerCase())` — too loose,
matches substrings. Define a proper strategy:

- [ ] Token-level exact match (split on whitespace)
- [ ] Fuzzy match using Levenshtein distance ≤ 1 (handles mispronunciation)
- [ ] Phoneme-level match (harder, requires pronunciation dictionary)

#### 6.2 Score / feedback system

```ts
interface EchoAttempt {
  sentence: string;
  wordsExpected: string[];
  wordsRecognised: string[];
  accuracy: number;       // 0–1
  attempts: number;
  passed: boolean;        // accuracy ≥ threshold
}
```

Define `ECHO_PASS_THRESHOLD` in `app.config.ts` (suggested: `0.8`).

#### 6.3 Browser support and fallback

`SpeechRecognition` is not supported in Firefox or Safari (as of 2026).
Define fallback UI: show a "Not supported in your browser" message with a manual "I read it"
button that marks the sentence as passed.

---

## 7. Document Persistence

### Current state

Document history lives in React state (`useAppState`) — **lost on page refresh**.

### What must be defined before implementation

#### 7.1 Storage strategy — choose one

| Option | Notes |
|--------|-------|
| `localStorage` | Simple, zero infra, single device, 5–10 MB limit |
| IndexedDB | Larger storage, structured, still local only |
| Backend DB | Multi-device sync, requires auth |

For MVP, use `localStorage` with a `StoredDocument` schema:

```ts
interface StoredDocument {
  id: string;             // uuid
  title: string;
  inputText: string;
  difficulty: DifficultyLevel;
  language: Language;
  generatedContent: GeneratedContent;
  createdAt: string;      // ISO 8601
  updatedAt: string;
}
```

#### 7.2 Storage limits

Generated content per document can be large (all 20 views). Define:
- Max documents stored: **20** (drop oldest on overflow)
- Max size per document: compress with `lz-string` before storing
- Add `storageUsed / storageLimit` indicator in Sidebar

#### 7.3 Export / share

Later feature:
- [ ] Export as PDF (`react-pdf` or browser print CSS)
- [ ] Export as JSON (raw `GeneratedContent`)
- [ ] Shareable link (requires backend)

---

## 8. New Views Roadmap

The architecture supports adding views easily (see CLAUDE.md § "Adding a new view").
Below are views planned but not yet in `APP_CONFIG.views`:

### 8.1 Timeline View

A horizontal or vertical timeline of story events with dates/periods.

```ts
interface TimelineEvent {
  id: string;
  time: string;       // "In the beginning", "Later", or actual date
  title: string;
  description: string;
  icon?: string;      // emoji
}
```

### 8.2 Vocabulary Builder View

Focused vocabulary cards with definition, part-of-speech, usage sentence.

```ts
interface VocabCard {
  word: string;
  syllables: string;    // "vo·cab·u·lar·y"
  partOfSpeech: string;
  definition: string;
  exampleSentence: string;
  difficulty: 1 | 2 | 3;  // star rating
}
```

### 8.3 Summary / Abstract View

Generates summaries at three compression levels:
- 1 sentence (tweet)
- 1 paragraph
- Full summary (bullet list)

### 8.4 Character Map View

Visual map of characters with relationships (family, ally, enemy).

```ts
interface Character {
  id: string;
  name: string;
  role: string;
  traits: string[];
  relationships: { targetId: string; type: string }[];
}
```

---

## 9. Shared / Cross-Cutting Contracts

### 9.1 Error states for all views

Every view must handle these states. Add to `src/types/index.ts`:

```ts
type ViewState =
  | { status: "idle" }
  | { status: "generating" }
  | { status: "ready"; data: ViewData }
  | { status: "error"; message: string }
  | { status: "unavailable"; reason: string };  // e.g. view not in selectedOutputs
```

### 9.2 Shared `useTTS` hook

Currently TTS logic is duplicated across views. Before shipping real audio:
- [ ] Extract to `src/hooks/useTTS.ts`
- [ ] Accept `{ text, language, rate, onBoundary }` options
- [ ] Return `{ speak, stop, pause, resume, speaking, supported }`
- [ ] Reuse in all views (AudioButton, SpeakButton, HighlightReadingView, EchoReadingView)

### 9.3 Loading skeleton components

Each view renders nothing or a spinner while generating. Define a per-view skeleton layout
(`<ViewSkeleton viewId={id} />`) so the UI doesn't flash empty before content loads.

### 9.3 Focus Blur Mode — predefined contracts

#### Line splitting contract

The AI generation API must split the story into reading-appropriate lines (not full paragraphs).
Rules:
- Max **10–12 words** per line (easy), **13–16** (medium), **17–20** (hard)
- Never split mid-phrase — break at natural clause boundaries
- Punctuation stays on the line it belongs to
- Dialogue lines are always their own line

#### Auto-advance delay tuning

| Difficulty | Delay after TTS ends |
|------------|---------------------|
| easy | 2.0 s |
| medium | 1.2 s |
| hard | 0.8 s |

Define in `app.config.ts` as `FOCUS_AUTO_DELAY: Record<DifficultyLevel, number>`.

#### Word-mode pacing

In word mode, each word should be spoken when it appears.
TTS rate:
- easy: `0.70`
- medium: `0.85`
- hard: `1.0`

Define as `FOCUS_WORD_RATE: Record<DifficultyLevel, number>`.

#### Scroll / blur depth

Current implementation shows all lines with distance-based blur.
For very long passages (> 20 lines), switch to a **windowed view** showing only
`[focusIdx - 2 … focusIdx + 3]` lines so the list doesn't become unmanageable.
Threshold: `> 15 lines` → windowed mode.

### 9.4 Turn Reading tracking

The `TurnReadingView` collects per-round reading accuracy that should be persisted:

```ts
interface TurnReadingRound {
  pairId: string
  childLine: string
  transcript: string               // what the mic heard
  wordResults: { word: string; matched: boolean; heard: string }[]
  accuracy: number                 // 0–1
  timestamp: string
}

interface TurnReadingSession {
  documentId: string
  completedAt: string
  rounds: TurnReadingRound[]
  averageAccuracy: number
}
```

**Smart difficulty rules (future):**
- If child accuracy < 50% for 2 consecutive rounds → shorten next child line to 4 words
- Track which words are most commonly missed → surface in SyllableView / VocabView

**Smart correction detection (future):**
- `missing word`: `heard === ""`
- `wrong word`: normalize(heard) ≠ normalize(expected), Levenshtein distance > 1
- `close pronunciation`: Levenshtein distance ≤ 1 → gentler feedback "almost right!"

**Explain-like-kid failure messages:**

| Scenario | Message |
|----------|---------|
| Close pronunciation (dist ≤ 1) | `Almost! Try saying it slowly: "{word}"` |
| Wrong word entirely | `You said "{heard}" — the word is "{word}" {emoji}` |
| Missing word | `You skipped "{word}" — let's practise it!` |
| All correct | `Perfect line! Every word was right! 🌟` |

### 9.5 "I Got It!" learning tracking

The `IGotItView` collects per-sentence self-assessment data that should be persisted:

```ts
interface IGotItAttempt {
  sentenceId: string
  selfReport: "gotit" | "notyet"      // what child claimed
  notYetCount: number                  // how many times they pressed "Not Yet"
  checkCorrect: boolean                // did they pass the quick-check quiz?
  timestamp: string                    // ISO 8601
}

interface IGotItSession {
  documentId: string
  completedAt: string
  attempts: IGotItAttempt[]
  overallAccuracy: number              // 0–1 (checkCorrect / total)
  firstTryRate: number                 // correct on first self-report with 0 notYetCount
}
```

**Rules for the trust layer:**
- If child presses "I Got It!" but fails the check → `checkCorrect: false`, show gentle retry
- If child fails check twice → move on automatically, mark `checkCorrect: false`
- Accuracy threshold for "mastered": `checkCorrect === true && notYetCount === 0` on ≥ 80% of sentences

**Gentle failure messages** (copy defined here, not in component):

| Scenario | Message |
|----------|---------|
| Check answered wrong | "Almost there! Let's try once more 🙂" |
| Second check wrong | "No worries! Let's keep going 😊" |
| Session < 60% accuracy | "Reading it again tomorrow will really help! 📖" |
| Session ≥ 80% accuracy | "Great reading! You understood most of it 🎉" |
| Session 100% | "Perfect! You understood everything! 🌟" |

### 9.6 Analytics / telemetry events (future)

Define event names before adding tracking so all views use consistent naming:

| Event | Properties |
|-------|-----------|
| `generate_started` | `difficulty`, `language`, `selectedOutputs[]`, `inputLength` |
| `generate_completed` | `durationMs`, `viewsGenerated[]` |
| `view_opened` | `viewId` |
| `quiz_completed` | `score`, `total`, `difficulty` |
| `echo_attempt` | `sentenceIndex`, `accuracy`, `attempts` |
| `audio_played` | `viewId`, `trackId`, `duration` |
| `igotit_session` | `documentId`, `overallAccuracy`, `firstTryRate`, `totalSentences` |

---

## Checklist Before First Real API Integration

- [ ] Choose LLM provider and obtain API key
- [ ] Define `/api/generate` request/response schema
- [ ] Write prompt templates for each selected view (`src/prompts/`)
- [ ] Decide on syllable service (client vs. server)
- [ ] Choose audio source strategy (Web Speech / server TTS / files)
- [ ] Choose translation strategy (generate-in-target / post-translate / bilingual)
- [ ] Add `localStorage` persistence for documents
- [ ] Define difficulty rules in `app.config.ts`
- [ ] Extract shared `useTTS` hook
- [ ] Add error/unavailable states to all views
- [ ] Add browser-support checks for `SpeechSynthesis` and `SpeechRecognition`
