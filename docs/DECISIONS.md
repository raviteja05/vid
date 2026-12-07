# Personal Learning Hub - Architectural Decisions (ADR)

## ADR-001: Desktop Framework and Build Tooling
- **Status**: Accepted
- **Context**: The application requires cross-platform desktop capabilities (primary target Windows), hardware-accelerated video playback, safe local filesystem indexing, and high-performance offline persistence.
- **Decision**: Use **Electron 33**, **React 18**, **TypeScript**, and **electron-vite** with Tailwind CSS.
- **Consequences**: Provides rapid developer feedback via HMR, native Chromium media pipeline, mature packaging with Electron Builder, and type safety across main, preload, and renderer layers.

---

## ADR-002: Modular Monolith and Strict Layer Boundaries
- **Status**: Accepted
- **Context**: Multi-session agent development can degrade into tangled dependencies if components directly perform filesystem or database operations.
- **Decision**: Enforce a modular monolith:
  - `src/shared`: Contracts, types, and Zod schemas.
  - `src/domain`: Pure TypeScript business logic (progress calculations, deterministic scheduler).
  - `src/infrastructure`: SQLite repositories, migrations, and custom streaming handlers.
  - `src/main`: Electron process, window management, security guards, and IPC dispatch.
  - `src/preload`: Secure bridge exposing `window.api`.
  - `src/renderer`: React UI views and Zustand stores.
- **Consequences**: Renderer is strictly sandboxed. Business logic remains testable in Vitest without mocking Electron or DOM.

---

## ADR-003: Authoritative Persistence via SQLite (Drizzle ORM)
- **Status**: Accepted
- **Context**: The application must manage hundreds of courses, tens of thousands of files, detailed watch intervals, and complex scheduling relationships. Storing metadata in JSON files alongside user course folders is fragile and pollutes user directories.
- **Decision**: Store all metadata centrally in SQLite within Electron's `userData` directory, utilizing Write-Ahead Logging (WAL) and foreign keys, managed via Drizzle ORM.
- **Consequences**: Atomic transactions protect against corruption during power cuts or crashes; complex queries (learning debt, progress summaries) execute with millisecond latency via indexes. User directories remain 100% untouched.

---

## ADR-004: Custom Streaming Protocol (`plh-media://`) for Media Access
- **Status**: Accepted
- **Context**: Direct `file://` URLs in Electron create significant security risks (renderer path traversal, cross-origin restrictions, full filesystem exposure). Loading multi-gigabyte video files into memory as Blobs causes memory exhaustion.
- **Decision**: Register a custom privileged protocol `plh-media://` in the main process that parses incoming URLs, validates that the relative path exists within an authorized imported course root, and streams file chunks with standard HTTP 206 Partial Content range support.
- **Consequences**: Seamless seeking in standard `<video>` HTML elements with bounded memory usage and complete immunity to path traversal attacks outside imported course folders.

---

## ADR-005: Duration-Weighted Watch Progress & Watched Interval Tracking
- **Status**: Accepted
- **Context**: Simple lesson-count completion percentage distorts course progress (e.g. a 2-minute intro lesson counts the same as a 90-minute deep dive). Furthermore, jumping to the end of a video could mistakenly mark a lesson completed.
- **Decision**: Calculate course progress using duration weighting for playable video lessons. Track continuous intervals watched (`watch_intervals`) and only mark completion when cumulative unique watched duration reaches the configurable threshold (default 90%).
- **Consequences**: Accurate, honest learning metrics resistant to accidental seeking.

---

## ADR-006: Deterministic, Pure TypeScript Scheduling Engine
- **Status**: Accepted
- **Context**: Calendar scheduling and automatic rescheduling must adapt to missed sessions, changed target dates, and variable weekday study availability without non-deterministic side effects or UI coupling.
- **Decision**: Implement the scheduling engine in `src/domain/scheduling/` as a pure TypeScript function that takes immutable inputs (tasks, availability budget, commitments) and returns a validated schedule with feasibility metrics and shortfall explanations.
- **Consequences**: Highly testable in Vitest with fast unit tests and reproducible results across time zones.

---

## ADR-007: Idempotent XP and Reward System
- **Status**: Accepted
- **Context**: Restarts, resyncs, or recalculations must never award duplicate XP, inflate levels, or delete earned rewards on missed days.
- **Decision**: All reward events require a unique `source_event_id` enforced by a database UNIQUE constraint.
- **Consequences**: Guaranteed idempotency and integrity of user gamification achievements.

