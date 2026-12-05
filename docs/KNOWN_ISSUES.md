# Personal Learning Hub - Known Issues & Phase Limitations

## Phase 2 Status & Remaining Limitations

1. **Course Indexing Engine (Scheduled for Phase 3)**:
   - Selecting a folder through `window.api.app.selectDirectory()` is functional, but recursive scanning, fingerprinting, and database insertion will be implemented in Phase 3.
2. **Settings Persistence**:
   - **Resolved**: Application settings are now authoritatively persisted in SQLite (`application_settings` table) with defaults fallback.
3. **Course & Lesson Progress Persistence**:
   - **Resolved**: Repositories and IPC handlers for course listing, details, deletion, and lesson progress saving/fetching are now backed by SQLite.
4. **Local Media Playback (Scheduled for Phase 5)**:
   - The video player in `PlayerView` currently displays a UI stage placeholder. Custom protocol streaming (`plh-media://`) with HTTP 206 Partial Content range seeking will be implemented in Phase 5.
5. **Interactive Charts & Timetable (Scheduled for Phases 7, 8, 12)**:
   - Calendar and Analytics views provide layout frames and capacity previews; interactive Recharts and FullCalendar components will be integrated in their designated phases.

---

## Technical Notes

- `better-sqlite3` is rebuilt against Electron 33 (`NODE_MODULE_VERSION 130`). Any update to Electron version requires running `npx electron-rebuild -f -w better-sqlite3`.
- Tests run using `cross-env ELECTRON_RUN_AS_NODE=1 electron ./node_modules/vitest/vitest.mjs run` to match Electron's native ABI.
