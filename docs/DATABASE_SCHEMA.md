# Personal Learning Hub - Database Schema Specification

Authoritative metadata is stored in SQLite within Electron's `app.getPath('userData')/learning_hub.db`. SQLite runs in Write-Ahead Logging (WAL) mode with `PRAGMA foreign_keys = ON;`.

---

## 1. Schema Tables and Fields

### `courses`
Stores imported course roots.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `title`: TEXT NOT NULL
- `root_path`: TEXT NOT NULL UNIQUE (Canonical filesystem path)
- `description`: TEXT
- `total_duration_seconds`: INTEGER NOT NULL DEFAULT 0
- `total_lessons`: INTEGER NOT NULL DEFAULT 0
- `status`: TEXT NOT NULL DEFAULT 'READY' -- 'READY', 'INDEXING', 'ERROR', 'MISSING'
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
- `updated_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
- `last_scanned_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `course_sections`
Hierarchical nested folders.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `parent_section_id`: TEXT REFERENCES course_sections(id) ON DELETE CASCADE
- `name`: TEXT NOT NULL
- `relative_path`: TEXT NOT NULL
- `sort_order`: INTEGER NOT NULL DEFAULT 0

### `course_files`
Every discovered file within a course root.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `section_id`: TEXT REFERENCES course_sections(id) ON DELETE SET NULL
- `relative_path`: TEXT NOT NULL
- `file_name`: TEXT NOT NULL
- `file_type`: TEXT NOT NULL -- 'VIDEO', 'DOCUMENT', 'CODE', 'OTHER'
- `file_size`: INTEGER NOT NULL
- `modified_at`: TEXT NOT NULL
- `fingerprint`: TEXT -- Lightweight file hash (size + first 16KB + mtime)
- `availability_status`: TEXT NOT NULL DEFAULT 'AVAILABLE' -- 'AVAILABLE', 'MISSING'

### `lessons`
Playable video lessons.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `section_id`: TEXT REFERENCES course_sections(id) ON DELETE SET NULL
- `file_id`: TEXT NOT NULL REFERENCES course_files(id) ON DELETE CASCADE
- `title`: TEXT NOT NULL
- `duration_seconds`: REAL NOT NULL DEFAULT 0
- `sort_order`: INTEGER NOT NULL DEFAULT 0
- `is_playable`: INTEGER NOT NULL DEFAULT 1 -- 1 for true, 0 for false

