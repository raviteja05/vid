# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 7 Status & Remaining Limitations

1. **Course Indexing & Library Navigation**:
   - **Resolved**: Recursive folder indexing, duplicate/overlap detection, incremental rescan, course listing, and detailed section tree exploration with attachment viewing are fully implemented and verified.
2. **Local Media Playback & Progress Persistence**:
   - **Resolved**: Custom protocol streaming (`plh-media://`), HTTP 206 Partial Content range seeking, path traversal guarding, video playback controls, keyboard shortcuts, curriculum sidebar, and debounced 5-second progress persistence with 90% threshold completion are fully implemented and verified.
3. **Course & Overall Progress Dashboard**:
   - **Resolved**: Pure TypeScript progress engine (`progressCalculator.ts`) calculating duration-weighted progress, remaining duration, and section/course summaries. SQLite queries for active courses, total learning hours, completed lessons, overall progress, most recent lesson, and recent activity timeline. Live "Continue Learning" dashboard banner with one-click resume into the player.
4. **Study Availability & Calendar Timetable**:
   - **Resolved**: Weekly capacity budgeting model (`availability.ts`), SQLite persistence with auto-seeding (`availabilityRepository.ts`), typed IPC bridge, and interactive multi-view calendar (`CalendarView.tsx`) with Day, Week, and Month perspectives, daily minutes adjustment, rest day toggles, and live capacity recalculation.
5. **Deterministic Scheduling Engine & Ahead/Behind Tracking**:
   - **Resolved**: Pure TypeScript deterministic scheduling engine (`scheduler.ts`) with deadline feasibility analysis, shortfall calculations, sequential day allocation, rest day skipping, session splitting, ahead/behind status tracking (`ON_TRACK`, `AHEAD`, `BEHIND`), and learning debt calculation. SQLite plan and session persistence in `scheduleRepository.ts`, Plan Generator modal with live feasibility preview, active plan status bar, and concrete timetable rendering in `CalendarView.tsx`.
6. **Practice & Assignments Workflow (Scheduled for Phase 9)**:
   - Practice task creation, assignment tracking, submission simulation, and milestone deadlines integrated into calendar scheduling are scheduled for Phase 9.
7. **Analytics Dashboards & Workload Forecasting (Scheduled for Phase 12)**:
   - Full Recharts visualizations for workload projections, completion curves, and study time heatmaps are scheduled for Phase 12.

---

## Technical Notes

- The custom protocol `plh-media://` serves files directly with Node read streams. Files outside the course's canonical root path are rejected with `403 Forbidden`.
- Seeking flushes the active viewing segment before jumping to the new position, ensuring accurate interval accounting.
- Video playback speeds from 0.5x to 2x alter `video.playbackRate`; progress tracking accurately measures elapsed wall-clock seconds.
- Availability rules default to: Mon 60m, Tue 90m, Wed 60m, Thu 90m, Fri 60m, Sat 180m, Sun 120m (total 11.0 hrs / week). Designation of rest days automatically excludes that day's minutes from weekly capacity.
