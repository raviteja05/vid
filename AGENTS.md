# Personal Learning Hub - Agent Guidelines & Workflow

This document governs autonomous and human agent workflows across development sessions.

## Project Identity
- **Name**: Personal Learning Hub
- **Purpose**: Production-quality offline desktop learning management application inspired by Udemy.
- **Primary Platform**: Windows (primary target for initial phases; portable to macOS and Linux).
- **Core Stack**: Electron, React 18, TypeScript, Vite (`electron-vite`), Tailwind CSS, Zustand, SQLite with Drizzle ORM, Zod, Vitest.

---

## Agent Session Protocol

Each development session must strictly follow this lifecycle:

### 1. Session Start
1. Inspect `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS.md`, `docs/DECISIONS.md`, `docs/IMPLEMENTATION_PLAN.md`, and `docs/SESSION_HANDOFF.md`.
2. Inspect repository state (`git status`, existing code, test suites).
3. Identify completed and incomplete phases/milestones.
4. **Select only the next incomplete milestone.** Do not skip phases or attempt to implement multiple phases simultaneously.
5. Announce the concise scope, affected modules, schema changes, and test plan.

### 2. Implementation Phase
1. Maintain strict modularity:
   - Renderer never accesses Node `fs`, native APIs, or SQLite directly.
   - All privileged operations flow through typed, Zod-validated IPC contracts (`src/shared/contracts/`, `src/shared/schemas/`).
   - Business logic stays in domain modules (`src/domain/`), not React components.
   - The scheduling engine must be pure TypeScript with no Electron or UI dependencies.
2. Follow established naming conventions and clean TypeScript typing (`noImplicitAny`, strict mode).
3. Preserve existing working features and passing tests.
4. Never introduce cloud services, unnecessary file copies, or unverified mock data that bypasses persistence.

### 3. Session Wrap-up & Handoff
1. Run full validation checks:
   - Typecheck: `npm run typecheck`
   - Test suite: `npm run test`
   - Production build: `npm run build`
2. Update repository documentation:
   - `docs/IMPLEMENTATION_PLAN.md` (check off completed items)
   - `docs/DECISIONS.md` (record any new architectural or design decisions)
   - `docs/KNOWN_ISSUES.md` (record any limitations or blockers)
   - `docs/SESSION_HANDOFF.md` (provide exact phase status, modified files, test outputs, and clear instructions for the next session)
3. Stop immediately after the selected milestone. Do not proceed to subsequent phases without handoff.

---

## Coding Standards

### Security
- Electron windows must have `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Media must be served via a dedicated custom protocol (`plh-media://`) with path validation against registered course roots.
- Prevent directory traversal, untrusted window navigation, and arbitrary script execution on imported content.
- Validate all incoming IPC arguments with Zod schemas.

### Architecture
- **Layering**:
  `src/shared` -> `src/domain` -> `src/infrastructure` -> `src/main` / `src/preload` / `src/renderer`
- Renderer views:
  `Dashboard`, `My Courses`, `Learning Player`, `Learning Calendar`, `Practice & Assignments`, `Analytics`, `Achievements`, `Settings`.
- State Management:
  Zustand stores in `src/renderer/src/stores/` for UI and navigation state. Server/persisted domain state loaded via IPC bridge.
