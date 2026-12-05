# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 5 Status & Remaining Limitations

1. **Course Indexing & Library Navigation**:
   - **Resolved**: Recursive folder indexing, duplicate/overlap detection, incremental rescan, course listing, and detailed section tree exploration with attachment viewing are fully implemented and verified.
2. **Local Media Playback & Progress Persistence**:
   - **Resolved**: Custom protocol streaming (`plh-media://`), HTTP 206 Partial Content range seeking, path traversal guarding, video playback controls, keyboard shortcuts, curriculum sidebar, and debounced 5-second progress persistence with 90% threshold completion are fully implemented and verified.
3. **Course & Overall Progress Dashboard (Scheduled for Phase 6)**:
   - While progress is stored in SQLite and displayed per course, library-wide duration-weighted aggregation and the "Continue Learning" dashboard card are scheduled for Phase 6.
4. **Interactive Charts & Timetable (Scheduled for Phases 7, 8, 12)**:
   - Calendar and Analytics views provide layout frames and capacity previews; interactive Recharts and FullCalendar components will be integrated in their designated phases.

---

## Technical Notes

- The custom protocol `plh-media://` serves files directly with Node read streams. Files outside the course's canonical root path are rejected with `403 Forbidden`.
- Seeking flushes the active viewing segment before jumping to the new position, ensuring accurate interval accounting.
- Video playback speeds from 0.5x to 2x alter `video.playbackRate`; progress tracking accurately measures elapsed wall-clock seconds.
