import type Database from 'better-sqlite3'
import { logger } from '../services/logger'

export interface Migration {
  version: number
  name: string
  up: (db: Database.Database) => void
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '001_initial_schema',
    up: (db) => {
      db.exec(`
        -- 1. courses
        CREATE TABLE IF NOT EXISTS courses (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          root_path TEXT NOT NULL UNIQUE,
          description TEXT,
          total_duration_seconds REAL NOT NULL DEFAULT 0,
          total_lessons INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'READY',
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          last_scanned_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_courses_root_path ON courses(root_path);

        -- 2. course_sections
        CREATE TABLE IF NOT EXISTS course_sections (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          parent_section_id TEXT,
          name TEXT NOT NULL,
          relative_path TEXT NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_course_sections_course ON course_sections(course_id, parent_section_id);

        -- 3. course_files
        CREATE TABLE IF NOT EXISTS course_files (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          section_id TEXT REFERENCES course_sections(id) ON DELETE SET NULL,
          relative_path TEXT NOT NULL,
          file_name TEXT NOT NULL,
          file_type TEXT NOT NULL,
          file_size INTEGER NOT NULL,
          modified_at TEXT NOT NULL,
          fingerprint TEXT,
          availability_status TEXT NOT NULL DEFAULT 'AVAILABLE'
        );
        CREATE INDEX IF NOT EXISTS idx_course_files_course ON course_files(course_id, relative_path);

        -- 4. lessons
        CREATE TABLE IF NOT EXISTS lessons (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          section_id TEXT REFERENCES course_sections(id) ON DELETE SET NULL,
          file_id TEXT NOT NULL REFERENCES course_files(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          duration_seconds REAL NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_playable INTEGER NOT NULL DEFAULT 1
        );
        CREATE INDEX IF NOT EXISTS idx_lessons_course_order ON lessons(course_id, sort_order);

        -- 5. lesson_progress
        CREATE TABLE IF NOT EXISTS lesson_progress (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          lesson_id TEXT NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
          last_position_seconds REAL NOT NULL DEFAULT 0,
          watched_seconds REAL NOT NULL DEFAULT 0,
          completion_percentage REAL NOT NULL DEFAULT 0,
          completed INTEGER NOT NULL DEFAULT 0,
          completed_at TEXT,
          last_watched_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_lesson_progress_lesson ON lesson_progress(lesson_id);
        CREATE INDEX IF NOT EXISTS idx_lesson_progress_course ON lesson_progress(course_id);

        -- 6. watch_intervals
        CREATE TABLE IF NOT EXISTS watch_intervals (
          id TEXT PRIMARY KEY,
          lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
          start_seconds REAL NOT NULL,
          end_seconds REAL NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_watch_intervals_lesson ON watch_intervals(lesson_id);

        -- 7. learning_sessions
        CREATE TABLE IF NOT EXISTS learning_sessions (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
          started_at TEXT NOT NULL,
          ended_at TEXT,
          active_seconds REAL NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_learning_sessions_date ON learning_sessions(started_at);
        CREATE INDEX IF NOT EXISTS idx_learning_sessions_course ON learning_sessions(course_id);

        -- 8. learning_plans
        CREATE TABLE IF NOT EXISTS learning_plans (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          start_date TEXT NOT NULL DEFAULT (CURRENT_DATE),
          target_date TEXT,
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 9. availability_rules
        CREATE TABLE IF NOT EXISTS availability_rules (
          id TEXT PRIMARY KEY,
          day_of_week INTEGER NOT NULL UNIQUE,
          available_minutes INTEGER NOT NULL DEFAULT 60,
          is_rest_day INTEGER NOT NULL DEFAULT 0
        );

        -- 10. schedule_entries
        CREATE TABLE IF NOT EXISTS schedule_entries (
          id TEXT PRIMARY KEY,
          plan_id TEXT NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          lesson_id TEXT REFERENCES lessons(id) ON DELETE SET NULL,
          task_id TEXT,
          entry_type TEXT NOT NULL,
          scheduled_start TEXT NOT NULL,
          scheduled_end TEXT NOT NULL,
          estimated_minutes INTEGER NOT NULL,
          actual_minutes INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'PLANNED'
        );
        CREATE INDEX IF NOT EXISTS idx_schedule_entries_time ON schedule_entries(plan_id, scheduled_start);

        -- 11. practice_tasks
        CREATE TABLE IF NOT EXISTS practice_tasks (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          section_id TEXT REFERENCES course_sections(id) ON DELETE SET NULL,
          title TEXT NOT NULL,
          description TEXT,
          estimated_minutes INTEGER NOT NULL DEFAULT 30,
          status TEXT NOT NULL DEFAULT 'PENDING',
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 12. assignments
        CREATE TABLE IF NOT EXISTS assignments (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          description TEXT,
          due_date TEXT,
          estimated_minutes INTEGER NOT NULL DEFAULT 60,
          status TEXT NOT NULL DEFAULT 'NOT_STARTED',
          completed_at TEXT,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 13. assignment_progress
        CREATE TABLE IF NOT EXISTS assignment_progress (
          id TEXT PRIMARY KEY,
          assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
          spent_minutes INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 14. rewards
        CREATE TABLE IF NOT EXISTS rewards (
          id TEXT PRIMARY KEY,
          reward_type TEXT NOT NULL,
          points INTEGER NOT NULL,
          source_event_id TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_rewards_source_event ON rewards(source_event_id);

        -- 15. achievements
        CREATE TABLE IF NOT EXISTS achievements (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          points INTEGER NOT NULL,
          badge_icon TEXT
        );

        -- 16. user_achievements
        CREATE TABLE IF NOT EXISTS user_achievements (
          id TEXT PRIMARY KEY,
          achievement_id TEXT NOT NULL UNIQUE REFERENCES achievements(id) ON DELETE CASCADE,
          unlocked_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 17. learning_streaks
        CREATE TABLE IF NOT EXISTS learning_streaks (
          id TEXT PRIMARY KEY,
          current_streak_days INTEGER NOT NULL DEFAULT 0,
          longest_streak_days INTEGER NOT NULL DEFAULT 0,
          last_activity_date TEXT NOT NULL
        );

        -- 18. bookmarks
        CREATE TABLE IF NOT EXISTS bookmarks (
          id TEXT PRIMARY KEY,
          lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
          timestamp_seconds REAL NOT NULL,
          label TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 19. notes
        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
          timestamp_seconds REAL,
          content TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );

        -- 20. application_settings
        CREATE TABLE IF NOT EXISTS application_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        -- 21. import_jobs
        CREATE TABLE IF NOT EXISTS import_jobs (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'RUNNING',
          files_indexed INTEGER NOT NULL DEFAULT 0,
          files_updated INTEGER NOT NULL DEFAULT 0,
          files_removed INTEGER NOT NULL DEFAULT 0,
          error_message TEXT,
          started_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          completed_at TEXT
        );
      `)
    },
  },
  {
    version: 2,
    name: '002_books_and_highlights',
    up: (db) => {
      // 1. Add course_type to courses
      const courseCols = db.prepare(`PRAGMA table_info(courses)`).all() as { name: string }[]
      if (!courseCols.some((c) => c.name === 'course_type')) {
        db.exec(`ALTER TABLE courses ADD COLUMN course_type TEXT NOT NULL DEFAULT 'VIDEO';`)
      }

      // 2. Add start_page, end_page, page_count to lessons
      const lessonCols = db.prepare(`PRAGMA table_info(lessons)`).all() as { name: string }[]
      if (!lessonCols.some((c) => c.name === 'start_page')) {
        db.exec(`ALTER TABLE lessons ADD COLUMN start_page INTEGER;`)
      }
      if (!lessonCols.some((c) => c.name === 'end_page')) {
        db.exec(`ALTER TABLE lessons ADD COLUMN end_page INTEGER;`)
      }
      if (!lessonCols.some((c) => c.name === 'page_count')) {
        db.exec(`ALTER TABLE lessons ADD COLUMN page_count INTEGER;`)
      }

      // 3. Create book_highlights table
      db.exec(`
        CREATE TABLE IF NOT EXISTS book_highlights (
          id TEXT PRIMARY KEY,
          course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          lesson_id TEXT REFERENCES lessons(id) ON DELETE CASCADE,
          page_number INTEGER NOT NULL,
          selected_text TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT 'yellow',
          rects_json TEXT,
          note_text TEXT,
          created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
          updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
        );
        CREATE INDEX IF NOT EXISTS idx_book_highlights_course ON book_highlights(course_id, page_number);
        CREATE INDEX IF NOT EXISTS idx_book_highlights_lesson ON book_highlights(lesson_id);
      `)
    },
  },
]

export function runMigrations(db: Database.Database): void {
  // Ensure migrations tracking table exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );
  `)

  const rows = db.prepare('SELECT version FROM schema_migrations').all() as { version: number }[]
  const appliedVersions = new Set(rows.map((r) => r.version))

  for (const migration of MIGRATIONS) {
    if (!appliedVersions.has(migration.version)) {
      logger.info({ version: migration.version, name: migration.name }, 'Applying database migration')

      const executeMigration = db.transaction(() => {
        migration.up(db)
        db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(migration.version)
      })

      executeMigration()
      logger.info({ version: migration.version }, 'Migration successfully applied')
    }
  }
}
