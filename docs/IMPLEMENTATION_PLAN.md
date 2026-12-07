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
| **Phase 8** | Deterministic scheduling engine, feasibility, and ahead/behind tracking | **COMPLETED** |
| **Phase 9** | Practice tasks, assignments, and workload estimation models | **COMPLETED** |
| **Phase 10** | Missed-session automatic rescheduling and learning debt calculations | **COMPLETED** |
| **Phase 11** | XP rewards, streaks, achievements, and gamification | **COMPLETED** |
| **Phase 12** | Analytics dashboards, workload forecasting, and Recharts visualizations | **COMPLETED** |
| **Phase 13** | Database backup, safe restore, course relocation, and application settings | **COMPLETED** |
| **Phase 14** | Performance benchmarking, security hardening, E2E testing, and packaging | **COMPLETED** |
| **Phase 15** | PDF Book Import, Schema Extension, and Chapter Parsing Engine | **COMPLETED** |
| **Phase 16** | PDF Reader Friendly View & Page-based Reading Progress | **COMPLETED** |
| **Phase 17** | Text Highlighting & Automatic Book Notes Capture | **COMPLETED** |
| **Phase 18** | Book Calendar Scheduling & Unified Study Plans | **COMPLETED** |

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

## Phase 9 Detail (Completed)
- [x] Workload estimation and practice domain models in `src/domain/practice/workload.ts`:
  - `calculateWorkload`: calculates viewing estimate (`videoMinutes / playbackSpeed`), note-taking buffer, revision buffer, practice time, and honest total study workload in minutes and hours.
  - `resolveAssignmentStatus`: determines assignment status based on `dueDate`, reference date, and completion status (flags `OVERDUE` dynamically for uncompleted past due dates).
  - `shouldInsertPracticeCheckpoint`: milestone interval helper for lesson counts and study hours.
  - Re-exported via `src/domain/practice/index.ts`.
- [x] Shared validation schemas, types, and IPC contracts:
  - `src/shared/schemas/index.ts`: added `CreateAssignmentSchema`, `UpdateAssignmentSchema`, `CreatePracticeTaskSchema`, `UpdatePracticeTaskSchema`, `DeleteTaskSchema`, `CalculateWorkloadSchema`.
  - `src/shared/types/index.ts`: defined `Assignment`, `PracticeTask`, `AssignmentProgress`, `WorkloadEstimate`.
  - `src/shared/contracts/index.ts`: added `IPC_CHANNELS.PRACTICE`: `list-tasks`, `create-task`, `update-task`, `delete-task`, `list-assignments`, `create-assignment`, `update-assignment`, `delete-assignment`, `calculate-workload`.
  - Implemented `WindowApi.practice` in `src/preload/api.ts`.
- [x] Practice repository implementation in `src/infrastructure/repositories/practiceRepository.ts`:
  - CRUD operations for `practice_tasks`, `assignments`, and `assignment_progress` in SQLite.
  - Dynamic evaluation and auto-flagging of `OVERDUE` status for assignments past due date.
  - Course joins to supply course titles for practice tasks and assignments.
  - Re-exported via `src/infrastructure/repositories/index.ts`.
- [x] IPC Handlers registered in `src/main/ipc/registerIpc.ts` for all practice and assignment operations with Zod validation.
- [x] UI implementation in `src/renderer/src/features/practice/PracticeView.tsx`:
  - Summary metric cards for Pending, In Progress, Completed, and Overdue tasks.
  - Live Workload Calculator Widget with speed adjustment (1.0x to 2.0x), note buffer, revision time, and practice minutes.
  - Filter by course dropdown and tab switcher between Assignments and Practice Tasks.
  - Creation modal for new assignments (with due date, estimated minutes, description) and practice tasks.
  - Task and assignment cards with status toggle ("Complete" / "Reopen"), duration badges, course badges, and deletion actions.