---

## ADR-008: Native SQLite Driver Rebuild & Cross-Platform Test Execution
- **Status**: Accepted
- **Context**: `better-sqlite3` is a native C++ module compiled against Node ABI versions. Electron 33 utilizes ABI 130, while system Node (v20) utilizes ABI 115. Running tests under system Node causes `ERR_DLOPEN_FAILED`.
- **Decision**: Rebuild `better-sqlite3` for Electron 33 using `@electron/rebuild`. For automated Vitest testing, execute test runners under `cross-env ELECTRON_RUN_AS_NODE=1 electron ./node_modules/vitest/vitest.mjs run`.
- **Consequences**: Seamless native module compilation and execution both in runtime Electron windows and headless Vitest test suites across Windows, macOS, and Linux without dual-compilation friction.

---

## ADR-009: Lightweight Fingerprinting and Non-Blocking MP4 Header Parsing
- **Status**: Accepted
- **Context**: Indexing large video course libraries (often tens or hundreds of gigabytes) cannot afford full-file cryptographic hashing (e.g., hashing a 5GB file takes several seconds and burns disk I/O). Furthermore, requiring external binaries like `ffprobe` creates installation and packaging friction.
- **Decision**:
  1. Compute lightweight file fingerprints by combining file size, modification timestamp, and a SHA-256 digest of only the first 16KB of the file.
  2. Parse MP4 duration via a pure TypeScript parser reading the `moov`/`mvhd` box header without decoding media streams or loading entire files into memory.
- **Consequences**: Extremely high indexing throughput (sub-millisecond fingerprinting per file), minimal RAM usage, zero external binary dependencies, and accurate progress matching across file renames and moves.

---

## ADR-010: Course Curriculum Tree Assembling & Resource Separation
- **Status**: Accepted
- **Context**: Courses consist of hierarchical directories (sections and subsections) that contain both playable video lessons and non-video attachments (slides, notes, source code). Displaying everything as flat lists impairs comprehension.
- **Decision**:
  1. Assemble course sections into recursive tree nodes (`CourseSectionDetail`) containing nested `subsections`, playable `lessons`, and section-scoped `files`.
  2. Group and separate resources into dedicated Curriculum (video lessons) and Resources (supplemental materials) tabs.
  3. Non-playable resources are opened via OS default handler (`app:open-external`) with explicit path validation.
- **Consequences**: Mirrors the intuitive Udemy learning experience while preserving 100% of the user's original directory organization.

---

## ADR-011: Custom Streaming Protocol (`plh-media://`) with HTTP 206 Partial Content
- **Status**: Accepted
- **Context**: Local video files must be streamed into the sandboxed renderer with instant seek capability. Chromium video elements require standard byte-range headers (`Range: bytes=start-end`) and HTTP 206 status codes to seek without downloading or buffering the entire video file.
- **Decision**: Implement a custom privileged protocol `plh-media://` handler using Node `createReadStream({ start, end })` and Web Streams (`Readable.toWeb(stream)`), returning proper `Content-Range`, `Accept-Ranges`, and `Content-Type` headers. Enforce canonical root prefix checking to block directory traversal attacks outside the course root.
- **Consequences**: Fast hardware-accelerated video seeking in Chromium, minimal memory footprint, and complete isolation from raw filesystem access in renderer code.

---

## ADR-012: Duration-Weighted Progress Metrics & Resumption Architecture
- **Status**: Accepted
- **Context**: Calculating course or library progress solely from raw completed lesson counts disproportionately penalizes or exaggerates progress when lesson lengths vary from 1 minute to 90 minutes. Users also require instant resumption of their most recently studied content without searching through courses.
- **Decision**:
  1. Implement duration-weighted progress computation in pure domain TypeScript (`src/domain/progress/progressCalculator.ts`):
     $$\text{Progress \%} = \frac{\sum \min(\text{watchedSeconds}_i, \text{durationSeconds}_i)}{\sum \text{durationSeconds}_i} \times 100$$
     Fall back to lesson counts if total duration is 0.
  2. Maintain `last_watched_at` and exact playback positions in `lesson_progress` to query the most recently engaged lesson, course metadata, and activity timeline.
  3. Expose aggregated stats via a dedicated typed IPC channel `stats:get-dashboard` to keep renderer logic pure presentation.
