# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 4 Status & Remaining Limitations

1. **Course Indexing & Library Navigation**:
   - **Resolved**: Recursive folder indexing, duplicate/overlap detection, incremental rescan, course listing, and detailed section tree exploration with attachment viewing are fully implemented and verified.
2. **Settings & Course Persistence**:
   - **Resolved**: Authoritatively persisted in SQLite with WAL mode and foreign key cascades.
3. **Local Media Playback (Scheduled for Phase 5)**:
   - The video player in `PlayerView` currently displays a UI stage placeholder. Custom protocol streaming (`plh-media://`) with HTTP 206 Partial Content range seeking will be implemented in Phase 5.
4. **Interactive Charts & Timetable (Scheduled for Phases 7, 8, 12)**:
   - Calendar and Analytics views provide layout frames and capacity previews; interactive Recharts and FullCalendar components will be integrated in their designated phases.

---

## Technical Notes

- Section nesting supports arbitrary depth recursively; subsections are linked by `parent_section_id` in SQLite and rendered with visual indentation.
- Opening non-video resources (.pdf, .docx, code) uses `shell.openPath` via `app:open-external`, preventing in-renderer execution of scripts while providing desktop integration.
