# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 3 Status & Remaining Limitations

1. **Course Indexing Engine**:
   - **Resolved**: Recursive scanning, file categorization (`VIDEO`, `DOCUMENT`, `CODE`, `OTHER`), lightweight 16KB fingerprinting, duplicate/overlapping root detection, and incremental rescan with progress preservation are fully implemented and tested.
2. **Settings & Course Persistence**:
   - **Resolved**: Authoritatively persisted in SQLite with WAL mode and foreign key cascades.
3. **Course Library Navigation (Scheduled for Phase 4)**:
   - While `CoursesView` lists courses with basic actions (rescan, delete, start learning), detailed curriculum section tree exploration and attachment viewing will be implemented in Phase 4.
4. **Local Media Playback (Scheduled for Phase 5)**:
   - The video player in `PlayerView` currently displays a UI stage placeholder. Custom protocol streaming (`plh-media://`) with HTTP 206 Partial Content range seeking will be implemented in Phase 5.
5. **Interactive Charts & Timetable (Scheduled for Phases 7, 8, 12)**:
   - Calendar and Analytics views provide layout frames and capacity previews; interactive Recharts and FullCalendar components will be integrated in their designated phases.

---

## Technical Notes

- Fingerprints use the first 16KB of each file + size + mtime. If a file is touched without byte modification, mtime will update and trigger a metadata refresh without losing lesson watch progress.
- Overlapping course import paths (such as selecting a subfolder of an already imported course or an ancestor) are rejected with descriptive messages to prevent data inconsistency.
