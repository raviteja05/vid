# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 1 Current Limitations

1. **Course Indexing Engine (Scheduled for Phase 3)**:
   - Selecting a folder through `window.api.app.selectDirectory()` is functional, but recursive scanning and database storage will be implemented in Phase 3.
2. **Settings Persistence (Scheduled for Phase 2)**:
   - Application settings currently persist in main process memory and will be connected to the authoritative SQLite store in Phase 2.
3. **Local Media Playback (Scheduled for Phase 5)**:
   - The video player in `PlayerView` currently displays a UI stage placeholder. Custom protocol streaming (`plh-media://`) with HTTP 206 Partial Content range seeking will be implemented in Phase 5.
4. **Interactive Charts & Timetable (Scheduled for Phases 7, 8, 12)**:
   - Calendar and Analytics views provide layout frames and capacity previews; interactive Recharts and FullCalendar components will be integrated in their designated phases.

---

## Technical Debt & Warnings

- Ensure native SQLite module (`better-sqlite3`) matches Electron's ABI version using electron-rebuild in Phase 2.
- Node CJS deprecation warning in Vite Node API: Vite 5 emits a notice regarding deprecation of CJS Node API; this does not affect production builds or runtime execution.