- **Consequences**: Realistic, honest progress tracking across variable lesson lengths, rapid one-click "Resume Learning", and zero computational burden on the renderer thread.

---

## ADR-013: Study Availability Budgeting & Multi-View Calendar Architecture
- **Status**: Accepted
- **Context**: Autonomous study planning requires strict respect for the learner's real-world time constraints without scheduling sessions on rest days or exceeding daily capacity. The application must support variable weekday study budgets, live capacity recalculation, and intuitive day/week/month timetable perspectives.
- **Decision**:
  1. Implement domain availability rules and capacity mathematics in pure TypeScript (`src/domain/scheduling/availability.ts`), with auto-seeding defaults (Mon 60m, Tue 90m, Wed 60m, Thu 90m, Fri 60m, Sat 180m, Sun 120m -> 11.0 hrs / week).
  2. Exclude designated rest days and 0-minute allocations from weekly capacity calculations.
  3. Store rules in SQLite `availability_rules` indexed uniquely by `day_of_week` (0 = Sun .. 6 = Sat) with upsert semantics and auto-seeding in `AvailabilityRepository`.
  4. Expose typed IPC channels `calendar:get-availability`, `calendar:set-availability`, and `calendar:get-schedule` through Zod validation schemas.
  5. Provide an interactive calendar view with Day, Week, and Month modes, live weekly capacity recalculation, rest day toggles, and clear empty states anticipating Phase 8 deterministic study scheduler integration.
- **Consequences**: Learner has full agency over their weekly study commitments, the renderer provides instant visual feedback, and the foundation is established for Phase 8 ahead/behind rescheduling.

---

## ADR-014: Deterministic Scheduling Engine and Ahead/Behind Tracking
- **Status**: Accepted
- **Context**: Learners need realistic study plans that budget course content into available daily time slots without capacity overload. Rigid fixed-daily quotas fail because real courses have uneven lesson lengths and students encounter unexpected delays or advance early. The application must deterministically compute whether deadlines are achievable, explain capacity shortfalls, allocate concrete sessions, and track learning debt.
- **Decision**:
  1. **Pure TypeScript Engine**: Implement pure algorithms in `src/domain/scheduling/scheduler.ts` with zero UI or Electron dependencies:
     - `analyzeFeasibility`: Simulates daily capacity iteratively starting from a start date against active weekly availability rules. Determines deadline feasibility, calculates shortfall minutes/hours if unachievable, and projects realistic completion dates.
     - `generateSchedule`: Deterministically maps uncompleted lessons across study days, respecting daily capacity limits. Lessons exceeding remaining capacity or `maxSessionMinutes` are split across sessions/days. Rest days and 0-minute days are skipped. Outputs concrete ISO timestamped `ScheduledSession` entries.
     - `calculateScheduleStatus`: Evaluates planned minutes to date vs completed minutes, categorizes progress as `ON_TRACK`, `AHEAD`, or `BEHIND`, and computes `learningDebtMinutes` and `learningDebtHours` for past unfinished sessions.
  2. **Persistence & Atomic Transactions**: Manage `learning_plans` and `schedule_entries` tables via `ScheduleRepository` using atomic SQLite transactions. Creating a new plan deactivates existing active plans for that course to ensure single-active-plan consistency. Deletion cascades cleanly.
  3. **Interactive UI Integration**: Provide a Plan Generator Modal with live feasibility preview, course selector, and target date picker. Render active plan indicators, ahead/behind badges, deadline warning badges, and concrete timetable session cards across Day, Week, and Month views.
- **Consequences**:
  - Learners receive honest, mathematical feasibility feedback before committing to a schedule.
  - Missed study sessions become explicit learning debt metrics rather than silent plan drift.
  - Zero external scheduling dependencies or LLM hallucinations; 100% deterministic and reproducible.

---

