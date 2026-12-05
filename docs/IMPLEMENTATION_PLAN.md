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

## Phase 8 Detail (Completed)
- [x] Implemented pure TypeScript deterministic scheduling engine in `src/domain/scheduling/scheduler.ts`:
  - `calculateLessonEstimatedMinutes`: applies optional buffer time percentage and enforces a minimum 1-minute floor.
  - `analyzeFeasibility`: calculates total required hours/minutes, sequential projected realistic completion date based on active weekly availability rules, checks deadline feasibility against target dates, and provides shortfall hours/minutes with explanations.
  - `generateSchedule`: sequentially allocates course lessons across active study days, respects daily available capacity without overloading, splits lessons across sessions or days when duration exceeds daily capacity or `maxSessionMinutes`, skips rest days and 0-minute days, and generates ISO timestamped `ScheduledSession` entries.
  - `calculateScheduleStatus`: evaluates planned minutes to date vs total completed minutes, determines ahead/behind status (`ON_TRACK`, `AHEAD`, `BEHIND`), and computes `learningDebtMinutes` and `learningDebtHours` from past unfinished sessions.
  - Re-exported via `src/domain/scheduling/index.ts`.
- [x] Shared validation schemas, types, and IPC contracts:
  - `src/shared/schemas/index.ts`: added `GenerateScheduleSchema`, `ClearScheduleSchema`, and `GetPlanStatusSchema`.
  - `src/shared/types/index.ts`: defined `AheadBehindStatus`, `LearningPlan`, `FeasibilityReport`, `SchedulePlanStatus`, and expanded `CalendarScheduleData` with `activePlan` and `planStatus`.
  - `src/shared/contracts/index.ts`: defined `IPC_CHANNELS.CALENDAR`: `GENERATE_SCHEDULE`, `CLEAR_SCHEDULE`, `GET_PLAN_STATUS`, and typed `WindowApi.calendar` methods.
  - `src/preload/api.ts`: implemented `generateSchedule`, `clearSchedule`, and `getPlanStatus` invoking IPC.
- [x] Schedule repository implementation in `src/infrastructure/repositories/scheduleRepository.ts`:
  - `getActivePlan(courseId?)`: retrieves the current active learning plan from SQLite.
  - `saveSchedulePlan(planData, entries)`: atomic SQLite transaction deactivating prior active plans for the course, saving new plan, and persisting concrete schedule entries.
  - `clearPlan(planId)`: cascades deletion of schedule entries and removes the learning plan.
  - `getPlanStatus(planId?, referenceDate?)`: computes ahead/behind progress metrics, variance, and learning debt joining lessons and `lesson_progress`.
  - Re-exported via `src/infrastructure/repositories/index.ts`.
  - Enhanced `AvailabilityRepository.getCalendarSchedule` to bundle `activePlan` and `planStatus`.
- [x] IPC Handlers registered in `src/main/ipc/registerIpc.ts`:
  - Wired `calendar:generate-schedule`, `calendar:clear-schedule`, and `calendar:get-plan-status` with Zod validation, lesson tree flattening, and error handling.
- [x] Calendar UI integration in `src/renderer/src/features/calendar/CalendarView.tsx`:
  - "New Study Plan" button opening the Plan Generator Modal.
  - Plan Generator Modal:
    - Select course from imported library.
    - Plan title customization and target completion date picker.
    - Live Feasibility Preview showing required hours, daily pace needed, feasible badge or deadline warning with earliest projected completion date.
    - Deterministic schedule generation action.
  - Active Plan Status Bar on Calendar:
    - Active plan title, course badge, start date, target date, and projected completion date.
    - Ahead/Behind status badge (`On Track`, `Ahead by Xm`, `Behind: Ym Learning Debt`).
    - Feasibility badge (`Feasible`, `Deadline Warning`).
    - "Clear Plan" button with confirmation.
  - Timetable session rendering across Day, Week, and Month views showing lesson title, time slot, duration, and status badge.
- [x] Comprehensive automated test coverage (143 passing tests across 27 suites):
  - `tests/domain/scheduler.test.ts` (11 tests): verifies feasibility math, shortfall computation, projected dates, sequential day allocation, rest day skipping, session duration constraints, ahead/behind variance, and learning debt.
  - `tests/repositories/scheduleRepository.test.ts` (4 tests): verifies atomic plan & entry persistence, prior plan deactivation, cascading clearing, and plan status computation.
  - `tests/components/CalendarSchedule.test.tsx` (5 tests): verifies active plan status bar, scheduled session rendering in timetable, plan generator modal interaction, generation IPC invocation, and plan clearing.
  - `tests/contracts/schemas.test.ts`: added test suites for `GenerateScheduleSchema` and `ClearScheduleSchema`.
- [x] Full validation: 143 passing tests across 27 test suites, 0 typecheck errors, clean production bundle, and clean test-mode Electron launch.

---

## Next Milestone: Phase 9
- **Objective**: Practice task and assignment workflow, submission simulation, and milestone progress.
- **Scope**:
  - Implement practice tasks and assignments domain logic and schemas.
  - Add task tracking repository and IPC channels for creating, updating, and completing practice tasks and assignments.
  - Support assignment milestone deadlines integrated into calendar scheduling.
  - Build UI views for Practice & Assignments feature tab.
  - Add unit and integration tests for practice task persistence and UI workflows.