- [x] Automated test suites:
  - `tests/domain/workload.test.ts` (9 tests): verified workload formula, playback speed adjustments, assignment overdue status calculation, and practice checkpoints.
  - `tests/repositories/practiceRepository.test.ts` (2 tests): verified SQLite CRUD, status transitions, progress notes, and overdue status evaluation.
  - `tests/components/PracticeView.test.tsx` (4 tests): verified rendering summary metrics, calculator preview, tab switching, modal creation, and completion toggle.
- [x] Full validation: 0 typecheck errors, production build clean, all tests passing.

---

## Phase 10 Detail (Completed)
- [x] Pure TypeScript rescheduling engine in `src/domain/scheduling/rescheduler.ts`:
  - Preserves completed sessions and reallocates the selected plan's unfinished work in chronological order, carrying forward only remaining minutes.
  - Retains task IDs for practice/assignment entries and starts today's work no earlier than the current local time.
  - Calculates exact learning debt in minutes and hours.
  - Strategies:
    - `AUTO_REALLOCATE`: replans missed and pending work at normal capacity, keeps the target date, and reports whether it will be met.
    - `EXTEND_DEADLINE`: replans at normal capacity and extends the target only when the projected finish is later.
    - `INCREASE_CAPACITY`: applies the selected extra minutes per active study day, keeps the target date, and reports deadline feasibility and minimum extra pace.
  - Re-exported via `src/domain/scheduling/index.ts`.
- [x] Shared validation schemas, types, and IPC contracts:
  - `src/shared/schemas/index.ts`: added `ReschedulePlanSchema`.
  - `src/shared/types/index.ts`: defined `RescheduleStrategy`, `ReschedulePreview`.
  - `src/shared/contracts/index.ts`: added `IPC_CHANNELS.CALENDAR.PREVIEW_RESCHEDULE`, `APPLY_RESCHEDULE`, and typed `WindowApi.calendar` methods.
  - Implemented `previewReschedule` and `applyReschedule` in `src/preload/api.ts`.
- [x] Schedule repository enhancement in `src/infrastructure/repositories/scheduleRepository.ts`:
  - Added `applyReschedulePlan(planId, updatedEntries, newTargetDate)` executing atomically inside a SQLite transaction.
  - Replaces active plan entries and updates target date if extended.
- [x] IPC Handlers registered in `src/main/ipc/registerIpc.ts` for preview and apply reschedule channels.
- [x] Interactive UI Integration:
  - `src/renderer/src/features/calendar/RescheduleDialog.tsx`:
    - Modal showing exact learning debt callout.
    - Strategy selector (Auto Reallocate, Extend Deadline, Increase Daily Capacity with custom minutes).
    - Plan impact preview showing reallocated sessions, projected finish, deadline feasibility, selected extra capacity, and minimum extra pace.
    - "Apply Reschedule" button committing updates atomically and refreshing timetable immediately.
  - `src/renderer/src/features/calendar/CalendarView.tsx`:
    - Displays "Reschedule" button next to "Behind: Xm Debt" badge and navigates to the first pending session after applying a new schedule.
  - `src/renderer/src/features/dashboard/DashboardView.tsx`:
    - Displays prominent Learning Debt warning banner when active plan is behind, linking directly to Calendar Rescheduler.
- [x] Automated test suites:
  - `tests/domain/rescheduler.test.ts` (8 tests): covers learning debt, selected-plan isolation, partial work, practice task identity, current-time allocation, and strategy impacts.
  - `tests/repositories/rescheduling.test.ts` (2 tests): verifies atomic SQLite rescheduling, target date update, and practice task persistence.
  - `tests/components/RescheduleDialog.test.tsx` (2 tests): verifies dialog rendering, strategy selection, impact preview, and reschedule application.
  - `tests/components/CalendarSchedule.test.tsx` (7 tests): verifies calendar refresh and navigation to a reallocated session.
- [x] Follow-up validation: focused scheduling/calendar tests passed (19 tests), typecheck passed, and production build passed. Full suite: 234 passed and one unrelated timestamp-order test failed in `dashboardStats.test.ts`; that file passed when run alone (4 tests).

---