## ADR-015: Practice Tasks, Assignments, and Realistic Workload Formula
- **Status**: Accepted
- **Context**: Video lesson watch time constitutes only a fraction of true study workload. Students spend substantial time taking notes, reviewing previous concepts, and doing hands-on programming drills or assignments. Furthermore, assignment deadlines need dynamic overdue detection without manual cron jobs.
- **Decision**:
  1. Implement a pure domain workload formula in `src/domain/practice/workload.ts`:
     $$\text{Total Workload} = \frac{\text{videoMinutes}}{\text{playbackSpeed}} + \text{notesMinutes} + \text{revisionMinutes} + \text{practiceMinutes}$$
  2. Evaluate assignment status dynamically via `resolveAssignmentStatus`: if `dueDate < today` and status is not `COMPLETED`, evaluate to `OVERDUE`.
  3. Store tasks and assignments centrally in SQLite (`practice_tasks`, `assignments`, `assignment_progress`) with course metadata joins.
  4. Expose typed IPC channels under `IPC_CHANNELS.PRACTICE` and provide an interactive `PracticeView` featuring live workload calculation, course filtering, tabbed lists, and status management.
- **Consequences**: Realistic time budgeting preventing student burnout and honest progress metrics reflecting real effort beyond passive video watching.

---

## ADR-016: Missed-Session Automatic Rescheduling & Learning Debt Recovery
- **Status**: Accepted
- **Context**: When life interrupts a learner's study schedule, fallen-behind plans often collapse because manual re-planning is tedious and frustrating. Fixed calendars create compounding guilt. The engine must automatically calculate accumulated learning debt from past missed sessions and offer non-destructive recovery strategies.
- **Decision**:
  1. Implement pure domain rescheduling in `src/domain/scheduling/rescheduler.ts`:
     - Preserve completed sessions; reallocate selected-plan missed and pending work in chronological order, carrying only unfinished minutes and retaining task IDs.
     - Evaluate learning debt: total unfinished planned minutes prior to reference date.
     - Support 3 distinct recovery strategies:
       - `AUTO_REALLOCATE`: Replan missed and pending work across future study days at normal capacity (advancing past today if today has missed sessions or its study window has elapsed); preserve the target date and report whether it will be met.
       - `EXTEND_DEADLINE`: Replan at normal capacity and extend the target only when projected completion requires it.
       - `INCREASE_CAPACITY`: Apply the selected extra minutes per active study day; preserve the target date and report deadline feasibility and minimum extra pace.
  2. Implement atomic reschedule persistence in `ScheduleRepository.applyReschedulePlan()` replacing scheduled entries and updating `learning_plans.target_date` inside a SQLite transaction.
  3. UI integration via `RescheduleDialog`: interactive strategy selector with projected finish/deadline impact, selected-capacity preview, and atomic execution. After apply, Calendar refreshes and navigates to the first pending reallocated session. Dashboard and Calendar views display learning debt alerts when status is `BEHIND`.
- **Consequences**: Flexible, guilt-free learning debt recovery that preserves completed session integrity and makes both the persisted reallocation and its deadline impact visible to the learner.

---

## ADR-017: Gamification System, Quadratic Level Scaling & Rest-Day Aware Streaks
- **Status**: Accepted
- **Context**: Sustained self-paced learning requires positive reinforcement without patronizing gimmicks or fragile sync states. Learning streaks frequently break due to planned rest days, causing learner frustration and churn. Earned achievements and XP must be strictly idempotent to avoid duplicate awards when re-saving lesson progress or reloading data.
- **Decision**:
  1. Implement a pure domain reward engine in `src/domain/rewards/gamification.ts`:
     - Standard XP table: `LESSON_COMPLETE` (10 XP), `SECTION_COMPLETE` (50 XP), `ASSIGNMENT_COMPLETE` (30 XP), `DAILY_GOAL` (20 XP), `STREAK_7_DAYS` (100 XP), `COURSE_COMPLETE` (500 XP).
     - Quadratic level progression formula: $\text{Level} = \lfloor \sqrt{\text{totalXP} / 100} \rfloor + 1$.
     - Rest-day aware streak calculation: skips occurring exclusively on user-designated rest days maintain active streak continuity. Non-rest missed days reset streak to 1 while preserving all-time longest streak records.
     - Achievement catalog with pure idempotent evaluator `evaluateAchievements`.
  2. Database idempotency via SQLite `UNIQUE(source_event_id)` on `rewards` and `UNIQUE(achievement_id)` on `user_achievements`.
  3. Automatic event hooks in `lesson:save-progress` and `practice:update-assignment`.
  4. Rich UI in `RewardsView.tsx` and live streak/XP indicators in `Header.tsx`.
- **Consequences**: Deterministic, tamper-resistant progression system that respects designated rest days and never retroactively erases earned progress.

---

