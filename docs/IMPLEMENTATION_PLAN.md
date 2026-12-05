# Personal Learning Hub - Implementation Plan & Roadmap

## Phase Overview

| Phase | Description | Status |
|---|---|---|
| **Phase 1** | Architecture, repository initialization, Electron shell, tooling | **COMPLETED** |
| **Phase 2** | SQLite schema, migrations, and Drizzle repositories | **COMPLETED** |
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

## Phase 2 Detail (Completed)
- [x] Installed `better-sqlite3`, `drizzle-orm`, `drizzle-kit`, and `@electron/rebuild`.
- [x] Built native binary for Electron 33 (NODE_MODULE_VERSION 130) and configured cross-platform test runner (`ELECTRON_RUN_AS_NODE=1`).
- [x] Implemented comprehensive Drizzle ORM schema defining all 22 tables and indexes matching `docs/DATABASE_SCHEMA.md` in `src/infrastructure/repositories/schema.ts`.
- [x] Configured SQLite database connection with WAL mode, foreign keys enforcement, busy timeout, and normal synchronous mode in `src/main/database/connection.ts`.
- [x] Implemented automated versioned migration engine with transaction protection in `src/main/database/migrator.ts`.
- [x] Implemented domain repositories: `CourseRepository`, `SectionRepository`, `FileRepository`, `LessonRepository`, `ProgressRepository`, `SettingsRepository`, and `RewardRepository`.
- [x] Wired database repositories into IPC handlers in `src/main/ipc/registerIpc.ts` for settings, courses, and lesson progress.
- [x] Implemented integration test suite for migrations, foreign keys, cascade deletions, progress accumulation, settings persistence, and idempotent rewards (30 tests passing).

---

## Next Milestone: Phase 3
- **Objective**: Folder import engine and recursive filesystem indexing.
- **Scope**:
  - Implement recursive folder walker with bounded concurrency in `src/main/filesystem/scanner.ts`.
  - Canonicalize and validate imported root paths, preventing duplicate and overlapping roots.
  - Implement lightweight fingerprinting (file size + first 16KB chunk + mtime).
  - Categorize discovered files into VIDEO, DOCUMENT, CODE, and OTHER.
  - Map nested directory hierarchy to `course_sections` and playable video files to `lessons`.
  - Persist scanned course tree atomically to SQLite in a single transaction.
  - Support incremental rescanning for added, modified, moved, and deleted files while strictly preserving progress.
  - Add integration tests for edge cases: nested folders, duplicate imports, overlapping paths, empty folders, renamed files.