## Phase 11: Gamification (XP, Levels, Streaks & Achievements)
- [x] Domain Gamification Rules & Algorithms:
  - `src/domain/rewards/gamification.ts`:
    - Configured standard XP award values: LESSON_COMPLETE (10 XP), SECTION_COMPLETE (50 XP), ASSIGNMENT_COMPLETE (30 XP), DAILY_GOAL (20 XP), STREAK_7_DAYS (100 XP), COURSE_COMPLETE (500 XP).
    - Quadratic level calculation formula $\text{Level} = \lfloor \sqrt{\text{totalXP} / 100} \rfloor + 1$ with level progress percentage and XP required for next level.
    - Rest-day aware streak calculation preserving streaks when non-study days are designated rest days, and resetting to 1 when expected study days are missed.
    - Idempotent achievements evaluation engine with predefined catalog ('first-step', 'first-lesson', 'streak-3', 'streak-7', 'course-finisher', 'assignment-ace', 'speed-demon', 'dedicated-learner').
  - Re-exported via `src/domain/rewards/index.ts`.
- [x] Shared validation schemas, types, and IPC contracts:
  - `src/shared/types/index.ts`: added `GamificationProfile`, `AchievementDefinition`, `LevelInfo`.
  - `src/shared/contracts/index.ts`: added `IPC_CHANNELS.REWARDS` (`GET_PROFILE`, `CLAIM_REWARD`, `RECORD_ACTIVITY`), and typed `WindowApi.rewards` methods.
  - Implemented typed bridge methods in `src/preload/api.ts`.
- [x] Reward repository enhancement in `src/infrastructure/repositories/rewardRepository.ts`:
  - Catalog seeding for achievements.
  - Strictly idempotent XP awarding via UNIQUE constraint on `source_event_id`.
  - Rest-day aware streak progression and SQLite queries for aggregate learner stats.
  - Automatic achievement unlocking with bonus XP grant.
  - `getGamificationProfile` returning total XP, level progression, streaks, catalog, and recent rewards log.
- [x] Automatic event hooking into video progress saving (`lesson:save-progress`) and assignment updates (`practice:update-assignment`).
- [x] Interactive UI Integration:
  - `src/renderer/src/features/rewards/RewardsView.tsx`: Profile header banner, Level progress bar, KPI metric cards, Badges catalog grid, and recent XP activity log.
  - `src/renderer/src/components/layout/Header.tsx`: live streak count and total XP indicators.
- [x] Automated test suites:
  - `tests/domain/gamification.test.ts` (12 tests): verifies XP awarding math, level progression, rest-day streak preservation, and achievement triggers.
  - `tests/repositories/rewardProfile.test.ts` (3 tests): verifies SQLite profile generation, idempotent deduplication, and achievement unlocks.
  - `tests/components/RewardsView.test.tsx` (3 tests): verifies component rendering, level progress, streak cards, and achievement badges.

---

## Phase 12: Analytics Dashboards & Workload Forecasting
- [x] Domain Analytics & Forecasting Engine:
  - `src/domain/analytics/forecasting.ts`:
    - Daily active study time aggregation and time series generation.
    - Planned vs Actual study comparison.
    - Study Consistency Score formula: $\text{Consistency} = \frac{\text{Active Study Days}}{\text{Planned Study Days}} \times 100$.
    - Dynamic course completion date forecasting based on average daily pace over observation windows.
  - Re-exported via `src/domain/analytics/index.ts`.
- [x] Shared validation schemas, types, and IPC contracts:
  - `src/shared/types/index.ts`: added `AnalyticsSummary`, `DailyStudyRecord`, `CourseCompletionTrend`.
  - `src/shared/contracts/index.ts`: added `IPC_CHANNELS.ANALYTICS` (`GET_SUMMARY`, `GET_TIME_SERIES`) and typed `WindowApi.analytics` methods.
  - Implemented typed bridge methods in `src/preload/api.ts`.
- [x] Analytics repository in `src/infrastructure/repositories/analyticsRepository.ts`:
  - Queries `learning_sessions`, `lesson_progress`, `schedule_entries`, and `courses`.
  - Aggregates daily actual vs planned study minutes time series.
  - Computes course-by-course completion progress and projected completion dates.
  - Calculates accumulated learning debt backlog from missed schedule entries.
  - Re-exported via `src/infrastructure/repositories/index.ts`.
