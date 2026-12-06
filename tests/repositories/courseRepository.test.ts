import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import {
  CourseRepository,
  SectionRepository,
  FileRepository,
  LessonRepository,
} from '../../src/infrastructure/repositories'

describe('CourseRepository and Hierarchy Cascade', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let courseRepo: CourseRepository
  let sectionRepo: SectionRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    courseRepo = new CourseRepository(db)
    sectionRepo = new SectionRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('creates, retrieves, and lists courses', () => {
    const course = courseRepo.createCourse({
      id: 'c1-uuid',
      title: 'Mastering TypeScript',
      rootPath: 'D:\\Courses\\TS',
      description: 'Comprehensive guide',
      totalDurationSeconds: 3600,
      totalLessons: 10,
    })

    expect(course.id).toBe('c1-uuid')
    expect(course.title).toBe('Mastering TypeScript')
    expect(course.rootPath).toBe('D:\\Courses\\TS')

    const byId = courseRepo.findById('c1-uuid')
    expect(byId).not.toBeNull()
    expect(byId?.title).toBe('Mastering TypeScript')

    const byPath = courseRepo.findByRootPath('D:\\Courses\\TS')
    expect(byPath).not.toBeNull()
    expect(byPath?.id).toBe('c1-uuid')

    const all = courseRepo.listAll()
    expect(all).toHaveLength(1)
  })

  it('cascades deletion across sections, files, and lessons', () => {
    // 1. Create course
    courseRepo.createCourse({
      id: 'c-cascade',
      title: 'Python Essentials',
      rootPath: 'D:\\Courses\\Python',
    })

    // 2. Add section
    sectionRepo.createBatch([
      {
        id: 'sec-1',
        courseId: 'c-cascade',
        name: '01 Introduction',
        relativePath: '01-intro',
        sortOrder: 1,
      },
    ])

    // 3. Add file
    fileRepo.createBatch([
      {
        id: 'f-1',
        courseId: 'c-cascade',
        sectionId: 'sec-1',
        relativePath: '01-intro/welcome.mp4',
        fileName: 'welcome.mp4',
        fileType: 'VIDEO',
        fileSize: 1048576,
        modifiedAt: new Date().toISOString(),
      },
    ])

    // 4. Add lesson
    lessonRepo.createBatch([
      {
        id: 'l-1',
        courseId: 'c-cascade',
        sectionId: 'sec-1',
        fileId: 'f-1',
        title: 'Welcome to Python',
        durationSeconds: 300,
        sortOrder: 1,
      },
    ])

    expect(sectionRepo.findByCourseId('c-cascade')).toHaveLength(1)
    expect(fileRepo.findByCourseId('c-cascade')).toHaveLength(1)
    expect(lessonRepo.findByCourseId('c-cascade')).toHaveLength(1)

    // 5. Delete course -> CASCADE
    const deleted = courseRepo.deleteCourse('c-cascade')
    expect(deleted).toBe(true)

    expect(courseRepo.findById('c-cascade')).toBeNull()
    expect(sectionRepo.findByCourseId('c-cascade')).toHaveLength(0)
    expect(fileRepo.findByCourseId('c-cascade')).toHaveLength(0)
    expect(lessonRepo.findByCourseId('c-cascade')).toHaveLength(0)
  })

  it('relocates course to new root path', () => {
    courseRepo.createCourse({
      id: 'c-reloc',
      title: 'Java Masterclass',
      rootPath: 'D:\\OldPath\\Java',
    })

    const relocated = courseRepo.relocateCourse('c-reloc', 'E:\\NewPath\\Java')
    expect(relocated).not.toBeNull()
    expect(relocated?.rootPath).toBe('E:\\NewPath\\Java')
  })

  it('resets course progress, watch intervals, tasks, assignments, and study calendar', () => {
    const courseId = 'c-reset'
    courseRepo.createCourse({
      id: courseId,
      title: 'Course to Reset',
      rootPath: 'D:\\Courses\\Reset',
    })

    sectionRepo.createBatch([
      { id: 'sec-reset', courseId, name: 'Section 1', relativePath: 'sec-1', sortOrder: 1 },
    ])
    fileRepo.createBatch([
      {
        id: 'f-reset',
        courseId,
        sectionId: 'sec-reset',
        relativePath: 'sec-1/v.mp4',
        fileName: 'v.mp4',
        fileType: 'VIDEO',
        fileSize: 1024,
        modifiedAt: new Date().toISOString(),
      },
    ])
    lessonRepo.createBatch([
      { id: 'l-reset', courseId, sectionId: 'sec-reset', fileId: 'f-reset', title: 'Lesson 1', durationSeconds: 600, sortOrder: 1 },
    ])

    // Add progress
    sqlite
      .prepare(`INSERT INTO lesson_progress (id, lesson_id, course_id, completed, completion_percentage, last_position_seconds) VALUES (?, ?, ?, ?, ?, ?)`)
      .run('lp-1', 'l-reset', courseId, 1, 100, 600)

    // Add watch interval
    sqlite
      .prepare(`INSERT INTO watch_intervals (id, lesson_id, start_seconds, end_seconds) VALUES (?, ?, ?, ?)`)
      .run('wi-1', 'l-reset', 0, 600)

    // Add learning session
    sqlite
      .prepare(`INSERT INTO learning_sessions (id, course_id, lesson_id, started_at, active_seconds) VALUES (?, ?, ?, ?, ?)`)
      .run('ls-1', courseId, 'l-reset', '2026-12-06T09:00:00Z', 600)

    // Add practice task
    sqlite
      .prepare(`INSERT INTO practice_tasks (id, course_id, title, status) VALUES (?, ?, ?, ?)`)
      .run('pt-1', courseId, 'Task 1', 'COMPLETED')

    // Add assignment and assignment progress
    sqlite
      .prepare(`INSERT INTO assignments (id, course_id, title, status, completed_at) VALUES (?, ?, ?, ?, ?)`)
      .run('a-1', courseId, 'Assignment 1', 'COMPLETED', new Date().toISOString())
    sqlite
      .prepare(`INSERT INTO assignment_progress (id, assignment_id, spent_minutes) VALUES (?, ?, ?)`)
      .run('ap-1', 'a-1', 45)

    // Add learning plan and schedule entry
    sqlite
      .prepare(`INSERT INTO learning_plans (id, title, status) VALUES (?, ?, ?)`)
      .run('plan-reset', 'Study Plan for Reset', 'ACTIVE')
    sqlite
      .prepare(`INSERT INTO schedule_entries (id, plan_id, course_id, lesson_id, entry_type, scheduled_start, scheduled_end, estimated_minutes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run('se-1', 'plan-reset', courseId, 'l-reset', 'LESSON', '2026-12-06T09:00:00', '2026-12-06T10:00:00', 60, 'COMPLETED')

    // Perform Reset
    const reset = courseRepo.resetCourse(courseId)
    expect(reset).toBe(true)

    // Course and hierarchy still exist
    expect(courseRepo.findById(courseId)).not.toBeNull()
    expect(lessonRepo.findByCourseId(courseId)).toHaveLength(1)

    // Progress and watch intervals are cleared
    const progress = sqlite.prepare('SELECT * FROM lesson_progress WHERE course_id = ?').all(courseId)
    expect(progress).toHaveLength(0)

    const intervals = sqlite.prepare('SELECT * FROM watch_intervals WHERE lesson_id = ?').all('l-reset')
    expect(intervals).toHaveLength(0)

    const sessions = sqlite.prepare('SELECT * FROM learning_sessions WHERE course_id = ?').all(courseId)
    expect(sessions).toHaveLength(0)

    // Practice tasks are reset to PENDING
    const task = sqlite.prepare('SELECT status FROM practice_tasks WHERE id = ?').get('pt-1') as { status: string }
    expect(task.status).toBe('PENDING')

    // Assignments are reset to NOT_STARTED, progress deleted
    const assignment = sqlite.prepare('SELECT status, completed_at FROM assignments WHERE id = ?').get('a-1') as { status: string; completed_at: string | null }
    expect(assignment.status).toBe('NOT_STARTED')
    expect(assignment.completed_at).toBeNull()

    const assignProg = sqlite.prepare('SELECT * FROM assignment_progress WHERE assignment_id = ?').all('a-1')
    expect(assignProg).toHaveLength(0)

    // Learning plans and schedule entries are removed
    const entries = sqlite.prepare('SELECT * FROM schedule_entries WHERE course_id = ?').all(courseId)
    expect(entries).toHaveLength(0)

    const plan = sqlite.prepare('SELECT * FROM learning_plans WHERE id = ?').get('plan-reset')
    expect(plan).toBeUndefined()
  })

  it('cleans up learning plans and schedule entries when deleting course', () => {
    const courseId = 'c-del-plan'
    courseRepo.createCourse({
      id: courseId,
      title: 'Course with Plan',
      rootPath: 'D:\\Courses\\Plan',
    })

    sqlite
      .prepare(`INSERT INTO learning_plans (id, title, status) VALUES (?, ?, ?)`)
      .run('plan-del', 'Study Plan to Delete', 'ACTIVE')
    sqlite
      .prepare(`INSERT INTO schedule_entries (id, plan_id, course_id, entry_type, scheduled_start, scheduled_end, estimated_minutes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run('se-del', 'plan-del', courseId, 'LESSON', '2026-12-06T09:00:00', '2026-12-06T10:00:00', 60, 'PLANNED')

    const deleted = courseRepo.deleteCourse(courseId)
    expect(deleted).toBe(true)

    expect(courseRepo.findById(courseId)).toBeNull()
    const entries = sqlite.prepare('SELECT * FROM schedule_entries WHERE course_id = ?').all(courseId)
    expect(entries).toHaveLength(0)
    const plan = sqlite.prepare('SELECT * FROM learning_plans WHERE id = ?').get('plan-del')
    expect(plan).toBeUndefined()
  })
})
