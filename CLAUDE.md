# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start dev server with HMR at http://localhost:5173
npm run build     # Type-check (tsc -b) then bundle with Vite
npm run lint      # Run ESLint
npm run preview   # Preview the production build locally
```

No test framework is configured yet.

## Stack

- **React 19** + **TypeScript 6** + **Vite 8** + **Tailwind CSS v4** (`@tailwindcss/vite` plugin)
- **ESLint** flat config (`eslint.config.js`) with `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`
- TypeScript project references: `tsconfig.app.json` (browser, ES2023) and `tsconfig.node.json` (Vite config)

## Configuration — Single Source of Truth

| File | What to change here |
|------|---------------------|
| `src/index.css` — `@theme {}` block | **All colors, radii, font tokens.** Tailwind utility classes (`bg-indigo-500`, etc.) are generated from these variables. |
| `src/config/app.config.ts` | **All labels, view definitions, language options, difficulty levels, bottom-bar actions, sample story, and color constants** (mirrors `@theme` for SVG/inline-style use). |

Never hardcode copy or color hex values inside components — always reference `APP_CONFIG` or Tailwind classes.

## Architecture

```
src/
├── config/app.config.ts       ← static content + color constants
├── types/index.ts             ← all shared TypeScript types
├── data/mockGenerator.ts      ← mock AI-generated content (Lion & Mouse story)
├── hooks/useAppState.ts       ← central state machine (input → generating → generated)
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx        ← collapsible nav + view switcher + recent docs
│   │   ├── Navbar.tsx         ← editable title, language toggle, audio toggle
│   │   └── BottomBar.tsx      ← context-aware action buttons per active view
│   ├── input/
│   │   └── InputPanel.tsx     ← textarea + difficulty + output selector + generate CTA
│   └── views/
│       ├── MindMapView.tsx    ← SVG radial mind map with clickable node detail modal
│       ├── CardsView.tsx      ← 3D flip cards, grid + swipe modes, shuffle
│       ├── KeyPointsView.tsx  ← numbered accordion list
│       ├── FlowView.tsx       ← animated step-by-step story flow stepper
│       ├── QnAView.tsx        ← expandable Q&A accordion
│       ├── AudioView.tsx      ← playlist with animated waveform + progress bar
│       └── QuizView.tsx       ← MCQ quiz with score, results screen, explanations
└── App.tsx                    ← layout shell + ViewRenderer + tab bar
```

### State machine (`useAppState`)

Three states: `"input"` → `"generating"` (2.2 s mock delay) → `"generated"`. The active view is separate from app state — switching views never triggers a re-generation.

### Adding a new view

1. Add an entry to `APP_CONFIG.views` and `APP_CONFIG.bottomBarActions` in `app.config.ts`
2. Add the new `ViewId` union member in `src/types/index.ts`
3. Create `src/components/views/YourView.tsx`
4. Add a `case` in the `ViewRenderer` switch in `App.tsx`
5. Add the tab color in `TAB_ACTIVE` map in `App.tsx` and corresponding maps in `Sidebar.tsx` / `BottomBar.tsx`

### Mobile adaptation

- Sidebar collapses to a drawer on `< lg` breakpoint (overlay + `toggleSidebar`)
- Tab bar scrolls horizontally on small screens (`overflow-x-auto scrollbar-none`)
- Cards view has a built-in swipe (single-card) mode