- [x] Registered IPC handlers in `src/main/ipc/registerIpc.ts` for analytics summary and time series retrieval.
- [x] Interactive UI Integration:
  - `src/renderer/src/features/analytics/AnalyticsView.tsx`:
    - Observation window selector (7, 14, 30 days).
    - KPI metric cards (Total Active Time, Average Daily Pace, Study Consistency Score, Accumulated Debt).
    - Daily Study Time BarChart with average pace reference line using Recharts.
    - Planned vs Actual Cumulative Hours AreaChart using Recharts.
    - Course Completion Trajectory Forecasts with progress bars and projected finish dates.
- [x] Automated test suites:
  - `tests/domain/analytics.test.ts` (9 tests): verifies pace calculation, consistency scoring, finish date projection, and date slot generation.
  - `tests/repositories/analyticsRepository.test.ts` (2 tests): verifies SQLite time series queries and analytics summary aggregation.
  - `tests/components/AnalyticsView.test.tsx` (2 tests): verifies metric cards, forecast callouts, and chart containers.
- [x] Full validation: 191 passing tests across 39 test suites, 0 typecheck errors, clean production bundle, and clean test-mode Electron launch.

---

## Phase 13: Database Backup, Safe Restore, Course Relocation & Settings
- [x] Backup & Restore Service in `src/main/services/backupService.ts`:
  - `createBackup(destinationFilePath?)`: Uses `better-sqlite3`'s `rawDb.backup(destPath)` to create an online, consistent point-in-time snapshot. Returns metadata (`backupPath`, `sizeBytes`, `createdAt`).
  - `restoreBackup(backupFilePath)`:
    - Pre-flight integrity verification: opens candidate file in temporary DB instance, runs `PRAGMA integrity_check;`. Rejects corrupt or invalid SQLite files before touching active DB.
    - Checkpoints WAL and creates safety snapshot of active DB to `learning_hub.db.pre_restore_bak` before overwriting.
    - Safely closes active connection, removes stale WAL/SHM files, replaces database file, re-opens, and runs `runMigrations` to guarantee schema compatibility.
  - `exportJsonMetadata(destinationFilePath?)`: Exports courses metadata, sections, lessons, notes, bookmarks, learning plans, availability rules, and settings into portable JSON.
  - `importJsonMetadata(jsonFilePath)`: Validates JSON against schema and safely imports/merges metadata with foreign key guards.
  - `getStorageDiagnostics()`: Returns database file size in bytes, backup count, and userDataPath.
- [x] Course Relocation Engine:
  - Enhanced `importService.relocateCourse`:
    - Verifies new root directory exists on disk.
    - Validates against duplicate or overlapping course root paths.
    - Scans new directory and matches files by relative path and fingerprint.
    - Preserves existing progress, lesson IDs, watch intervals, and bookmarks.
    - Re-links section hierarchy and updates `courses.root_path`.
- [x] Schemas, Types, and IPC Contracts:
  - Added `BackupInfo`, `RestoreResult`, `ExportData` to `src/shared/types/index.ts`.
  - Added `CreateBackupSchema`, `RestoreBackupSchema`, `ExportJsonSchema`, `ImportJsonSchema`, `ExportDataSchema` to `src/shared/schemas/index.ts`.
  - Added `IPC_CHANNELS.BACKUP` channels and `WindowApi.backup` contract to `src/shared/contracts/index.ts`.
  - Implemented typed bridge methods in `src/preload/api.ts`.
- [x] IPC Handlers in `src/main/ipc/registerIpc.ts`:
  - Registered handlers for backup creation, restoration, JSON export/import, and native file dialogs.
  - Connected `course:relocate` to full course relocation engine.
  - Added active DB refresh listener to update repository connections upon restore.
