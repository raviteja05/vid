# Personal Learning Hub - Implementation Plan & Roadmap

## Phase Overview

| Phase | Description | Status |
|---|---|---|
| **Phase 1** | Architecture, repository initialization, Electron shell, tooling | **COMPLETED** |
| **Phase 2** | SQLite schema, migrations, and Drizzle repositories | **COMPLETED** |
| **Phase 3** | Folder import engine and recursive filesystem indexing | **COMPLETED** |
| **Phase 4** | Course library, section tree, and navigation views | **COMPLETED** |
| **Phase 5** | Secure local video player, custom streaming protocol, and progress persistence | **COMPLETED** |
| **Phase 6** | Course/section/overall progress metrics and continue learning dashboard | **COMPLETED** |
| **Phase 7** | Study availability rules and calendar timetable views | **COMPLETED** |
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

## Phase 5 Detail (Completed)
- [x] Implemented custom privileged media streaming protocol (`plh-media://`) in `src/main/media/mediaProtocol.ts`.
- [x] Implemented HTTP 206 Partial Content range request streaming with fast seeking support.
- [x] Implemented strict path authorization guard (`isPathAuthorized`) preventing directory traversal attacks outside authorized course roots.
- [x] Registered `plh-media://` protocol in `src/main/bootstrap/app.ts` on application startup.
- [x] Defined universal `buildMediaUrl` in `src/shared/contracts/index.ts`.
- [x] Built HTML5 video player in `src/renderer/src/features/player/PlayerView.tsx`:
  - Custom UI controls: play/pause, seek slider, time elapsed/duration, speed selector (0.5x to 2x), volume slider, mute, fullscreen.
  - Previous and Next lesson navigation buttons.
  - Full keyboard shortcuts: Space/K (play/pause), ArrowLeft/J (seek -5s), ArrowRight/L (seek +5s), ArrowUp/Down (volume), M (mute), F (fullscreen), N (next), P (previous).
  - Curriculum navigation sidebar inside player allowing instant lesson switching.
- [x] Automatic progress persistence:
  - Flushes progress periodically every 5 seconds during active playback.
  - Flushes on pause, seek, lesson change, and window unload.
  - Saves continuous watched intervals in `watch_intervals` to prevent jump-to-end cheating.
  - Marks lesson completed when 90% threshold or video end is reached.
  - Restores last saved watch position on lesson open.
- [x] Unsupported codec detection with OS default player fallback button (`app:open-external`).
- [x] Added automated unit and integration tests for media protocol range parsing, traversal security, and player component (69 tests passing).

---

## Phase 6 Detail (Completed)
- [x] Implemented pure TypeScript progress calculation engine in `src/domain/progress/progressCalculator.ts`:
  - `calculateDurationWeightedProgress`: computes duration-weighted completion percentage: `(sum of min(watchedSeconds, durationSeconds)) / (sum of durationSeconds) * 100`, capping watched time at duration and falling back to lesson counts when durations are zero.
  - `calculateLessonCountProgress`: simple count-based completion percentage.
  - `calculateRemainingDuration`: computes remaining learning seconds across unfinished lessons.
  - `calculateProgressSummary`: computes overall summary metrics for courses and sections.
- [x] Implemented repository queries in `src/infrastructure/repositories/progressRepository.ts`:
  - `getMostRecentLesson()`: queries the most recently engaged lesson, joining course and lesson file metadata.
  - `getLibraryMetrics()`: queries active courses count, total watched seconds, completed lessons count, total lessons count, and calculates library-wide duration-weighted overall completion percentage.
  - `getRecentActivity(limit = 10)`: queries latest watch records with course title, lesson title, progress, and relative timestamp.
- [x] Added typed IPC channel and API contracts:
  - Channel `IPC_CHANNELS.STATS.GET_DASHBOARD: 'stats:get-dashboard'`.
  - Defined `DashboardOverview`, `ContinueLearningLesson`, `LibraryMetrics`, and `RecentActivityItem` interfaces in `src/shared/types/index.ts`.
  - Exposed `WindowApi.stats.getDashboard()` through `src/preload/api.ts`.
  - Registered IPC handler in `src/main/ipc/registerIpc.ts`.
- [x] Updated React `DashboardView.tsx`:
  - Live data retrieval from `window.api.stats.getDashboard()`.
  - Prominent "Continue Learning" hero banner displaying active course title, lesson title, playback position vs duration, progress bar, and "Resume Learning" button immediately routing to the Player.
  - Four key metric cards: Active Courses, Total Learning Time (formatted as hours and minutes), Completed Lessons, and Overall Progress percentage.
  - Recent Activity timeline with quick launch into the player.
  - Polished empty states when no courses or activity have been recorded yet.
