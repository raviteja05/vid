import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq } from 'drizzle-orm'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { ScheduleRepository } from '../../src/infrastructure/repositories'
import { randomUUID } from 'crypto'

describe('ScheduleRepository', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let scheduleRepo: ScheduleRepository

  const courseId = randomUUID()
  const sectionId = randomUUID()
  const fileId = randomUUID()
  const lesson1Id = randomUUID()
  const lesson2Id = randomUUID()

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    scheduleRepo = new ScheduleRepository(db)

    // Seed course
    db.insert(schema.courses)
      .values({
        id: courseId,
        title: 'Mastering TypeScript',
        rootPath: 'C:\\Courses\\TypeScript',
        totalDurationSeconds: 7200,
        totalLessons: 2,
        status: 'READY',
      })
      .run()

    // Seed section
    db.insert(schema.courseSections)
      .values({
        id: sectionId,
        courseId,
        name: 'Section 1: Basics',
        relativePath: '01-basics',
        sortOrder: 1,
      })
      .run()

    // Seed file
    db.insert(schema.courseFiles)
      .values({
        id: fileId,
        courseId,
        sectionId,
        relativePath: '01-basics/01.mp4',
        fileName: '01.mp4',
        fileType: 'VIDEO',
        fileSize: 1024,
        modifiedAt: new Date().toISOString(),
      })
      .run()

    // Seed lessons
    db.insert(schema.lessons)
      .values({
        id: lesson1Id,
        courseId,
        sectionId,
        fileId,
        title: 'Lesson 1: Intro',
        durationSeconds: 3600,
        sortOrder: 1,
      })
      .run()

    db.insert(schema.lessons)
      .values({
        id: lesson2Id,
        courseId,
        sectionId,
        fileId,
        title: 'Lesson 2: Generics',
        durationSeconds: 3600,
        sortOrder: 2,
      })
      .run()
  })

  afterEach(() => {
    sqlite.close()
  })

  it('saves a learning plan and its scheduled entries atomically', () => {
    const planInput = {
      title: 'TypeScript Sprint Plan',
      startDate: '2026-12-07',
      targetDate: '2026-12-20',
      status: 'ACTIVE' as const,
    }

    const entriesInput = [
      {
        courseId,
        courseTitle: 'Mastering TypeScript',
        lessonId: lesson1Id,
        lessonTitle: 'Lesson 1: Intro',
        entryType: 'LESSON' as const,
        scheduledStart: '2026-12-07T09:00:00',
        scheduledEnd: '2026-12-07T10:00:00',
        estimatedMinutes: 60,
      },
      {
        courseId,
        courseTitle: 'Mastering TypeScript',
        lessonId: lesson2Id,
        lessonTitle: 'Lesson 2: Generics',
        entryType: 'LESSON' as const,
        scheduledStart: '2026-12-08T09:00:00',
        scheduledEnd: '2026-12-08T10:00:00',
        estimatedMinutes: 60,
      },
    ]

    const result = scheduleRepo.saveSchedulePlan(planInput, entriesInput)

    expect(result.plan).toBeDefined()
    expect(result.plan.title).toBe('TypeScript Sprint Plan')
    expect(result.plan.startDate).toBe('2026-12-07')
    expect(result.plan.targetDate).toBe('2026-12-20')
    expect(result.plan.status).toBe('ACTIVE')
    expect(result.entries).toHaveLength(2)

    // Verify stored in DB
    const savedPlan = scheduleRepo.getActivePlan(courseId)
    expect(savedPlan).not.toBeNull()
    expect(savedPlan?.title).toBe('TypeScript Sprint Plan')
  })

  it('deactivates previous active plan for the course when a new plan is created', () => {
    // Save first plan
    const plan1 = scheduleRepo.saveSchedulePlan(
      { title: 'First Plan', startDate: '2026-12-01' },
      [
        {
          courseId,
          lessonId: lesson1Id,
          entryType: 'LESSON',
          scheduledStart: '2026-12-01T09:00:00',
          scheduledEnd: '2026-12-01T10:00:00',
          estimatedMinutes: 60,
        },
      ]
    )

    // Save second plan for the same course
    const plan2 = scheduleRepo.saveSchedulePlan(
      { title: 'Second Plan', startDate: '2026-12-05' },
      [
        {
          courseId,
          lessonId: lesson2Id,
          entryType: 'LESSON',
          scheduledStart: '2026-12-05T09:00:00',
          scheduledEnd: '2026-12-05T10:00:00',
          estimatedMinutes: 60,
        },
      ]
    )

    // Active plan should now be plan 2
    const active = scheduleRepo.getActivePlan(courseId)
    expect(active?.id).toBe(plan2.plan.id)
    expect(active?.title).toBe('Second Plan')

    // Plan 1 should be COMPLETED
    const plan1Row = db
      .select()
      .from(schema.learningPlans)
      .where(eq(schema.learningPlans.id, plan1.plan.id))
      .get()
    expect(plan1Row?.status).toBe('COMPLETED')
  })

  it('clears plan and cascades deletion to schedule entries', () => {
    const result = scheduleRepo.saveSchedulePlan(
      { title: 'Disposable Plan', startDate: '2026-12-01' },
      [
        {
          courseId,
          lessonId: lesson1Id,
          entryType: 'LESSON',
          scheduledStart: '2026-12-01T09:00:00',
          scheduledEnd: '2026-12-01T10:00:00',
          estimatedMinutes: 60,
        },
      ]
    )

    const planId = result.plan.id
    const cleared = scheduleRepo.clearPlan(planId)
    expect(cleared).toBe(true)

    // Active plan should be null
    expect(scheduleRepo.getActivePlan()).toBeNull()

    // Entries should be deleted
    const entries = db
      .select()
      .from(schema.scheduleEntries)
      .where(eq(schema.scheduleEntries.planId, planId))
      .all()
    expect(entries).toHaveLength(0)
  })

  it('calculates plan status with ahead/behind metrics and lesson progress', () => {
    // Record lesson1 as completed in lesson_progress
    db.insert(schema.lessonProgress)
      .values({
        id: randomUUID(),
        courseId,
        lessonId: lesson1Id,
        lastPositionSeconds: 3600,
        watchedSeconds: 3600,
        completionPercentage: 100,
        completed: true,
      })
      .run()

    const saved = scheduleRepo.saveSchedulePlan(
      {
        title: 'Status Verification Plan',
        startDate: '2026-12-01',
        targetDate: '2026-12-10',
      },
      [
        {
          courseId,
          lessonId: lesson1Id,
          entryType: 'LESSON',
          scheduledStart: '2026-12-02T09:00:00',
          scheduledEnd: '2026-12-02T10:00:00',
          estimatedMinutes: 60,
        },
        {
          courseId,
          lessonId: lesson2Id,
          entryType: 'LESSON',
          scheduledStart: '2026-12-03T09:00:00',
          scheduledEnd: '2026-12-03T10:00:00',
          estimatedMinutes: 60,
        },
      ]
    )

    // Reference date is Dec 05: lesson 1 was completed, lesson 2 was missed
    const status = scheduleRepo.getPlanStatus(saved.plan.id, '2026-12-05')

    expect(status).not.toBeNull()
    expect(status?.status).toBe('BEHIND')
    expect(status?.plannedMinutesToDate).toBe(120) // both sessions were due by Dec 05
    expect(status?.completedMinutesToDate).toBe(60) // lesson 1 completed
    expect(status?.varianceMinutes).toBe(-60)
    expect(status?.learningDebtMinutes).toBe(60) // lesson 2 is debt
    expect(status?.learningDebtHours).toBe(1.0)
    expect(status?.totalLessons).toBe(2)
    expect(status?.completedLessons).toBe(1)
  })
})
