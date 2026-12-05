# Personal Learning Hub - Implementation Plan & Roadmap

## Phase Overview

| Phase | Description | Status |
|---|---|---|
| **Phase 1** | Architecture, repository initialization, Electron shell, tooling | **COMPLETED** |
| **Phase 2** | SQLite schema, migrations, and Drizzle repositories | **COMPLETED** |
| **Phase 3** | Folder import engine and recursive filesystem indexing | **COMPLETED** |
| **Phase 4** | Course library, section tree, and navigation views | **COMPLETED** |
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

## Phase 3 Detail (Completed)
- [x] Implemented canonicalization and directory validation in `src/main/filesystem/pathUtils.ts`.
- [x] Implemented duplicate and overlapping root directory protection (`checkPathOverlap`).
- [x] Implemented file categorizer (`src/main/filesystem/fileCategorizer.ts`) classifying files into `VIDEO`, `DOCUMENT`, `CODE`, and `OTHER`, and detecting native Chromium playability.
- [x] Implemented lightweight fingerprinting in `src/main/filesystem/fingerprint.ts` (combining size, mtime, and first 16KB hash) with zero full-file loading into memory.
- [x] Implemented pure TypeScript non-blocking MP4 duration extractor parsing `moov`/`mvhd` box headers.
- [x] Built recursive directory scanner in `src/main/filesystem/scanner.ts` with natural numeric sorting and clean title formatting.
- [x] Built transactional `CourseImportService` (`src/main/services/courseImportService.ts`) for atomic course creation and incremental rescanning.
- [x] Implemented incremental rescan logic: preserves existing lesson progress, updates modified files, marks removed files as `MISSING`, and transfers progress for moved files matching existing fingerprints.
- [x] Wired IPC channels `course:import` and `course:rescan` in `src/main/ipc/registerIpc.ts`.
- [x] Enhanced React `CoursesView` with live course listing, status badges, rescan action, library deletion with confirmation, and empty state.
- [x] Added 23 unit & integration tests across 5 new test suites (totaling 53 passing tests).

---

## Phase 4 Detail (Completed)
- [x] Defined `CourseDetails` and recursive `CourseSectionDetail` types in `src/shared/types/index.ts`.
- [x] Defined IPC contract `course:get-details` in `src/shared/contracts/index.ts` and implemented in preload bridge.
- [x] Implemented `CourseRepository.getCourseDetails(courseId)` building a multi-level section tree with grouped lessons, files, durations, and progress summary.
- [x] Implemented IPC handler for `course:get-details` in `src/main/ipc/registerIpc.ts`.
- [x] Built `CourseDetailView.tsx` with:
  - Course hero banner showing title, path, status, lesson count, duration, and progress stats.
  - Interactive recursive section accordion tree with duration and lesson counts.
  - Playable lesson rows with play buttons routing directly into the video player.
  - Resources & Attachments tab listing all non-video files (.pdf, .docx, code) with category filters (`DOCUMENT`, `CODE`, `OTHER`).
  - Native OS file launcher via `window.api.app.openExternal()` with user confirmation.
  - Real-time search filter matching lessons, sections, and file attachments.
- [x] Enhanced `CoursesView.tsx` to seamlessly toggle between the grid of courses and the detailed curriculum view.
- [x] Added unit and integration tests for course details hierarchy building and UI view interactions (58 tests passing).

---

## Next Milestone: Phase 5
- **Objective**: Secure local video player, custom streaming protocol, and progress persistence.
- **Scope**:
  - Implement custom privileged media protocol (`plh-media://`) in `src/main/media/mediaProtocol.ts` with HTTP 206 Partial Content range seeking.
  - Enforce path authorization ensuring media requests only resolve to authorized files within registered imported course roots (traversal protection).
  - Implement full-featured video player component in `src/renderer/src/features/player/PlayerView.tsx`:
    - Play/pause, seek bar, time display, volume, mute, fullscreen.
    - Playback speeds: 0.5x, 0.75x, 1x, 1.25x, 1.5x, 1.75x, 2x.
    - Previous and Next lesson navigation.
    - Keyboard shortcuts (Space for play/pause, Left/Right arrows for seek 5s, M for mute, F for fullscreen).
    - Curriculum navigation sidebar inside player.
  - Automatic progress persistence:
    - Periodic position persistence every ~5 seconds during active playback.
    - Immediate save on pause, seek, lesson change, and app close.
    - Watched intervals tracking (`watch_intervals`) preventing jump-to-end cheating.
    - Configurable completion threshold (90% duration watched).
  - Error detection for unsupported codecs with external OS player fallback button.
  - Add integration tests for media protocol streaming, range parsing, and player progress debouncing.