## ADR-019: Safe Database Backup, Restore Verification & Course Relocation Engine
- **Status**: Accepted
- **Context**: Learners invest months of study, detailed notes, bookmarks, and custom schedules into the app. Video courses on external drives or reorganized file trees may be moved by the user. Corrupt backups or interrupted restores must never corrupt the active database, and relocating courses must not erase progress.
- **Decision**:
  1. Use `better-sqlite3`'s native `.backup()` API to produce consistent point-in-time SQLite snapshots even while WAL mode is active.
  2. Implement pre-flight integrity verification before restoring: open candidate backup in a temporary read-only SQLite instance, run `PRAGMA integrity_check;`. If the check fails, abort immediately before touching the live database.
  3. Before replacing the database file on disk, checkpoint WAL and make a safety backup of the current live database to `learning_hub.db.pre_restore_bak`.
  4. Provide portable JSON metadata export and schema-validated JSON import with foreign key safety toggling.
  5. Implement `CourseImportService.relocateCourse()`: verifies new path exists on disk, ensures non-overlapping roots, re-links sections and lessons by relative path and fingerprint, and preserves all existing lesson IDs, watched seconds, intervals, and bookmarks.
- **Consequences**: Zero data-loss guarantee for study progress and notes, resilient recovery from corrupt backup files, and seamless drive/folder relocation.

---

## ADR-020: Production Performance Hardening, Security Baselines & Release Packaging
- **Status**: Accepted
- **Context**: The app must handle libraries of up to 500 courses and 50,000 files without UI freezes or memory leaks, while meeting enterprise desktop security standards (context isolation, secure IPC, path traversal resistance).
- **Decision**:
  1. Enforce Electron security baselines: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP headers, in-app navigation guards, and `isPathAuthorized` canonicalization against course roots.
  2. Validate all incoming IPC messages using Zod schemas with error sanitization.
  3. Ensure all high-volume queries utilize SQLite indexes (`root_path`, `course_id`, `lesson_id`, `source_event_id`, `plan_id`).
  4. Configure Electron Builder in `package.json` for Windows NSIS and portable targets with `asarUnpack` for native `better-sqlite3` binaries.
  5. Validate the complete 18 Critical Acceptance Cases covering nested folders, overlapping imports, crash recovery, watch interval seeking guards, and large library scaling.
- **Consequences**: Production-ready offline learning hub exhibiting sub-200ms query latency, zero security vulnerabilities, and verified packaging configurations.

---

## ADR-021: Atomic Course Progress Reset & Safe Course Removal
- **Status**: Accepted
- **Context**: Learners who complete a course or wish to restart their curriculum need a way to reset all progress and study schedule entries without losing the imported folder structure. Additionally, learners need a safe, non-destructive way to remove an imported course from the hub when they no longer wish to track it, without deleting actual video files from their disk.
- **Decision**:
  1. Implement `CourseRepository.resetCourse(courseId)` atomically within a SQLite transaction:
     - Clear `lessonProgress`, `watchIntervals`, and `learningSessions` for the course.
     - Reset `practiceTasks` to `PENDING` and `assignments` to `NOT_STARTED` (clearing `assignmentProgress`).
     - Remove associated `scheduleEntries` and `learningPlans` for the course to allow fresh calendar plan generation.
     - Retain course structure, sections, and files intact.
  2. Implement `CourseRepository.deleteCourse(courseId)` atomically within a SQLite transaction:
     - Remove associated `scheduleEntries` and `learningPlans`.
     - Delete the course row, which cascades across sections, files, lessons, progress, tasks, assignments, notes, and bookmarks.
     - Original video files on disk remain untouched.
  3. Wire up Zod schemas (`ResetCourseSchema`, `DeleteCourseSchema`), typed IPC channels (`course:reset`, `course:delete`), and interactive UI confirmation modals in `CourseDetailView.tsx` and `CoursesView.tsx`.
- **Consequences**: Safe, non-destructive course lifecycle operations with atomic database integrity and clear confirmation dialogs protecting against accidental loss of progress.

---

## ADR-017: Unified Book and Video Domain Modeling with Pure TypeScript PDF Chapter Extraction

