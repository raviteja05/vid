import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'crypto'
import * as schema from '../../src/infrastructure/repositories/schema'
import { ScheduleRepository } from '../../src/infrastructure/repositories/scheduleRepository'
import type { ScheduleEntry } from '../../src/shared/types'

describe('ScheduleRepository Rescheduling SQLite Integration', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let scheduleRepo: ScheduleRepository
  let testCourseId: string
  let testPlanId: string

  beforeEach(() => {
    sqlite = new Database(':memory:')
    db = drizzle(sqlite, { schema })
    scheduleRepo = new ScheduleRepository(db as any)

    sqlite.exec(`
      CREATE TABLE courses (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        root_path TEXT NOT NULL UNIQUE,
        description TEXT,
        course_type TEXT NOT NULL DEFAULT 'VIDEO',
        total_duration_seconds REAL NOT NULL DEFAULT 0,
        total_lessons INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'READY',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_scanned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE lessons (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        section_id TEXT,
        file_id TEXT NOT NULL,
        title TEXT NOT NULL,
        duration_seconds REAL NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_playable INTEGER NOT NULL DEFAULT 1,
        start_page INTEGER,
        end_page INTEGER,
        page_count INTEGER
      );

      CREATE TABLE lesson_progress (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        lesson_id TEXT NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE CASCADE,
        last_position_seconds REAL NOT NULL DEFAULT 0,
        watched_seconds REAL NOT NULL DEFAULT 0,
        completion_percentage REAL NOT NULL DEFAULT 0,
        completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        last_watched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE learning_plans (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        start_date TEXT NOT NULL DEFAULT (CURRENT_DATE),
        target_date TEXT,
        status TEXT NOT NULL DEFAULT 'ACTIVE',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE schedule_entries (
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
    `)

    testCourseId = randomUUID()
    sqlite
      .prepare(`INSERT INTO courses (id, title, root_path) VALUES (?, ?, ?)`)
      .run(testCourseId, 'React Design Patterns', '/courses/react-patterns')

    testPlanId = randomUUID()
    sqlite
      .prepare(`INSERT INTO learning_plans (id, title, start_date, target_date, status) VALUES (?, ?, ?, ?, ?)`)
      .run(testPlanId, 'React Patterns Plan', '2026-12-01', '2026-12-10', 'ACTIVE')

    // Insert 2 initial entries
    sqlite
      .prepare(
        `INSERT INTO schedule_entries (id, plan_id, course_id, entry_type, scheduled_start, scheduled_end, estimated_minutes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('entry-old-1', testPlanId, testCourseId, 'LESSON', '2026-12-01T09:00:00', '2026-12-01T10:00:00', 60, 'COMPLETED')

    sqlite
      .prepare(
        `INSERT INTO schedule_entries (id, plan_id, course_id, entry_type, scheduled_start, scheduled_end, estimated_minutes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('entry-old-2', testPlanId, testCourseId, 'LESSON', '2026-12-02T09:00:00', '2026-12-02T10:00:00', 60, 'PLANNED')
  })

  afterEach(() => {
    sqlite.close()
  })

  it('atomically updates schedule entries and new target date on reschedule', () => {
    const updatedEntries: ScheduleEntry[] = [
      {
        id: 'entry-old-1',
        planId: testPlanId,
        courseId: testCourseId,
        lessonId: null,
        taskId: null,
        entryType: 'LESSON',
        scheduledStart: '2026-12-01T09:00:00',
        scheduledEnd: '2026-12-01T10:00:00',
        estimatedMinutes: 60,
        actualMinutes: 60,
        status: 'COMPLETED',
      },
      {
        id: 'entry-new-2',
        planId: testPlanId,
        courseId: testCourseId,
        lessonId: null,
        taskId: null,
        entryType: 'LESSON',
        scheduledStart: '2026-12-04T09:00:00',
        scheduledEnd: '2026-12-04T10:00:00',
        estimatedMinutes: 60,
        actualMinutes: 0,
        status: 'PLANNED',
      },
    ]

    scheduleRepo.applyReschedulePlan(testPlanId, updatedEntries, '2026-12-14')

    // Verify targetDate updated
    const activePlan = scheduleRepo.getActivePlan()
    expect(activePlan?.targetDate).toBe('2026-12-14')

    // Verify schedule entries replaced
    const entriesInDb = sqlite
      .prepare('SELECT id, scheduled_start, status FROM schedule_entries WHERE plan_id = ? ORDER BY scheduled_start')
      .all(testPlanId) as Array<{ id: string; scheduled_start: string; status: string }>

    expect(entriesInDb).toHaveLength(2)
    expect(entriesInDb[0].id).toBe('entry-old-1')
    expect(entriesInDb[0].status).toBe('COMPLETED')
    expect(entriesInDb[1].id).toBe('entry-new-2')
    expect(entriesInDb[1].scheduled_start).toBe('2026-12-04T09:00:00')
  })

  it('persists task identity when reallocating a practice session', () => {
    const taskEntry: ScheduleEntry = {
      id: 'entry-practice',
      planId: testPlanId,
      courseId: testCourseId,
      lessonId: null,
      taskId: 'practice-task-1',
      lessonTitle: 'Practice task',
      entryType: 'PRACTICE',
      scheduledStart: '2026-12-04T09:00:00',
      scheduledEnd: '2026-12-04T09:30:00',
      estimatedMinutes: 30,
      actualMinutes: 0,
      status: 'PLANNED',
    }

    scheduleRepo.applyReschedulePlan(testPlanId, [taskEntry])

    const savedEntry = sqlite
      .prepare('SELECT task_id, lesson_id, entry_type FROM schedule_entries WHERE id = ?')
      .get('entry-practice') as { task_id: string | null; lesson_id: string | null; entry_type: string }

    expect(savedEntry).toEqual({
      task_id: 'practice-task-1',
      lesson_id: null,
      entry_type: 'PRACTICE',
    })
  })
})
