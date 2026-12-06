# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 7 Status & Remaining Limitations

1. **Course Indexing & Library Navigation**:
   - **Resolved**: Recursive folder indexing, duplicate/overlap detection, incremental rescan, course listing, and detailed section tree exploration with attachment viewing are fully implemented and verified.
2. **Local Media Playback & Progress Persistence**:
   - **Resolved**: Custom protocol streaming (`plh-media://`), HTTP 206 Partial Content range seeking, path traversal guarding, video playback controls, keyboard shortcuts, curriculum sidebar, and debounced 5-second progress persistence with 90% threshold completion are fully implemented and verified.
   - **Fullscreen behavior**: The player stage expands to the app viewport immediately when activated, falls back to this layout if Chromium's fullscreen request fails, tracks native fullscreen changes, and exits on Escape.
   - **Completion feedback**: Successful manual completion or natural playback completion immediately updates the active lesson button and curriculum check mark.
3. **Course & Overall Progress Dashboard**:
   - **Resolved**: Pure TypeScript progress engine (`progressCalculator.ts`) calculating duration-weighted progress, remaining duration, and section/course summaries. SQLite queries for active courses, total learning hours, completed lessons, overall progress, most recent lesson, and recent activity timeline. Live "Continue Learning" dashboard banner with one-click resume into the player.
4. **Study Availability & Calendar Timetable**:
   - **Resolved**: Weekly capacity budgeting model (`availability.ts`), SQLite persistence with auto-seeding (`availabilityRepository.ts`), typed IPC bridge, and interactive multi-view calendar (`CalendarView.tsx`) with Day, Week, and Month perspectives, daily minutes adjustment, rest day toggles, and live capacity recalculation.
5. **Deterministic Scheduling Engine & Ahead/Behind Tracking**:
   - **Resolved**: Pure TypeScript deterministic scheduling engine (`scheduler.ts`) with deadline feasibility analysis, shortfall calculations, sequential day allocation, rest day skipping, session splitting, ahead/behind status tracking (`ON_TRACK`, `AHEAD`, `BEHIND`), and learning debt calculation. SQLite plan and session persistence in `scheduleRepository.ts`, Plan Generator modal with live feasibility preview, active plan status bar, and concrete timetable rendering in `CalendarView.tsx`.
   - **Projection follow-up**: The active plan's projected finish date now recalculates from unfinished session minutes and the currently selected weekly availability. This updates immediately while editing the budget; persisted timetable sessions are not rewritten automatically.
   - **Session status follow-up**: Calendar entries now derive `COMPLETED` from lesson progress and `MISSED` for uncompleted planned sessions after their scheduled end time, using local time. Lesson completion is sticky across periodic playback saves; legacy completion timestamps recover rows whose boolean completion flag was cleared by an older save.
6. **Practice & Assignments Workflow**:
   - **Resolved (Phase 9)**: Workload calculation formula accounting for playback speed, note taking, revision, and practice exercises. Practice tasks and assignments CRUD with progress notes in SQLite. Dynamic `OVERDUE` calculation and interactive UI with workload calculator widget in `PracticeView.tsx`.
7. **Missed-Session Rescheduling & Learning Debt Recovery**:
   - **Resolved (Phase 10)**: Pure TypeScript rescheduling engine in `rescheduler.ts` preserving completed sessions, reallocating selected-plan work carrying forward only unfinished minutes, and retaining practice-task associations. If today had a missed session or today's study window has elapsed, reallocation begins on the next available study day so that missed sessions and future work are properly moved and adjusted to new dates without being placed back onto today where they would immediately be marked MISSED again. `AUTO_REALLOCATE` keeps the target date and reports whether it will be met; `EXTEND_DEADLINE` moves it only when needed; `INCREASE_CAPACITY` applies the selected extra minutes and previews both the projected finish and minimum extra pace needed. After applying, the calendar refreshes and navigates to the first pending session. In `CalendarView.tsx`, `MISSED` sessions are styled in alert rose, `PLANNED` in purple, and `COMPLETED` in emerald. In `scheduler.ts`, `calculateScheduleStatus` includes entries marked `MISSED` in `learningDebtMinutes`.
8. **Gamification (XP, Levels, Streaks & Achievements - Phase 11)**:
   - **Resolved**: Pure domain XP awards, quadratic level formula, rest-day aware streak calculation, and achievement catalog evaluation. SQLite persistence with idempotent deduplication on `source_event_id`, automatic progress hooks on lesson and assignment completion, rich `RewardsView.tsx` with level progress bar, badge grid, and recent XP activity log, and live Header streak and XP badges.
9. **Analytics Dashboards & Workload Forecasting (Phase 12)**:
   - **Resolved**: Daily study time series queries, consistency score calculation, average daily velocity calculation, dynamic course completion date forecasting, and learning debt aggregation in `AnalyticsRepository`. Rich Recharts visualizations in `AnalyticsView.tsx` (Daily Study Time BarChart with average line, Planned vs Actual Cumulative Hours AreaChart, Course Trajectory breakdown, and time range filtering).
10. **Database Backup, Safe Restore, Course Relocation & Settings (Phase 13)**:
   - **Resolved**: Point-in-time SQLite snapshot creation using `rawDb.backup()`, pre-flight database integrity verification via `PRAGMA integrity_check`, automatic creation of `learning_hub.db.pre_restore_bak` before restore, portable JSON export and schema-validated import. Course relocation engine in `CourseImportService` with section re-linking and progress preservation. Comprehensive Settings UI featuring theme switcher, playback/completion sliders, backup/restore panel, course relocation dialog, and storage diagnostics. Light/dark theme variables now drive the Tailwind slate palette, and saved preference is applied at startup.
11. **Performance Hardening, Critical Acceptance Tests & Packaging (Phase 14)**:
   - **Resolved**: All 18 critical acceptance cases verified passing. Context isolation, navigation guards, CSP headers, and Zod input validation enforced. Electron Builder configured for Windows NSIS and portable targets with `asarUnpack` for native `better-sqlite3` binaries.
12. **Course Reset & Course Removal**:
   - **Resolved**: Atomic course progress reset (`resetCourse`) resetting lesson watch progress, watch intervals, active sessions, practice tasks, assignments, and learning calendar plans. Course deletion (`deleteCourse`) safely removing hub metadata, learning plans, and schedule entries while leaving physical disk media untouched. Both actions feature full confirmation dialogs in `CourseDetailView.tsx` and quick actions in `CoursesView.tsx`.

---

## Technical Notes

- The custom protocol `plh-media://` serves files directly with Node read streams. Files outside the course's canonical root path are rejected with `403 Forbidden`.
- Seeking flushes the active viewing segment before jumping to the new position, ensuring accurate interval accounting.
- Video playback speeds from 0.5x to 2x alter `video.playbackRate`; progress tracking accurately measures elapsed wall-clock seconds.
- Availability rules default to: Mon 60m, Tue 90m, Wed 60m, Thu 90m, Fri 60m, Sat 180m, Sun 120m (total 11.0 hrs / week). Designation of rest days automatically excludes that day's minutes from weekly capacity.
- SQLite database operates in WAL journal mode with NORMAL synchronization and foreign keys enforced. Backups use SQLite's native online backup API.
- All 14 project phases are fully completed. No blocking issues or unresolved defects.