- [x] Enhanced Settings View in `src/renderer/src/features/settings/SettingsView.tsx`:
  - General Preferences: Theme toggle (Dark / Light / System, applying `.dark` or `.light` class to `document.documentElement`), playback speed, completion threshold (50-100%), and daily study goal.
  - Backup & Restore Panel: Create SQLite backup, restore from backup with confirmation modal and safety copy, export/import portable JSON with explanatory notice.
  - Relocate Course Section: Course selector and folder relocation action.
  - Storage Diagnostics: Live app metadata, user data folder launcher, and protocol security notice.
- [x] Automated test suites:
  - `tests/services/backupService.test.ts` (5 tests): verifies consistent snapshot creation, corrupt backup rejection, safe restoration with pre-restore safety copy, JSON export/import, and malformed schema rejection.
  - `tests/services/courseRelocation.test.ts` (3 tests): verifies relocation with progress preservation, non-existent folder rejection, and overlapping path rejection.
  - `tests/components/SettingsView.test.tsx` (4 tests): verifies theme toggling, preferences saving, backup triggering, and course relocation invocation.

---

## Phase 14: Performance Hardening, Critical Acceptance Tests & Packaging
- [x] Comprehensive Acceptance Test Suite for the 18 Critical Cases (`tests/acceptance/criticalCases.test.ts`):
  1. Case 1: Nested folder import preserving sections and file associations.
  2. Case 2: Duplicate & overlapping root import rejection.
  3. Case 3: Multiple courses independence and progress isolation.
  4. Case 4: Empty/unreadable folders graceful handling without crash.
  5. Case 5: Restart & resume video position persistence across connection restarts.
  6. Case 6: Preserves progress and watch intervals on rescan and relocation.
  7. Case 7: Renamed and deleted files handling (marking MISSING and tracking moves via fingerprint).
  8. Case 8: Seek directly to end without earning completion (watch intervals guard).
  9. Case 9: Missed and partially completed study sessions detection and learning debt tracking.
  10. Case 10: Automatic rescheduling and infeasible deadline detection.
  11. Case 11: Practice/assignment completion tracking and workload calculation.
  12. Case 12: No duplicate XP after restart (idempotent `source_event_id` constraint).
  13. Case 13: Database backup & restore consistency.
  14. Case 14: Crash recovery (WAL mode resilience and transaction rollback).
  15. Case 15: Local calendar dates and rest-day streak preservation.
  16. Case 16: Large library scalability simulation (500 courses indexing benchmark with query latency < 200ms).
  17. Case 17: Media path traversal security guard and Zod IPC schema validation.
  18. Case 18: Unsupported video codec detection and external player fallback.
- [x] Security & Performance Audit:
  - Context isolation: true, nodeIntegration: false, sandbox: true verified across all windows.
  - Navigation guards and CSP headers enforced.
  - All privileged operations flow through typed, Zod-validated IPC contracts.
  - Debounced progress writes and indexed SQLite queries.
- [x] Electron Builder Packaging Configuration:
  - Configured `appId: "com.personal.learninghub"`, `productName: "Personal Learning Hub"`, Windows NSIS / portable targets.
  - Configured `asarUnpack: ["**/node_modules/better-sqlite3/**/*"]` for reliable native module loading.
  - Added packaging scripts: `npm run package` and `npm run make`.
- [x] Full validation: 221 passing tests across 43 test suites, 0 typecheck errors, clean production bundle, and clean test-mode Electron launch (`npx electron . --test-launch`).

---

## Project Status: ALL 14 PHASES COMPLETED
Personal Learning Hub is fully implemented, hardened, and verified ready for production release!

---

## Completed Enhancements: Course Management (Reset & Removal)
- [x] Course Reset (Restart Course & Calendar):
  - IPC contract `course:reset` taking `{ courseId: string }`.
  - Atomically resets lesson progress, watch intervals, and learning sessions for the course.
  - Resets associated practice tasks (`PENDING`) and assignments (`NOT_STARTED`) and removes assignment progress.
  - Clears active/completed learning plans and schedule entries tied to the course, allowing fresh calendar schedule generation.
  - UI action with confirmation modal in `CourseDetailView.tsx` and quick action in `CoursesView.tsx`.
