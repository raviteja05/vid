# Personal Learning Hub - System Requirements

## 1. Functional Requirements

### 1.1 Course Management & Directory Mapping
- **FR-1.1**: The application must import any selected root folder as exactly one course. All files recursively contained within that directory belong to that course.
- **FR-1.2**: Nested folders must map automatically to course sections and subsections, maintaining sorting order and relative paths.
- **FR-1.3**: The application must support unlimited multi-course imports (bounded only by local machine disk and memory capacity).
- **FR-1.4**: Duplicate folder imports and overlapping root imports (e.g. importing `D:/Courses` and `D:/Courses/Java`) must be detected and rejected with informative error messages.
- **FR-1.5**: Course files must remain in their original filesystem locations. The application must not duplicate video or asset files into application data directories.
- **FR-1.6**: Courses can be relocated to a new root directory without losing historical progress, by matching relative paths and fingerprints.

### 1.2 File Categorization & Native vs External Handling
- **FR-2.1**: Indexed files must be classified into categories:
  - **VIDEO**: `.mp4`, `.webm`, `.m4v`, `.mov`, `.mkv`, `.avi`
  - **DOCUMENT**: `.pdf`, `.txt`, `.md`, `.docx`, `.pptx`
  - **CODE**: `.java`, `.py`, `.js`, `.ts`, `.json`, `.xml`, `.yaml`, `.yml`, `.sql`
  - **OTHER**: `.zip`, `.rar`, `.7z`, unknown binary extensions
- **FR-2.2**: Only formats natively supported by Chromium playback engines should be played in-app; unsupported video codecs or files must offer safe fallback to the OS default application.
- **FR-2.3**: Scripts and executables must never be executed automatically. Compressed archives must never be automatically unzipped.

### 1.3 Video Playback & Resumption
- **FR-3.1**: Video playback controls: play/pause, seek forward/backward, volume, mute, fullscreen, playback speeds (0.5x, 0.75x, 1x, 1.25x, 1.5x, 1.75x, 2x), previous/next lesson switching.
- **FR-3.2**: Playback position must be auto-saved approximately every 5 seconds during active playback, and flushed on pause, seek, lesson change, and app close.
- **FR-3.3**: The system must track active viewing time and watched intervals to prevent gaming the completion system (seeking directly to the end must not grant completion).
- **FR-3.4**: Configurable completion threshold (default 90% of duration watched).
- **FR-3.5**: On app launch, the application must offer "Continue Learning" for the last active course and lesson, restoring exact position.

### 1.4 Progress Tracking & Metrics
- **FR-4.1**: Multi-level progress calculation: lesson progress, section progress, course progress, and overall library progress.
- **FR-4.2**: Support duration-weighted progress calculation for playable video lessons as default.
- **FR-4.3**: Clearly distinguish between watched coverage percentage, active learning duration, playback position, and total course length.

### 1.5 Learning Calendar & Scheduling Engine
- **FR-5.1**: Configurable study time availability budget per weekday (e.g. Mon: 60m, Sat: 180m).
- **FR-5.2**: Calendar views: Daily, Weekly, Monthly timetable.
- **FR-5.3**: Deterministic study scheduler that takes course lessons, practice tasks, assignments, target completion dates, and availability constraints as inputs and outputs scheduled sessions without capacity overload.
- **FR-5.4**: Ahead/Behind schedule tracking and automatic rescheduling when sessions are missed or partial.

### 1.6 Practice, Assignments & Gamification
- **FR-6.1**: Support practice tasks, homework assignments, and revision checkpoints tied to courses or sections.
- **FR-6.2**: Configurable XP awards (10 XP per lesson, 50 XP per section, 500 XP per course, etc.) with strictly idempotent event deduplication.
- **FR-6.3**: Daily learning streaks with rest-day allowance; missing a day must never retroactively delete earned XP or badges.

### 1.7 Backup, Restore & Data Portability
- **FR-7.1**: Point-in-time SQLite database backup and safe restoration with integrity verification before overwriting.
- **FR-7.2**: JSON export/import of learning metadata, notes, and study plans.

---

## 2. Non-Functional Requirements

- **NFR-1 (Offline Only)**: Must operate 100% offline without reliance on external cloud APIs or authentication services.
- **NFR-2 (Security)**: Context isolation, sandboxed renderer, strictly validated IPC channels, no raw filesystem or shell execution permitted from renderer.
- **NFR-3 (Performance Target)**: Designed to support libraries of up to 500 courses and 50,000 files without UI locking or excessive memory consumption.
- **NFR-4 (Data Integrity)**: SQLite metadata storage with foreign key constraints, WAL mode, atomic transactions, and versioned migrations.
