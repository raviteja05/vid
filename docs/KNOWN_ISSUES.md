# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 6 Status & Remaining Limitations

1. **Course Indexing & Library Navigation**:
   - **Resolved**: Recursive folder indexing, duplicate/overlap detection, incremental rescan, course listing, and detailed section tree exploration with attachment viewing are fully implemented and verified.
2. **Local Media Playback & Progress Persistence**:
   - **Resolved**: Custom protocol streaming (`plh-media://`), HTTP 206 Partial Content range seeking, path traversal guarding, video playback controls, keyboard shortcuts, curriculum sidebar, and debounced 5-second progress persistence with 90% threshold completion are fully implemented and verified.
3. **Course & Overall Progress Dashboard**:
   - **Resolved**: Pure TypeScript progress engine (`progressCalculator.ts`) calculating duration-weighted progress, remaining duration, and section/course summaries. SQLite queries for active courses, total learning hours, completed lessons, overall progress, most recent lesson, and recent activity timeline. Live "Continue Learning" dashboard banner with one-click resume into the player.
4. **Study Availability & Calendar Timetable (Scheduled for Phase 7)**:
   - Study availability rules (weekday minutes/rest days) and calendar timetable grid are scheduled for Phase 7.
5. **Interactive Charts & Timetable (Scheduled for Phases 7, 8, 12)**:
   - Calendar and Analytics views provide layout frames and capacity previews; interactive Recharts and scheduling components will be integrated in their designated phases.

---

## Technical Notes

- The custom protocol `plh-media://` serves files directly with Node read streams. Files outside the course's canonical root path are rejected with `403 Forbidden`.
- Seeking flushes the active viewing segment before jumping to the new position, ensuring accurate interval accounting.
- Video playback speeds from 0.5x to 2x alter `video.playbackRate`; progress tracking accurately measures elapsed wall-clock seconds.
