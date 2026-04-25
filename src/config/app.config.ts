/**
 * APP CONFIG — single source of truth for all static content.
 * Change labels, views, colors, and sample data here.
 */

export const APP_CONFIG = {
  // ── Developer / AI settings ──────────────────────────────────
  //
  //  dev.mockData = true   →  use static mock data (fast, offline, no API cost)
  //  dev.mockData = false  →  call Gemini API for real generated content
  //
  dev: {
    mockData: true,
  },

  // ── Gemini AI configuration ──────────────────────────────────
  //
  //  All AI settings live here so you never have to hunt through code.
  //  The API key here is a fallback; prefer VITE_GEMINI_API_KEY in .env.local
  //  so it is not committed to git.
  //
  ai: {
    apiKey: "AIzaSyCrfdKGdjCTvqdGdBYZYB0NWv9X3gNE2JY1504",  // fallback key (move to .env.local in production)
    model: "gemma-4-26b-a4b-it",                          // Gemma model via Google AI Studio
    temperature: 0.4,                                     // lower = more consistent JSON
    maxOutputTokens: 8192,
    systemInstruction: "Output raw JSON only. No markdown, no talk, No prose.",
  },

  // ── TTS (Text-to-Speech) configuration ──────────────────────
  //
  //  useGemini = true   →  Gemini TTS API (natural voice, requires API call)
  //  useGemini = false  →  Browser SpeechSynthesis (instant, offline, robotic)
  //
  //  Voices (Gemini): Puck · Charon · Kore · Fenrir · Aoede · Leda · Orus · Zephyr
  //  rate / pitch only apply to browser TTS fallback
  //
  tts: {
    useGemini: false,
    model: "gemini-2.5-flash-preview-tts",   // dedicated TTS model
    voice: "Puck",                            // prebuilt voice name
    sampleRate: 24000,                             // PCM sample rate returned by Gemini
    rate: 0.9,                               // browser TTS speed (0.1–2)
    pitch: 1.0,                               // browser TTS pitch (0–2)
  },

  // ── App Identity ────────────────────────────────────────────
  app: {
    name: "BookLLM",
    tagline: "AI-Powered Learning Notebook",
    version: "1.0.0",
    logo: "📚",
  },

  // ── UI Labels ───────────────────────────────────────────────
  labels: {
    generate: "Generate Learning Content",
    generating: "Generating…",
    newDocument: "New Document",
    untitledDocument: "Untitled Story",
    pasteStoryPlaceholder:
      "Paste your story, chapter, or any text here…\n\nThe AI will transform it into Mind Maps, Cards, Quizzes, and more!",
    difficultyLabel: "Difficulty Level",
    outputSelectionLabel: "Generate These Outputs",
    searchPlaceholder: "Search documents…",
    trySample: "Try sample story →",
    correct: "Correct! 🎉",
    incorrect: "Not quite — try again!",
    quizStart: "Start Quiz",
    quizComplete: "Quiz Complete!",
    nowPlaying: "Now Playing",
    tapToFlip: "Tap to flip",
  },

  // ── Color tokens (mirrors index.css @theme — for SVG/inline use) ──
  colors: {
    brandPrimary: "#6366f1",
    brandSecondary: "#8b5cf6",
    sidebar: "#1e1b4b",
    bg: "#f1f5f9",
    surface: "#ffffff",
    border: "#e2e8f0",
    textPrimary: "#1e293b",
    textSecondary: "#64748b",
    views: {
      mindmap: "#6366f1",
      cards: "#3b82f6",
      keypoints: "#10b981",
      flow: "#f59e0b",
      qa: "#ec4899",
      audio: "#8b5cf6",
      quiz: "#f97316",
      syllable: "#0bc793",
      chunking: "#0ea5e9",
      highlight: "#eab308",
      prediction: "#ec4899",
      echo: "#06b6d4",
      simple: "#84cc16",
      repeat: "#f43f5e",
      breakdown: "#a855f7",
      importance: "#d946ef",
      why: "#ea580c",
      beforeafter: "#0284c7",
      causeeffect: "#15803d",
      mainidea: "#6d28d9",
      igotit: "#059669",
      turnreading: "#7c3aed",
      focusblur: "#0f172a",
    },
  },

  // ── Language Options ─────────────────────────────────────────
  languages: [
    { code: "EN", label: "English", nativeLabel: "English" },
    { code: "TA", label: "Tamil", nativeLabel: "தமிழ்" },
    { code: "HI", label: "Hindi", nativeLabel: "हिन्दी" },
  ] as const,

  // ── Difficulty Options ───────────────────────────────────────
  difficultyLevels: [
    { id: "easy", label: "Easy", emoji: "🟢", description: "Simple words, short sentences" },
    { id: "medium", label: "Medium", emoji: "🟡", description: "Moderate complexity" },
    { id: "hard", label: "Hard", emoji: "🔴", description: "Advanced vocabulary & analysis" },
  ] as const,

  // ── View Definitions ─────────────────────────────────────────
  views: [
    { id: "mindmap", label: "Mind Map", icon: "🗺️", description: "Visual concept map", colorClass: "view-mindmap" },
    { id: "cards", label: "Cards", icon: "🃏", description: "Flashcard learning", colorClass: "view-cards" },
    { id: "keypoints", label: "Key Points", icon: "📌", description: "Important highlights", colorClass: "view-keypoints" },
    { id: "flow", label: "Flow", icon: "🔄", description: "Step-by-step journey", colorClass: "view-flow" },
    { id: "qa", label: "Q&A", icon: "💬", description: "Questions & Answers", colorClass: "view-qa" },
    { id: "audio", label: "Audio", icon: "🎵", description: "Listen & Learn", colorClass: "view-audio" },
    { id: "quiz", label: "Quiz", icon: "🎯", description: "Test knowledge", colorClass: "view-quiz" },
    { id: "syllable", label: "Syllable", icon: "🗣️", description: "Learn Syllables", colorClass: "view-syllable" },
    { id: "chunking", label: "Read", icon: "📖", description: "Chunk Reading Mode", colorClass: "view-chunking" },
    { id: "highlight", label: "Karaoke", icon: "🎤", description: "Highlight Reading Mode", colorClass: "view-highlight" },
    { id: "prediction", label: "Predict", icon: "🔮", description: "Prediction Reading", colorClass: "view-prediction" },
    { id: "echo", label: "Echo", icon: "🔁", description: "Echo Reading Mode", colorClass: "view-echo" },
    { id: "simple", label: "Explain Simply", icon: "🍎", description: "Simplify complex sentences", colorClass: "view-simple" },
    { id: "repeat", label: "Repeat It", icon: "🎯", description: "Repeat until correct", colorClass: "view-repeat" },
    { id: "breakdown", label: "Story Breakdown", icon: "🔍", description: "Who What Where When Why How", colorClass: "view-breakdown" },
    { id: "importance", label: "Important?", icon: "⭐", description: "Important vs Not Important", colorClass: "view-importance" },
    { id: "why", label: "Why?", icon: "🤔", description: "Why did this happen?", colorClass: "view-why" },
    { id: "beforeafter", label: "Before & After", icon: "⏳", description: "Sequence understanding", colorClass: "view-beforeafter" },
    { id: "causeeffect", label: "Cause & Effect", icon: "⚡", description: "Logical connections", colorClass: "view-causeeffect" },
    { id: "mainidea", label: "Main Idea", icon: "🎯", description: "Find the main idea", colorClass: "view-mainidea" },
    { id: "igotit", label: "I Got It!", icon: "👍", description: "Check your own understanding", colorClass: "view-igotit" },
    { id: "turnreading", label: "Turn Reading", icon: "🔄", description: "Alternate reading with AI", colorClass: "view-turnreading" },
    { id: "focusblur", label: "Focus Mode", icon: "🔦", description: "One line at a time, no distractions", colorClass: "view-focusblur" },
  ] as const,

  // ── Bottom Bar Actions per View ──────────────────────────────
  bottomBarActions: {
    mindmap: [{ id: "add-node", label: "Add Node", icon: "➕" }, { id: "focus", label: "Focus", icon: "🎯" }, { id: "zoom-fit", label: "Fit", icon: "⊡" }],
    cards: [{ id: "shuffle", label: "Shuffle", icon: "🔀" }, { id: "play-all", label: "Play All", icon: "▶️" }, { id: "reset", label: "Reset", icon: "↺" }],
    keypoints: [{ id: "expand-all", label: "Expand All", icon: "⬇️" }, { id: "collapse-all", label: "Collapse", icon: "⬆️" }],
    flow: [{ id: "animate", label: "Animate", icon: "▶️" }, { id: "reset", label: "Reset", icon: "↺" }],
    qa: [{ id: "expand-all", label: "Expand All", icon: "⬇️" }, { id: "collapse-all", label: "Collapse", icon: "⬆️" }],
    audio: [{ id: "play-all", label: "Play All", icon: "▶️" }, { id: "shuffle", label: "Shuffle", icon: "🔀" }],
    quiz: [{ id: "start-game", label: "Start Game", icon: "🎮" }, { id: "reset", label: "Reset", icon: "↺" }],
    syllable: [{ id: "play-all", label: "Play All", icon: "▶️" }],
    chunking: [{ id: "play-all", label: "Play All", icon: "▶️" }],
    highlight: [{ id: "settings", label: "Settings", icon: "⚙️" }],
    prediction: [{ id: "reset", label: "Reset", icon: "↺" }],
    echo: [{ id: "replay", label: "Replay", icon: "🔊" }, { id: "reset", label: "Reset", icon: "↺" }],
    simple: [{ id: "expand-all", label: "Expand All", icon: "✨" }, { id: "reset", label: "Reset", icon: "↺" }],
    repeat: [{ id: "replay", label: "Replay", icon: "🔊" }, { id: "reset", label: "Reset", icon: "↺" }],
    breakdown: [{ id: "play-all", label: "Play All", icon: "▶️" }],
    importance: [{ id: "reset", label: "Reset", icon: "↺" }],
    why: [{ id: "expand", label: "Expand All", icon: "⬇️" }],
    beforeafter: [{ id: "play-all", label: "Play All", icon: "▶️" }],
    causeeffect: [{ id: "reset", label: "Reset", icon: "↺" }],
    mainidea: [{ id: "reset", label: "Try Again", icon: "↺" }],
    igotit: [{ id: "reset", label: "Start Over", icon: "↺" }],
    turnreading: [{ id: "reset", label: "Start Over", icon: "↺" }],
    focusblur: [{ id: "auto", label: "Auto Read", icon: "▶️" }, { id: "reset", label: "Reset", icon: "↺" }],
  } as const,

  // ── Sample Story ─────────────────────────────────────────────
  sampleStory: `The Lion and the Mouse

Once upon a time, a mighty lion was sleeping under a large tree in the jungle. A small mouse was playing nearby and accidentally ran over the lion's nose, waking him up.

The angry lion caught the mouse in his huge paw. "How dare you disturb my sleep!" he roared. "I shall eat you!"

"Please spare me, great king," squeaked the mouse. "If you let me go, I promise I will help you someday."

The lion laughed at this. How could a tiny mouse ever help a mighty lion? But he was feeling generous that day, so he let the mouse go.

Some days later, the lion got caught in a hunter's net. He roared and struggled but could not free himself. The mouse heard his cries and came running.

"I remember your kindness," said the mouse. "Now let me repay you." With his sharp teeth, the mouse gnawed through the ropes, and the lion was free.

"You were right, little friend," said the lion gratefully. "Even the smallest creature can help the mightiest."

Moral: Kindness is never wasted. Even the smallest act of kindness can bring the greatest reward.`,
} as const
