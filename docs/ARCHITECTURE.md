# Personal Learning Hub - Architecture Specification

## 1. Architectural Overview

Personal Learning Hub is built as an offline-first desktop application utilizing Electron, React, TypeScript, Vite, and SQLite. It adheres to a **modular monolith** architectural pattern with clear layer boundaries, typed contracts, and strict security isolation.

```
+-----------------------------------------------------------------------------------+
|                                 Electron Shell                                     |
|                                                                                   |
|  +------------------------+                        +---------------------------+  |
|  |     Main Process       |                        |     Renderer Process      |  |
|  |  (Node.js Runtime)     |                        |   (Chromium Sandboxed)    |  |
|  |                        |                        |                           |  |
|  | - Window Management    |                        | - React 18 UI Shell       |  |
|  | - Lifecycle & Security |       Secure IPC       | - Tailwind CSS & Lucide   |  |
|  | - IPC Handlers         | <====================> | - Zustand UI Stores       |  |
|  | - Custom Protocol      |     (Validated via     | - Video Player Component  |  |
|  |   ('plh-media://')     |       Zod schemas)     | - Calendar & Analytics    |  |
|  | - SQLite / Drizzle ORM |                        | - Typed window.api bridge |  |
|  | - Filesystem Scanner   |                        |                           |  |
|  | - Background Workers   |                        +---------------------------+  |
|  +------------------------+                                                       |
|              |                                                                    |
|              v                                                                    |
|  +------------------------+                                                       |
|  |   Domain & Services    |                                                       |
|  |                        |                                                       |
|  | - Course & Section Tree|                                                       |
|  | - Progress Calculator  |                                                       |
|  | - Deterministic        |                                                       |
|  |   Scheduling Engine    |                                                       |
|  | - Idempotent Rewards   |                                                       |
|  +------------------------+                                                       |
|              |                                                                    |
|              v                                                                    |
|  +------------------------+                                                       |
|  | Infrastructure Layer   |                                                       |
|  |                        |                                                       |
|  | - Drizzle Repositories |                                                       |
|  | - SQLite Database (WAL)|                                                       |
|  | - Path Canonicalizer   |                                                       |
|  +------------------------+                                                       |
+-----------------------------------------------------------------------------------+
```

---

## 2. Directory Structure

```
src/
  main/
    bootstrap/          # App entry, lifecycle, protocol registration, single-instance lock
    windows/            # BrowserWindow initialization and window-level security
    ipc/                # IPC channel registration and input dispatching
    services/           # Main-side application services (logger, file helpers)
    database/           # SQLite connection and migration runner
    filesystem/         # Safe filesystem traversal, fingerprinting, watchers
    workers/            # Background worker threads for indexing and metadata extraction
    security/           # CSP enforcement, navigation blockers, permission handlers
  preload/
    index.ts            # contextBridge.exposeInMainWorld
    api.ts              # Implementation of WindowApi calling ipcRenderer.invoke
  renderer/
    src/
      app/              # Root App component and providers
      components/       # Reusable UI widgets and layout (Sidebar, Header, Cards)
      features/         # Feature views:
        dashboard/      # Continue learning, stats overview, recent activity
        courses/        # Course library, import dialogs, section breakdown
        player/         # HTML5 video player, speed controls, notes, bookmarks
        calendar/       # FullCalendar timetable, study capacity budget
        practice/       # Practice tasks, homework, revision tracking
        analytics/      # Recharts visualizations, study debt, pace forecasting
        rewards/        # XP, streaks, level progression, badges
        settings/       # Preferences, thresholds, data backup, diagnostics
      hooks/            # React hooks
      stores/           # Zustand state stores (navigation, playback session)
      styles/           # Tailwind CSS directives and design tokens
  shared/
    contracts/          # IPC channel constants and typed API response envelopes
    schemas/            # Zod validation schemas for all inputs across boundaries
    types/              # Shared TypeScript interfaces (Course, Lesson, Progress, etc.)
  domain/
    courses/            # Course hierarchy business rules, section sorting
    lessons/            # Lesson duration, playable checks, fingerprint comparisons
    progress/           # Duration-weighted progress calculation, watch intervals
    scheduling/         # Pure TS deterministic study scheduler and capacity allocator
    rewards/            # Idempotent XP awarding, streak calculation logic
  infrastructure/
    repositories/       # SQLite repositories implementing domain data access
    migrations/         # Versioned schema migrations
    media/              # Custom streaming protocol handler with range-request support
tests/
  contracts/            # IPC contract and schema validation tests
  stores/               # Zustand store behavior tests
  components/           # React component render and user event tests
```

---

## 3. Communication Boundaries

1. **Renderer to Main**:
   - The renderer has **zero direct access** to Node.js `fs`, `child_process`, or SQLite.
   - All renderer interactions invoke `window.api[namespace][method](input)`.
   - The main process verifies every incoming request using Zod schemas (`src/shared/schemas/`).
   - Unrecognized channels or malformed payloads are immediately rejected with structured error responses.

2. **Main to Renderer**:
   - Push events (e.g. indexing progress updates, background scan completions) use dedicated IPC events dispatched to the active `webContents`.

3. **Media Streaming (`plh-media://`)**:
   - Video files are never loaded into RAM as blobs or base64.
   - A custom streaming protocol interceptor verifies that the requested relative path resides strictly inside an authorized imported course root.
   - Supports HTTP Range headers (206 Partial Content) to allow seamless seeking in the HTML5 video element.

---

## 4. Security Architecture

1. **Electron Security Defaults**:
   - `contextIsolation: true`
   - `nodeIntegration: false`
   - `sandbox: true`
   - `webSecurity: true`
2. **Content Security Policy (CSP)**:
   - Configured in HTTP response headers on all session requests.
   - Blocks inline scripts outside dev server, restricts connections to localhost, and prevents loading external scripts.
3. **Navigation & External Links**:
   - `will-navigate` blocks navigation away from the local app.
   - `setWindowOpenHandler` intercepts any popup attempt and routes valid external URLs (`http`, `https`, `mailto`) to the OS default browser via `shell.openExternal`.
4. **Untrusted Content Mitigation**:
   - Course directories may contain scripts (`.js`, `.py`, `.sh`, `.bat`). The application **never executes** imported files.
   - Unsupported file types (.pdf, .docx, code) are opened using the operating system's default viewer via safe `shell.openPath` with user confirmation.