### `lesson_progress`
Persistent watch progress and status per lesson.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `lesson_id`: TEXT NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE
- `last_position_seconds`: REAL NOT NULL DEFAULT 0
- `watched_seconds`: REAL NOT NULL DEFAULT 0
- `completion_percentage`: REAL NOT NULL DEFAULT 0
- `completed`: INTEGER NOT NULL DEFAULT 0 -- 1 for true, 0 for false
- `completed_at`: TEXT
- `last_watched_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `watch_intervals`
Intervals of video actually watched (prevents jumping to end).
- `id`: TEXT PRIMARY KEY (UUID v4)
- `lesson_id`: TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE
- `start_seconds`: REAL NOT NULL
- `end_seconds`: REAL NOT NULL

### `learning_sessions`
Discrete study session logs for analytics and daily streaks.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `lesson_id`: TEXT REFERENCES lessons(id) ON DELETE SET NULL
- `started_at`: TEXT NOT NULL
- `ended_at`: TEXT
- `active_seconds`: REAL NOT NULL DEFAULT 0

### `learning_plans`
Study target plans and calendars.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `title`: TEXT NOT NULL
- `target_date`: TEXT
- `status`: TEXT NOT NULL DEFAULT 'ACTIVE' -- 'ACTIVE', 'COMPLETED', 'PAUSED'
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `availability_rules`
Available study capacity per day of week.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `day_of_week`: INTEGER NOT NULL -- 0 = Sun, 1 = Mon, ..., 6 = Sat
- `available_minutes`: INTEGER NOT NULL DEFAULT 60
- `is_rest_day`: INTEGER NOT NULL DEFAULT 0

### `schedule_entries`
Scheduled calendar slots.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `plan_id`: TEXT NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `lesson_id`: TEXT REFERENCES lessons(id) ON DELETE SET NULL
- `task_id`: TEXT -- References practice_tasks or assignments
- `entry_type`: TEXT NOT NULL -- 'LESSON', 'PRACTICE', 'ASSIGNMENT', 'REVISION'
- `scheduled_start`: TEXT NOT NULL
- `scheduled_end`: TEXT NOT NULL
- `estimated_minutes`: INTEGER NOT NULL
- `actual_minutes`: INTEGER NOT NULL DEFAULT 0
- `status`: TEXT NOT NULL DEFAULT 'PLANNED' -- 'PLANNED', 'COMPLETED', 'MISSED', 'PARTIAL'

### `practice_tasks`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `section_id`: TEXT REFERENCES course_sections(id) ON DELETE SET NULL
- `title`: TEXT NOT NULL
- `description`: TEXT
- `estimated_minutes`: INTEGER NOT NULL DEFAULT 30
- `status`: TEXT NOT NULL DEFAULT 'PENDING' -- 'PENDING', 'IN_PROGRESS', 'COMPLETED'
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `assignments`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `title`: TEXT NOT NULL
- `description`: TEXT
- `due_date`: TEXT
- `estimated_minutes`: INTEGER NOT NULL DEFAULT 60
- `status`: TEXT NOT NULL DEFAULT 'NOT_STARTED' -- 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE'
- `completed_at`: TEXT
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `assignment_progress`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `assignment_id`: TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE
- `spent_minutes`: INTEGER NOT NULL DEFAULT 0
- `notes`: TEXT
- `updated_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `rewards`
Idempotent XP rewards.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `reward_type`: TEXT NOT NULL -- 'LESSON_COMPLETE', 'SECTION_COMPLETE', 'DAILY_GOAL', 'STREAK_7'
- `points`: INTEGER NOT NULL
- `source_event_id`: TEXT NOT NULL UNIQUE -- Enforces single reward per event
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `achievements`
- `id`: TEXT PRIMARY KEY -- e.g. 'first-course', 'first-lesson', 'streak-7'
- `title`: TEXT NOT NULL
- `description`: TEXT NOT NULL
- `points`: INTEGER NOT NULL
- `badge_icon`: TEXT

### `user_achievements`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `achievement_id`: TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE
- `unlocked_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
- UNIQUE(achievement_id)

### `learning_streaks`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `current_streak_days`: INTEGER NOT NULL DEFAULT 0
- `longest_streak_days`: INTEGER NOT NULL DEFAULT 0
- `last_activity_date`: TEXT NOT NULL

### `bookmarks`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `lesson_id`: TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE
- `timestamp_seconds`: REAL NOT NULL
- `label`: TEXT NOT NULL
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `notes`
- `id`: TEXT PRIMARY KEY (UUID v4)
- `lesson_id`: TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE
- `timestamp_seconds`: REAL
- `content`: TEXT NOT NULL
- `created_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
- `updated_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

### `application_settings`
Single row of global key-value configuration.
- `key`: TEXT PRIMARY KEY
- `value`: TEXT NOT NULL

### `import_jobs`
Job execution logs for incremental rescans and batch imports.
- `id`: TEXT PRIMARY KEY (UUID v4)
- `course_id`: TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE
- `status`: TEXT NOT NULL -- 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'
- `files_indexed`: INTEGER NOT NULL DEFAULT 0
- `files_updated`: INTEGER NOT NULL DEFAULT 0
- `files_removed`: INTEGER NOT NULL DEFAULT 0
- `error_message`: TEXT
- `started_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
- `completed_at`: TEXT

### `schema_migrations`
- `version`: INTEGER PRIMARY KEY
- `applied_at`: TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)

---

## 2. Indexes

- `idx_courses_root_path`: `courses(root_path)`
- `idx_course_sections_course`: `course_sections(course_id, parent_section_id)`
- `idx_course_files_course`: `course_files(course_id, relative_path)`
- `idx_lessons_course_order`: `lessons(course_id, sort_order)`
- `idx_lesson_progress_lesson`: `lesson_progress(lesson_id)`
- `idx_watch_intervals_lesson`: `watch_intervals(lesson_id)`
- `idx_learning_sessions_date`: `learning_sessions(started_at)`
- `idx_schedule_entries_time`: `schedule_entries(plan_id, scheduled_start)`
- `idx_rewards_source_event`: `rewards(source_event_id)`