- [x] Added unit and integration test suites:
  - `tests/domain/progressCalculator.test.ts` (13 tests): verified duration-weighted math, capping, zero-duration fallback, remaining time, and summaries.
  - `tests/repositories/dashboardStats.test.ts` (4 tests): verified `getMostRecentLesson`, `getLibraryMetrics`, and `getRecentActivity` on in-memory SQLite.
  - `tests/components/DashboardView.test.tsx` (3 tests): verified rendering metrics, continue learning banner, player navigation, and empty states.
- [x] Full validation: 89 passing automated tests across 21 test suites, 0 typecheck errors, clean production bundle, and clean test-mode Electron launch.

---

## Phase 7 Detail (Completed)
- [x] Pure domain weekly availability model implemented in `src/domain/scheduling/availability.ts`:
  - Default rules matching specification (Mon 60m, Tue 90m, Wed 60m, Thu 90m, Fri 60m, Sat 180m, Sun 120m -> 660m / 11.0h weekly capacity).
  - Helper functions: `calculateWeeklyCapacityMinutes`, `calculateWeeklyCapacityHours`, `getDefaultAvailabilityRules`, `isStudyDay`, `sortRulesMondayFirst`, `sortRulesSundayFirst`.
  - Re-exported via `src/domain/scheduling/index.ts`.
- [x] Shared validation schemas & IPC contracts:
  - Added `AvailabilityRuleSchema`, `UpdateAvailabilitySchema`, `GetScheduleSchema` in `src/shared/schemas/index.ts`.
  - Added `AvailabilityRule`, `ScheduleEntry`, `ScheduleEntryType`, `ScheduleEntryStatus`, `CalendarScheduleData` in `src/shared/types/index.ts`.
  - Added `IPC_CHANNELS.CALENDAR`: `calendar:get-availability`, `calendar:set-availability`, `calendar:get-schedule`.
  - Implemented `window.api.calendar` in `src/preload/api.ts`.
- [x] Availability repository implementation in `src/infrastructure/repositories/availabilityRepository.ts`:
  - `getAvailability()`: queries `availability_rules` and auto-seeds defaults if empty, returning Monday-first sorted rules.
  - `setAvailability()`: upserts rules by `dayOfWeek` into SQLite.
  - `getScheduleEntries()`: queries `schedule_entries` left-joined with `courses` and `lessons` with date range filtering.
  - `getCalendarSchedule()`: aggregates rules, schedule entries, and computed capacity metrics.
- [x] IPC Handlers registered in `src/main/ipc/registerIpc.ts` for all calendar channels.
- [x] Interactive Calendar View in `src/renderer/src/features/calendar/CalendarView.tsx`:
  - Top Bar with date range display, Previous/Next/Today controls, and Day/Week/Month view mode switcher.
  - Interactive "Weekly Study Capacity Budget" card:
    - 7 day columns (Mon, Tue, Wed, Thu, Fri, Sat, Sun).
    - Daily minutes inputs with quick +/- adjusters and Rest Day toggles.
    - Live weekly hours indicator recalculating dynamically (e.g. `11.0 hrs / week`).
    - "Save Budget" button persisting via `window.api.calendar.setAvailability()` with visual saved confirmation.
  - Multi-mode timetable grid:
    - Week view with 7 daily columns, capacity badges, rest day cards, and scheduled session cards.
    - Day view with timeline breakdown and session details.
    - Month view with day cells showing capacity and task counts.
  - Clear empty states highlighting Phase 8 deterministic study scheduler integration.
- [x] Comprehensive automated test coverage:
  - `tests/domain/availability.test.ts` (15 tests): verifies capacity math, rest day exclusions, defaults, sorting, and weekday mappings.
  - `tests/repositories/availabilityRepository.test.ts` (4 tests): verifies auto-seeding, rule updates, schedule queries, and date range filtering.
  - `tests/components/CalendarView.test.tsx` (6 tests): verifies budget card rendering, live capacity recalculation, rest day toggles, IPC save action, view mode switching, and Phase 8 notices.
  - `tests/contracts/schemas.test.ts`: added test suite for `UpdateAvailabilitySchema`.
- [x] Full validation: 118 passing tests across 24 test suites, 0 typecheck errors, clean production bundle, and clean test-mode Electron launch.

---

## Next Milestone: Phase 8
- **Objective**: Deterministic scheduling engine, feasibility, and ahead/behind tracking.
- **Scope**:
  - Implement deterministic scheduling engine in `src/domain/scheduling/scheduler.ts` as a pure TypeScript function.
  - Generate study plans and concrete calendar session allocations respecting daily availability budgets, lesson durations, and target deadlines without capacity overload.
  - Calculate schedule feasibility metrics and explain shortfalls when target dates are unachievable within configured weekly budgets.
  - Track ahead/behind status and compute progress variance against scheduled milestones.
  - Add IPC contracts and repository methods for learning plan creation, schedule generation, and rescheduling triggers.
  - Update CalendarView and Dashboard with study plan indicators and ahead/behind status banners.
  - Add comprehensive unit and integration tests for the deterministic scheduling engine and plan repositories.