- **Status**: Accepted
- **Context**: The user requested the ability to import PDF books, parse chapters, track reading completion similar to videos, view books in a reader-friendly view, schedule books on the study calendar, and highlight text with automatic note capturing.
- **Decision**:
  1. **Unified Domain Representation**: Model PDF books as first-class courses with `course_type = 'BOOK'` in the SQLite `courses` table. Each chapter is modeled as a `lesson` with `start_page`, `end_page`, `page_count`, and an estimated reading duration (120 seconds / 2 minutes per page).
  2. **Zero-Breaking-Change Scheduling**: Because chapters are modeled as lessons with durations, they plug directly into the deterministic study scheduling engine (`generateSchedule`), availability budgets, pace projections, progress tracking, and gamification rewards without requiring a rewrite of existing domain logic.
  3. **Pure TypeScript Outline Parser (`src/main/pdf/pdfParser.ts`)**: Implement an offline, zero-native-dependency PDF parser in Node that parses indirect PDF objects, resolves page trees, walks document Outlines/bookmarks, decodes UTF-16BE hex and literal strings, and maps chapters to start/end pages. Provide deterministic fallback chunking (20 pages/section) when outlines are absent.
  4. **Media Protocol Extension**: Add `.pdf: 'application/pdf'` to `plh-media://` and update path authorization to permit streaming direct single-file book imports while maintaining traversal guards.
  5. **Four-Phase Delivery**:
     - Phase 15: PDF Book Import, Schema Extension & Chapter Parsing (Completed)
     - Phase 16: PDF Reader Friendly View & Page-based Reading Progress (Completed)
     - Phase 17: Text Highlighting & Automatic Book Notes Capture (Next Session)
     - Phase 18: Book Calendar Scheduling & Unified Study Plans (Future Session)
- **Consequences**: Fast, reliable book imports without native compilation requirements; immediate compatibility with the library view, progress tracker, and calendar scheduler.

---

## ADR-018: In-App PDF Reader Architecture, Zoom & Theme Handling, and Reading Progress Mapping

- **Status**: Accepted
- **Context**: Users need a reader-friendly PDF view with zoom, dark/light/sepia themes, chapter table of contents navigation, and progress tracking similar to video lessons.
- **Decision**:
  1. **In-App Canvas Rendering via PDF.js**:
     - Use `pdfjs-dist` to render PDF pages onto an HTML5 `<canvas>` element inside a responsive viewport container.
     - Implement responsive `fit-width` and `fit-page` zoom modes, with manual zoom adjustments from 50% to 250%.
     - Cancel prior active render tasks when fast page turning occurs to eliminate `RenderingCancelledException` hazards.
  2. **Page Navigation & Shortcuts**:
     - Provide header controls for direct page number editing (`[ X ] / totalPages`) and Prev/Next buttons.
     - Provide global keyboard navigation shortcuts (ArrowLeft/Right, PageUp/Down, Home/End, +/-) active only when user focus is outside inputs.
  3. **Theme Modes**:
     - Support 3 distinct reading themes: `dark` (slate-950 container, deep canvas shadow), `light` (crisp paper white canvas, soft shadow), and `sepia` (`#fdf6e2` warm canvas with soft contrast filter for low eye strain).
  4. **Progress & Chapter Synchronization**:
     - Store current read page in `lesson_progress.last_position_seconds` (mapping 1 page = 1 position unit, 120s watched duration).
     - Automatically synchronize the active chapter in the sidebar as the user turns pages (`currentPage >= chapter.startPage && currentPage <= chapter.endPage`).
     - Support auto-completion when chapter end page is reached or manual completion via "Mark Read" button, triggering idempotent XP rewards.
  5. **Routing Integration**:
     - `PlayerView.tsx` conditionally routes between video playback and `PdfReaderView` based on `courseDetails.course.courseType === 'BOOK'`, keeping the navigation store unified.
- **Consequences**: Consistent, performant, distraction-free reading experience without external application dependencies.

---

## ADR-019: PDF Text Highlighting, Normalized Coordinate Overlays, and Automatic Book Notes Capture

