import { useState, useCallback, useRef } from "react"
import type { AppState, ViewId, Language, DifficultyLevel, Document, ViewStatus } from "../types"
import { generateMockContent } from "../data/mockGenerator"
import { generateView } from "../lib/generateView"
import { APP_CONFIG } from "../config/app.config"

// ── Helpers ────────────────────────────────────────────────────────────────

const ALL_VIEW_IDS = APP_CONFIG.views.map(v => v.id) as ViewId[]

function makeIdleStatus(): Record<ViewId, ViewStatus> {
  return Object.fromEntries(ALL_VIEW_IDS.map(id => [id, "idle"])) as Record<ViewId, ViewStatus>
}

// ── Initial state ─────────────────────────────────────────────────────────

const INITIAL_STATE: AppState = {
  kind: "input",
  activeView: "mindmap",
  activeDocument: null,
  documents: [],
  content: "",
  language: "EN",
  difficulty: "medium",
  selectedOutputs: ["mindmap"],
  generatedContent: {},
  viewStatus: makeIdleStatus(),
  sidebarOpen: true,
  audioEnabled: false,
}

// ── Hook ──────────────────────────────────────────────────────────────────

export function useAppState() {
  const [state, setState] = useState<AppState>(INITIAL_STATE)

  // Keep a ref to current state so async callbacks can read fresh values
  // without needing state in their dependency arrays
  const stateRef = useRef(state)
  stateRef.current = state

  // ── Simple setters ──────────────────────────────────────────────────────

  const setContent = useCallback((content: string) => setState(s => ({ ...s, content })), [])
  const setLanguage = useCallback((language: Language) => setState(s => ({ ...s, language })), [])
  const setDifficulty = useCallback((difficulty: DifficultyLevel) => setState(s => ({ ...s, difficulty })), [])
  const toggleSidebar = useCallback(() => setState(s => ({ ...s, sidebarOpen: !s.sidebarOpen })), [])
  const toggleAudio = useCallback(() => setState(s => ({ ...s, audioEnabled: !s.audioEnabled })), [])

  const toggleOutput = useCallback((viewId: ViewId) => {
    setState(s => ({
      ...s,
      selectedOutputs: s.selectedOutputs.includes(viewId)
        ? s.selectedOutputs.filter(v => v !== viewId)
        : [...s.selectedOutputs, viewId],
    }))
  }, [])

  // ── Lazy view loader ────────────────────────────────────────────────────
  // Call this whenever a view becomes active. Skips if already loading/loaded.

  const loadViewData = useCallback(async (viewId: ViewId) => {
    const { kind, viewStatus, content, difficulty, language } = stateRef.current
    if (kind !== "generated") return
    if (viewStatus[viewId] !== "idle") return          // already loading or done

    console.log(`[loadViewData] fetching "${viewId}"…`)

    setState(s => ({
      ...s,
      viewStatus: { ...s.viewStatus, [viewId]: "loading" },
    }))

    try {
      const partial = await generateView(viewId, content, difficulty, language)
      setState(s => ({
        ...s,
        generatedContent: { ...s.generatedContent, ...partial },
        viewStatus: { ...s.viewStatus, [viewId]: "loaded" },
      }))
      console.log(`[loadViewData] "${viewId}" done`)
    } catch (err) {
      console.error(`[loadViewData] "${viewId}" error:`, err)
      setState(s => ({
        ...s,
        viewStatus: { ...s.viewStatus, [viewId]: "error" },
      }))
    }
  }, [])

  // ── setActiveView — switches tab + lazily loads data ────────────────────

  const setActiveView = useCallback((view: ViewId) => {
    setState(s => ({ ...s, activeView: view }))
    if (!APP_CONFIG.dev.mockData) {
      loadViewData(view)
    }
  }, [loadViewData])

  // ── generateContent — entry point when user clicks Generate ────────────

  const generateContent = useCallback(async () => {
    const { content, difficulty, language } = stateRef.current

    setState(s => ({ ...s, kind: "generating" }))

    const title = content.split("\n")[0].trim() || APP_CONFIG.labels.untitledDocument
    const newDoc: Document = { id: Date.now().toString(), title, content, createdAt: new Date() }

    if (APP_CONFIG.dev.mockData) {
      // ── Mock path ──────────────────────────────────────────────────────
      await new Promise(r => setTimeout(r, 2200))
      const generated = generateMockContent()
      const allLoaded = Object.fromEntries(ALL_VIEW_IDS.map(id => [id, "loaded"])) as Record<ViewId, ViewStatus>
      setState(s => ({
        ...s,
        kind: "generated",
        generatedContent: generated,
        viewStatus: allLoaded,
        activeDocument: newDoc,
        activeView: "mindmap",
        documents: [newDoc, ...s.documents],
      }))
    } else {
      // ── Real API path ──────────────────────────────────────────────────
      // 1. Reset status; move to generated state; show mindmap tab
      setState(s => ({
        ...s,
        kind: "generated",
        generatedContent: {},
        viewStatus: { ...makeIdleStatus(), mindmap: "loading" },
        activeDocument: newDoc,
        activeView: "mindmap",
        documents: [newDoc, ...s.documents],
      }))

      // 2. Fetch mindmap first
      console.log("[generateContent] fetching mindmap…")
      try {
        const partial = await generateView("mindmap", content, difficulty, language)
        setState(s => ({
          ...s,
          generatedContent: { ...s.generatedContent, ...partial },
          viewStatus: { ...s.viewStatus, mindmap: "loaded" },
        }))
        console.log("[generateContent] mindmap done")
      } catch (err) {
        console.error("[generateContent] mindmap error:", err)
        setState(s => ({
          ...s,
          viewStatus: { ...s.viewStatus, mindmap: "error" },
        }))
      }
    }
  }, [])   // intentionally empty — reads from stateRef

  // ── Document management ────────────────────────────────────────────────

  const newDocument = useCallback(() => {
    setState(s => ({
      ...s,
      kind: "input",
      content: "",
      generatedContent: {},
      viewStatus: makeIdleStatus(),
      activeDocument: null,
    }))
  }, [])

  const loadDocument = useCallback((doc: Document) => {
    setState(s => ({ ...s, kind: "input", content: doc.content, activeDocument: doc }))
  }, [])

  const useSampleContent = useCallback(() => {
    setState(s => ({ ...s, content: APP_CONFIG.sampleStory }))
  }, [])

  const updateDocumentTitle = useCallback((title: string) => {
    setState(s => ({
      ...s,
      activeDocument: s.activeDocument ? { ...s.activeDocument, title } : null,
      documents: s.documents.map(d => d.id === s.activeDocument?.id ? { ...d, title } : d),
    }))
  }, [])

  return {
    state,
    setActiveView,
    setContent,
    setLanguage,
    setDifficulty,
    toggleSidebar,
    toggleAudio,
    toggleOutput,
    generateContent,
    newDocument,
    loadDocument,
    useSampleContent,
    updateDocumentTitle,
  }
}
