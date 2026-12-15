


## Commands

```bash
npm run dev       # Start dev server (Vite)
npm run build     # Production build
npm run lint      # Run ESLint
npm run preview   # Preview production build
```

No test framework is configured. Verify changes by running the dev server.

## Environment

Copy `.env` and set `VITE_API_BASE_URL` to the Django backend URL:
```
VITE_API_BASE_URL=http://127.0.1:8000/api/
```

## Architecture

**Stack:** React 19 + Vite, React Router v7, Tailwind CSS v4, Vega-Lite for charts, react-grid-layout for dashboard canvas.

### Auth Flow
- `AuthContext` (`src/context/AuthContext.jsx`) wraps the entire app and manages JWT state
- Tokens stored in `localStorage` (`access_token`, `refresh_token`, `user`)
- `src/utils/apiClient.js` is the Axios instance — auto-attaches Bearer token, redirects to `/login` on 401
- `ProtectedRoute` component guards all authenticated routes

### Routing Structure (`src/App.jsx`)
- Public: `/login`, `/signup`, `/invite/:token`, `/forgot-password`, `/reset-password`
- Onboarding: `/business-setup`, `/business-info` (protected, pre-dashboard)
- Main app shell: `/home/*` — renders `MainHome` with sidebar + `<Outlet>` for nested pages
- Dashboard canvas: `/dashboard/:id` and `/dashboard/:id/chart/:chartId` — rendered inside `MainHome` as `children`, NOT as nested routes

### MainHome & BusinessContext
`MainHome` (`src/pages/MainHome.jsx`) is the app shell — it owns the sidebar, business switcher, and exports `BusinessContext`. Dashboard pages consume `currentBusiness` from this context to scope API calls. Business selection persists via `localStorage` (`selectedBusinessId`).

### Service Layer (`src/services/`)
All API calls go through the `apiClient` instance. Services return `{ success, data, message }` shaped responses:
- `authService.js` — login, register, logout, token helpers
- `dashboardService.js` — CRUD for dashboards and graphs, visualization generation/status
- `datasetService.js`, `memberService.js`, `invitationService.js`, `userService.js`

### Dashboard Canvas (`src/pages/Dashboard.jsx`)
The main dashboard page orchestrates:
1. Load graphs via `getAllGraphs` → resolve Vega data URLs via `src/utils/vegaSpecParser.js`
2. Trigger AI chart generation via `generateVisualization` → receives a `graph_id`
3. Poll generation status every 2s via `useGraphPolling` hook (`src/hooks/use-graph-polling.ts`) until `completed` or `failed`
4. Charts render in `ChartGrid` using `react-vega` (`ResponsiveVegaFill`)
5. Side panels (Insights, Causal Analysis, Summary, Trend) are toggled via state and rendered as overlays

### Graph Editor (`src/components/graph-editor/`)
`DynamicGraphEditor` renders a Vega-Lite spec editor with:
- `ChartTypeSelector` — mark type
- `EncodingEditor` — field bindings per channel
- `StyleEditor` — color, opacity, title
- `ManualEditorPanel` — raw JSON editing
- Spec mutations go through `src/utils/specBuilder.js` helper functions

### UI Conventions
- Brand colors: `#2D2D7E` (primary dark blue), `#1EA7DE` (accent light blue) — used inline via `style={}`, not Tailwind classes
- Component library lives in `src/components/material-ui/` (Radix UI primitives wrapped with Tailwind)
- Loading states use `src/components/utils/Skeleton.jsx`
- Tables: `overflow-auto max-h-[440px]` with sticky headers
- Utility: `cn()` from `src/components/lib/utils.ts` (clsx + tailwind-merge)

### Polling Hooks (`src/hooks/`)
- `use-graph-polling.ts` — polls graph generation status (2s interval)
- `use-graph-edit-polling.ts` — polls graph edit/update status
- `use-dataset-polling.ts` — polls dataset processing status
All follow the same pattern: start polling when `shouldPoll=true`, auto-stop on terminal state.

## Workflow Orchestration

### 1. Plan Node Default
Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions). If something goes sideways, STOP and re-plan. Use plan mode for verification steps, not just building.

### 2. Subagent Strategy
- Use subagents liberally to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop
- After ANY correction from the user: update `tasks/lessons.md` with the pattern
- Review lessons at session start for relevant project

### 4. Verification Before Done
- Never mark a task complete without proving it works
- Ask yourself: "Would a staff engineer approve this?"

### 5. Demand Elegance (Balanced)
- For non-trivial changes: pause and ask "is there a more elegant way?"
- Skip for simple, obvious fixes

### 6. Autonomous Bug Fixing
- When given a bug report: just fix it. Don't ask for hand-holding

## Task Management
1. **Plan First**: Write plan to `tasks/todo.md` with checkable items
2. **Verify Plan**: Check in before starting implementation
3. **Track Progress**: Mark items complete as you go
4. **Explain Changes**: High-level summary at each step
5. **Document Results**: Add review section to `tasks/todo.md`
6. **Capture Lessons**: Update `tasks/lessons.md` after corrections

## Core Principles
**Simplicity First**: Make every change as simple as possible. Impact minimal code.
**No Laziness**: Find root causes. No temporary fixes. Senior developer standards.
**Minimal Impact**: Changes should only touch what's necessary. Avoid introducing bugs.