- [x] Course Removal (Delete Imported Course):
  - IPC contract `course:delete` taking `{ courseId: string }` or string ID.
  - Deletes the course row via SQLite cascading deletion (removing sections, files, lessons, progress, notes, bookmarks, tasks, assignments).
  - Cleans up associated learning plans and schedule entries.
  - UI action with confirmation modal in `CoursesView.tsx` and `CourseDetailView.tsx`.
  - Automated test coverage in `tests/repositories/courseRepository.test.ts`, `tests/contracts/schemas.test.ts`, `tests/components/CourseDetailView.test.tsx`, and `tests/components/CoursesView.test.tsx`.

---

## Phase 15: PDF Book Import, Schema Extension & Chapter Parsing (Completed)
- [x] Database Schema & Migrations:
  - Added migration `002_books_and_highlights` in `src/main/database/migrator.ts`.
  - Added `course_type` column to `courses` table (`'VIDEO' | 'BOOK'`, default `'VIDEO'`).
  - Added `start_page`, `end_page`, and `page_count` columns to `lessons` table.
  - Added `book_highlights` table with foreign keys, indexes, and full support for text highlights.
  - Updated Drizzle ORM schema definitions in `src/infrastructure/repositories/schema.ts`.
  - Updated `CourseRepository` to map `courseType` and lesson page properties.
- [x] Pure TypeScript PDF Parser & Outline/Chapter Extractor (`src/main/pdf/pdfParser.ts`):
  - Fast, deterministic PDF reader extracting total page count, document title, and indirect object references.
  - Hierarchical outline/table-of-contents traversal decoding both literal strings and UTF-16BE hex strings.
  - Mapped outline entries to chapter lessons with `startPage`, `endPage`, `pageCount`, and reading durations (120s/page).
  - Robust fallback chunking into logical 20-page reading sections when outline is missing.
- [x] Book Import Service (`src/main/services/bookImportService.ts`):
  - Validates file path, confirms `.pdf` format, and checks for duplicates.
  - Fingerprints file and extracts structural metadata.
  - Atomically creates course record (`courseType: 'BOOK'`), root section (`'Chapters'`), course file, and chapter lessons in SQLite.
- [x] Media Streaming Protocol Update (`src/main/media/mediaProtocol.ts`):
  - Added `.pdf: 'application/pdf'` to `MIME_TYPES`.
  - Updated `isPathAuthorized` to authorize streaming single-file book imports.
- [x] IPC Contracts, Schemas & Preload Bridge:
  - Added `IPC_CHANNELS.BOOK.IMPORT` and `IPC_CHANNELS.APP.SELECT_FILE`.
  - Created Zod validation schemas `ImportBookSchema` and `SelectFileOptionsSchema`.
  - Wired typed `window.api.book.importBook()` and `window.api.app.selectFile()` in preload.
- [x] UI Integration:
  - Added "Import Book (PDF)" button in `CoursesView.tsx`.
  - Added "Book" badge, chapters count, and "Read" button on book cards.
  - Updated `CourseDetailView.tsx` with Book hero badges, "Total Chapters", "Completed Chapters", and chapter page ranges.
- [x] Automated Testing:
  - PDF parser unit tests (`tests/pdf/pdfParser.test.ts`): 6 tests passing.
  - Book import integration tests (`tests/services/bookImportService.test.ts`): 4 tests passing.
  - Media protocol single-file authorization tests (`tests/media/mediaProtocol.test.ts`): 9 tests passing.
  - Schema validation tests (`tests/contracts/schemas.test.ts`): 14 tests passing.
  - UI component tests (`CoursesView.test.tsx` and `CourseDetailView.test.tsx`): 11 tests passing.

---

## Phase 16: PDF Reader Friendly View & Page-based Reading Progress (Completed)
- [x] Build high-fidelity, distraction-free PDF Reader component using `pdfjs-dist`:
  - Canvas page rendering with dynamic responsive scale calculation.
  - Zoom controls (fit width, fit page, 50% - 250% manual step zoom).
  - Page navigation controls (prev/next page, page jump input, current page / total pages display).
  - Keyboard navigation shortcuts (ArrowLeft/Right, PageUp/Down, Home/End, +/-).
  - Reader theme modes (Dark, Light, Sepia).
  - Fullscreen toggle for distraction-free reading.
