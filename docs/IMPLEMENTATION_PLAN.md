# Personal Learning Hub - Implementation Plan & Roadmap

## Phase Overview

| Phase | Description | Status |
|---|---|---|
| **Phase 1** | Architecture, repository initialization, Electron shell, tooling | **COMPLETED** |
| **Phase 2** | SQLite schema, migrations, and Drizzle repositories | Pending |
| **Phase 3** | Folder import engine and recursive filesystem indexing | Pending |
| **Phase 4** | Course library, section tree, and navigation views | Pending |
| **Phase 5** | Secure local video player, custom streaming protocol, and progress persistence | Pending |
| **Phase 6** | Course/section/overall progress metrics and continue learning dashboard | Pending |
| **Phase 7** | Study availability rules and calendar timetable views | Pending |
| **Phase 8** | Deterministic scheduling engine, feasibility, and ahead/behind tracking | Pending |
| **Phase 9** | Practice tasks, assignments, and workload estimation models | Pending |
| **Phase 10** | Missed-session automatic rescheduling and learning debt calculations | Pending |
| **Phase 11** | XP rewards, streaks, achievements, and gamification | Pending |
| **Phase 12** | Analytics dashboards, workload forecasting, and Recharts visualizations | Pending |
| **Phase 13** | Database backup, safe restore, course relocation, and application settings | Pending |
| **Phase 14** | Performance benchmarking, security hardening, E2E testing, and packaging | Pending |

---

## Phase 1 Detail (Completed)
- [x] Initialized Git repository and configured robust `.gitignore`.
- [x] Configured `package.json` with Electron 33, React 18, TypeScript 5, Vite 5, Tailwind CSS, Zustand, and Vitest.
- [x] Set up `electron.vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json`, `tailwind.config.js`, and `postcss.config.js`.
- [x] Designed core domain data types and entity interfaces in `src/shared/types/`.
- [x] Created Zod validation schemas for cross-boundary IPC in `src/shared/schemas/`.
- [x] Defined typed IPC contracts (`IPC_CHANNELS`, `ApiResponse`, `WindowApi`) in `src/shared/contracts/`.
- [x] Built secure preload bridge (`src/preload/index.ts`, `src/preload/api.ts`).
- [x] Configured Electron main process with single-instance lock, window management, and security policies (CSP, navigation guards, window-open handlers).
- [x] Built Udemy-inspired React UI shell with custom sidebar navigation, header with system info & streak badges, and views for all 8 main sections.
- [x] Implemented Zustand navigation store with course/lesson routing capabilities.
- [x] Implemented unit and integration test suite with Vitest and React Testing Library (15 tests passing).
- [x] Verified Electron launch execution (`npx electron . --test-launch`).
- [x] Created comprehensive documentation suite in `docs/` and `AGENTS.md`.

---

## Next Milestone: Phase 2
- **Objective**: Implement SQLite metadata persistence using Drizzle ORM.
- **Scope**:
  - Install `better-sqlite3` and `drizzle-orm` / `drizzle-kit`.
  - Implement full schema definitions matching `docs/DATABASE_SCHEMA.md`.
  - Set up SQLite database connection in `src/main/database/` with WAL mode and foreign key enforcement.
  - Implement versioned migrations system.
  - Implement repository classes in `src/infrastructure/repositories/`.
  - Add integration tests verifying schema creation, foreign key constraints, and CRUD operations.
