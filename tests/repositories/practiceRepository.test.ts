import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'crypto'
import * as schema from '../../src/infrastructure/repositories/schema'
import { PracticeRepository } from '../../src/infrastructure/repositories/practiceRepository'

describe('PracticeRepository SQLite Integration', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let practiceRepo: PracticeRepository
  let testCourseId: string

  beforeEach(() => {
    sqlite = new Database(':memory:')
    db = drizzle(sqlite, { schema })
    practiceRepo = new PracticeRepository(db as any)

    // Run schema table creations
    sqlite.exec(`
      CREATE TABLE courses (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        root_path TEXT NOT NULL UNIQUE,
        description TEXT,
        total_duration_seconds REAL NOT NULL DEFAULT 0,
        total_lessons INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'READY',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_scanned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE course_sections (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        parent_section_id TEXT,
        name TEXT NOT NULL,
        relative_path TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE practice_tasks (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        section_id TEXT REFERENCES course_sections(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        description TEXT,
        estimated_minutes INTEGER NOT NULL DEFAULT 30,
        status TEXT NOT NULL DEFAULT 'PENDING',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE assignments (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT,
        due_date TEXT,
        estimated_minutes INTEGER NOT NULL DEFAULT 60,
        status TEXT NOT NULL DEFAULT 'NOT_STARTED',
        completed_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE assignment_progress (
        id TEXT PRIMARY KEY,
        assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
        spent_minutes INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `)

    testCourseId = randomUUID()
    sqlite
      .prepare(`INSERT INTO courses (id, title, root_path) VALUES (?, ?, ?)`)
      .run(testCourseId, 'Fullstack TypeScript', '/courses/typescript')
  })

  afterEach(() => {
    sqlite.close()
  })

  it('performs CRUD operations for practice tasks', () => {
    const created = practiceRepo.createPracticeTask({
      courseId: testCourseId,
      title: 'Implement Binary Search Drill',
      description: 'Write iterative and recursive variants',
      estimatedMinutes: 45,
    })

    expect(created.id).toBeDefined()
    expect(created.title).toBe('Implement Binary Search Drill')
    expect(created.status).toBe('PENDING')
    expect(created.courseTitle).toBe('Fullstack TypeScript')

    const list = practiceRepo.listPracticeTasks(testCourseId)
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe(created.id)

    const updated = practiceRepo.updatePracticeTask({
      id: created.id,
      status: 'COMPLETED',
      estimatedMinutes: 50,
    })
    expect(updated.status).toBe('COMPLETED')
    expect(updated.estimatedMinutes).toBe(50)

    const deleted = practiceRepo.deletePracticeTask(created.id)
    expect(deleted).toBe(true)
    expect(practiceRepo.listPracticeTasks()).toHaveLength(0)
  })

  it('performs CRUD and auto-computes OVERDUE status for assignments', () => {
    const today = new Date('2026-12-05T12:00:00Z')

    // Create overdue assignment
    const overdueAssignment = practiceRepo.createAssignment({
      courseId: testCourseId,
      title: 'Build Express REST API',
      description: 'Submit endpoint tests',
      dueDate: '2026-12-01',
      estimatedMinutes: 90,
    })

    expect(overdueAssignment.id).toBeDefined()
    expect(overdueAssignment.courseTitle).toBe('Fullstack TypeScript')

    // Evaluate list with reference date
    const list = practiceRepo.listAssignments(testCourseId, today)
    expect(list).toHaveLength(1)
    expect(list[0].status).toBe('OVERDUE')
    expect(list[0].progress?.spentMinutes).toBe(0)

    // Update assignment to completed
    const completed = practiceRepo.updateAssignment(
      {
        id: overdueAssignment.id,
        status: 'COMPLETED',
        spentMinutes: 85,
        notes: 'Passed all integration tests',
      },
      today
    )

    expect(completed.status).toBe('COMPLETED')
    expect(completed.completedAt).toBeDefined()
    expect(completed.progress?.spentMinutes).toBe(85)
    expect(completed.progress?.notes).toBe('Passed all integration tests')

    // Delete
    const deleted = practiceRepo.deleteAssignment(overdueAssignment.id)
    expect(deleted).toBe(true)
    expect(practiceRepo.listAssignments()).toHaveLength(0)
  })
})