- [x] Reader Sidebar & Chapters Curriculum:
  - Interactive Table of Contents / Chapter list matching video curriculum sidebar.
  - Clicking any chapter jumps directly to its `startPage`.
  - Automatic active chapter tracking based on current page number.
  - Manual "Mark Read" action button and auto-completion when chapter end page is reached.
  - Real-time chapter completion checkmarks.
- [x] Reading Progress Persistence:
  - Debounced page saving via `window.api.lesson.saveProgress()`.
  - Restores last-read page on load using `lastPositionSeconds`.
  - Sticky chapter completion persistence awarding XP and updating streaks.
- [x] Player Routing Integration:
  - `PlayerView.tsx` automatically detects `courseType === 'BOOK'` and delegates rendering to `PdfReaderView`.
- [x] Automated Testing:
  - `tests/components/PdfReaderView.test.tsx` (6 tests passing): title, chapters TOC, page counter, pagination navigation, chapter sidebar jump, manual chapter completion, sidebar visibility toggle, back button navigation.
  - `tests/components/PlayerView.test.tsx` (8 tests passing): verified video playback behavior and book reader delegation.

---

## Phase 17: Text Highlighting & Automatic Book Notes Capture (Completed)
- [x] Selectable Text Layer:
  - PDF.js text layer overlay over canvas for native text selection.
- [x] Highlighting Toolbar:
  - Popover upon mouse selection with color picker (Yellow, Green, Blue, Coral).
  - Save highlight rects and page coordinates to `book_highlights` table.
- [x] Automatic Note Capture:
  - Highlighted text automatically creates an entry in `notes` table with chapter and page reference.
- [x] Notes Panel in Reader View:
  - Sidebar tab for Book Notes.
  - Search and filter notes by chapter/page.
  - One-click copy note content to clipboard and manual note editing.

---

## Phase 18: Book Calendar Scheduling & Unified Study Plans (Completed)
- [x] Integrate book chapters into deterministic study scheduler (`generateSchedule`):
  - Propagate `courseType`, `startPage`, `endPage`, `pageCount` through `SchedulableLesson`, `ScheduledSessionOutput`, and `ScheduleEntry`.
  - Deterministically split chapters across session parts with proportional page range boundaries.
- [x] Support daily reading availability budgets and deadline forecasting for books:
  - Extended `analyzeFeasibility` to calculate `totalPages` and `dailyPacePagesNeeded` (pages per study day) for book study plans.
  - Feasibility report and explanation strings explicitly report page metrics and completion dates.
- [x] Display book sessions with Book badges and page numbers on the calendar timetable:
  - Active Plan Status Bar displays amber "Book Plan" badge with `BookOpen` icon.
  - Timetable cards (Week View and Day View) display "BOOK" badge and page numbers (e.g., `p. 1–25`).
  - Clicking on a session card navigates directly into the player/reader via `openPlayer(courseId, lessonId)`.
  - Plan Generator Modal shows `(Book • X chapters)` in course dropdown and displays reading pace (pages/study day) and total pages in the feasibility preview.
- [x] Reallocate missed reading sessions with rescheduler strategies:
  - `rescheduleStudyPlan` preserves book metadata (`courseType`, `startPage`, `endPage`, `pageCount`) across all 3 strategies (`AUTO_REALLOCATE`, `EXTEND_DEADLINE`, `INCREASE_CAPACITY`).
  - Automatically recovers learning debt from past missed reading sessions while preserving completed history.
- [x] Automated Testing:
  - `tests/scheduling/bookScheduling.test.ts` (5 tests): feasibility analysis for books, deadline forecasting, chapter session splitting, missed reading session recovery, SQLite persistence and repository retrieval.
  - `tests/components/CalendarSchedule.test.tsx` (9 tests): verified Book Plan status bar badge, timetable Book badge, page numbers, card click navigation, and book dropdown options with reading pace preview.