- **Status**: Accepted
- **Context**: In Phase 17, learners reading books and PDF documents need the ability to select text natively, highlight passages in multiple colors, and automatically capture notes with page numbers and chapter metadata for review and study.
- **Decision**:
  1. **Selectable PDF Text Layer**:
     - Overlay a transparent, pointer-active `.pdf-text-layer` precisely on top of the rendered PDF canvas matching canvas dimensions.
     - Extract page text content via `page.getTextContent()` and render using `pdfjsLib.renderTextLayer` with resilient DOM fallback for test and non-bundled environments.
  2. **Normalized Floating Highlight Toolbar & Coordinate Mapping**:
     - On text layer `mouseup`, inspect `window.getSelection()`. Normalize all bounding client rects relative to the text layer element dimensions as fractional coordinates (`0.0` to `1.0`).
     - Storing normalized coordinates in `rects_json` allows highlights to scale across all zoom levels (`fit-width`, `fit-page`, 50% - 250%) without distortion or drift.
     - Present a floating highlight toolbar above the selection with 4 distinct color options: Yellow (`#facc15`), Green (`#4ade80`), Blue (`#38bdf8`), and Coral (`#fb7185`).
  3. **Automatic Dual-Persistence & Note Synchronization**:
     - When a highlight is created, persist the highlight record in `book_highlights` table.
     - Concurrently and automatically create a record in `notes` table with the selected text, page number (stored in `timestamp_seconds`), and chapter reference (`lesson_id`).
  4. **Sidebar Notes Panel**:
     - Provide sidebar tab switching between Table of Contents (`Chapters`) and `Notes & Highlights`.
     - Support full-text search across notes and chapter-level dropdown filtering.
     - Each note card displays a page jump badge (`p. X`), chapter title, inline editing textarea, clipboard copy with visual feedback, and delete actions.
     - Provide a manual "Add Note" modal for capturing custom summaries and thoughts for any page.
- **Consequences**:
  - Native text selection and multi-color highlighting feel fast and responsive.
  - Zero breaking changes to existing video lesson note schemas; highlights and notes remain cleanly organized and accessible across study sessions.

---

## ADR-020: Book Calendar Scheduling, Reading Availability Budgets, and Unified Study Plans

- **Status**: Accepted
- **Context**: In Phase 18, learners need seamless calendar scheduling and deadline management for PDF books alongside video courses, with support for daily reading availability budgets, page-based pace calculation, Book badges and page ranges on timetable sessions, and automatic rescheduling of missed reading sessions.
- **Decision**:
  1. **Unified Scheduling Integration**:
     - Extended `SchedulableLesson`, `ScheduledSessionOutput`, and `ScheduleEntry` to carry `courseType`, `startPage`, `endPage`, and `pageCount`.
     - In `generateSchedule`, when book chapters exceed daily available session capacity, proportionally split chapters across consecutive sessions and compute sequential page intervals (e.g., Chapter 2 (30 pages) split into Part 1 (p. 21–30) and Part 2 (p. 31–50)).
  2. **Page-Aware Feasibility & Deadline Forecasting**:
     - Extended `analyzeFeasibility` to calculate `totalPages` and `dailyPacePagesNeeded` (`totalPages / studyDaysCount`) for book study plans.
     - Feasibility reports and explanation text explicitly display total page counts and daily reading pace (e.g. `~20 pages/study day`).
  3. **Repository Query Join & Zero-Migration Persistence**:
     - Updated `AvailabilityRepository.getScheduleEntries` to join `courses.courseType` and `lessons.startPage, endPage, pageCount` onto schedule entries without altering the core `schedule_entries` SQLite schema.
     - Updated `ScheduleRepository.getActivePlan` and `saveSchedulePlan` to propagate `courseType` onto learning plans and schedule sessions.
  4. **Calendar Timetable Visualization**:
     - `CalendarView.tsx`: Displays an amber "Book Plan" badge with `BookOpen` icon in the active plan status bar when `activePlan.courseType === 'BOOK'`.
     - Displays distinct amber "BOOK" badge and formatted page ranges (e.g., `p. 1–25`) on both Week View and Day View timetable session cards.
     - Clicking on any scheduled session card directly opens the lesson/chapter in the reader/player using `openPlayer(courseId, lessonId)`.
     - Plan Generator Modal: Shows `(Book • X chapters)` in course select dropdown, and previews daily reading pace (pages/study day) and total book pages.
  5. **Missed Reading Session Rescheduling**:
     - Updated `rescheduleStudyPlan` in `src/domain/scheduling/rescheduler.ts` to preserve `courseType`, `startPage`, `endPage`, and `pageCount` across `AUTO_REALLOCATE`, `EXTEND_DEADLINE`, and `INCREASE_CAPACITY` strategies.
     - Completed reading sessions are preserved while past missed reading sessions are automatically reallocated starting from current capacity windows.
- **Consequences**:
  - Full unified study planning across both video and book formats.
  - Complete backwards compatibility with existing video course schedules and 100% offline pure TypeScript execution.







