import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { AvailabilityRepository } from '../../src/infrastructure/repositories'
import { randomUUID } from 'crypto'

describe('AvailabilityRepository', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let availabilityRepo: AvailabilityRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    availabilityRepo = new AvailabilityRepository(db)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('auto-seeds default rules when table is empty', () => {
    const rules = availabilityRepo.getAvailability()

    expect(rules).toHaveLength(7)
    // Ordered Monday first: 1, 2, 3, 4, 5, 6, 0
    expect(rules.map((r) => r.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0])

    const mon = rules.find((r) => r.dayOfWeek === 1)
    expect(mon?.availableMinutes).toBe(60)
    expect(mon?.isRestDay).toBe(false)

    const sat = rules.find((r) => r.dayOfWeek === 6)
    expect(sat?.availableMinutes).toBe(180)

    const sun = rules.find((r) => r.dayOfWeek === 0)
    expect(sun?.availableMinutes).toBe(120)
  })

  it('updates and persists changes to availability rules', () => {
    // Initial fetch to seed defaults
    availabilityRepo.getAvailability()

    // Update Tuesday (day 2) to 120m and mark Sunday (day 0) as rest day
    const updated = availabilityRepo.setAvailability([
      { dayOfWeek: 2, availableMinutes: 120, isRestDay: false },
      { dayOfWeek: 0, availableMinutes: 120, isRestDay: true },
    ])

    const tue = updated.find((r) => r.dayOfWeek === 2)
    expect(tue?.availableMinutes).toBe(120)

    const sun = updated.find((r) => r.dayOfWeek === 0)
    expect(sun?.isRestDay).toBe(true)

    // Unmodified days remain intact
    const mon = updated.find((r) => r.dayOfWeek === 1)
    expect(mon?.availableMinutes).toBe(60)
    expect(mon?.isRestDay).toBe(false)

    // Re-query from fresh repository call
    const freshRules = availabilityRepo.getAvailability()
    const freshTue = freshRules.find((r) => r.dayOfWeek === 2)
    expect(freshTue?.availableMinutes).toBe(120)
    const freshSun = freshRules.find((r) => r.dayOfWeek === 0)
    expect(freshSun?.isRestDay).toBe(true)
  })

  it('retrieves calendar schedule with entries and capacity metrics', () => {
    // Prepare a mock course, lesson, learning plan, and schedule entry
    const courseId = randomUUID()
    const sectionId = randomUUID()
    const fileId = randomUUID()
    const lessonId = randomUUID()
    const planId = randomUUID()
    const entryId = randomUUID()

    db.insert(schema.courses)
      .values({
        id: courseId,
        title: 'TypeScript Masterclass',
        rootPath: 'C:\\Courses\\TS',
      })
      .run()

    db.insert(schema.courseSections)
      .values({
        id: sectionId,
        courseId,
        name: 'Basics',
        relativePath: 'basics',
      })
      .run()

    db.insert(schema.courseFiles)
      .values({
        id: fileId,
        courseId,
        sectionId,
        fileName: 'lesson1.mp4',
        relativePath: 'basics/lesson1.mp4',
        fileType: 'VIDEO',
        fileSize: 1024,
        modifiedAt: '2026-01-01',
      })
      .run()

    db.insert(schema.lessons)
      .values({
        id: lessonId,
        courseId,
        sectionId,
        fileId,
        title: 'Generics and Utility Types',
        durationSeconds: 1800,
        sortOrder: 1,
      })
      .run()

    db.insert(schema.learningPlans)
      .values({
        id: planId,
        title: 'Sprint 1 Plan',
        startDate: '2026-12-01',
      })
      .run()

    db.insert(schema.scheduleEntries)
      .values({
        id: entryId,
        planId,
        courseId,
        lessonId,
        entryType: 'LESSON',
        scheduledStart: '2026-12-08T09:00:00Z',
        scheduledEnd: '2026-12-08T09:30:00Z',
        estimatedMinutes: 30,
        actualMinutes: 0,
        status: 'PLANNED',
      })
      .run()

    const schedule = availabilityRepo.getCalendarSchedule({
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    })

    expect(schedule.availabilityRules).toHaveLength(7)
    expect(schedule.weeklyCapacityMinutes).toBe(660)
    expect(schedule.weeklyCapacityHours).toBe(11.0)
    expect(schedule.entries).toHaveLength(1)

    const entry = schedule.entries[0]
    expect(entry.id).toBe(entryId)
    expect(entry.courseTitle).toBe('TypeScript Masterclass')
    expect(entry.lessonTitle).toBe('Generics and Utility Types')
    expect(entry.estimatedMinutes).toBe(30)
    expect(entry.status).toBe('PLANNED')
  })

  it('derives completed and missed statuses for planned calendar entries', () => {
    const courseId = randomUUID()
    const sectionId = randomUUID()
    const completedFileId = randomUUID()
    const missedFileId = randomUUID()
    const completedLessonId = randomUUID()
    const missedLessonId = randomUUID()
    const planId = randomUUID()

    db.insert(schema.courses)
      .values({ id: courseId, title: 'Status Course', rootPath: 'C:\\Courses\\Status' })
      .run()
    db.insert(schema.courseSections)
      .values({ id: sectionId, courseId, name: 'Section', relativePath: 'section' })
      .run()
    db.insert(schema.courseFiles)
      .values([
        {
          id: completedFileId,
          courseId,
          sectionId,
          fileName: 'completed.mp4',
          relativePath: 'section/completed.mp4',
          fileType: 'VIDEO',
          fileSize: 1024,
          modifiedAt: '2026-01-01',
        },
        {
          id: missedFileId,
          courseId,
          sectionId,
          fileName: 'missed.mp4',
          relativePath: 'section/missed.mp4',
          fileType: 'VIDEO',
          fileSize: 1024,
          modifiedAt: '2026-01-01',
        },
      ])
      .run()
    db.insert(schema.lessons)
      .values([
        {
          id: completedLessonId,
          courseId,
          sectionId,
          fileId: completedFileId,
          title: 'Completed lesson',
          durationSeconds: 1800,
          sortOrder: 1,
        },
        {
          id: missedLessonId,
          courseId,
          sectionId,
          fileId: missedFileId,
          title: 'Missed lesson',
          durationSeconds: 1800,
          sortOrder: 2,
        },
      ])
      .run()

    const pastEnd = new Date(Date.now() - 60 * 60 * 1000)
    const formatLocalDateTime = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
        date.getDate()
      ).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(
        date.getMinutes()
      ).padStart(2, '0')}:00`
    const pastStart = new Date(pastEnd.getTime() - 30 * 60 * 1000)

    db.insert(schema.learningPlans)
      .values({ id: planId, title: 'Status Plan', startDate: '2026-01-01' })
      .run()
    db.insert(schema.scheduleEntries)
      .values([
        {
          id: randomUUID(),
          planId,
          courseId,
          lessonId: completedLessonId,
          entryType: 'LESSON',
          scheduledStart: formatLocalDateTime(pastStart),
          scheduledEnd: formatLocalDateTime(pastEnd),
          estimatedMinutes: 30,
          actualMinutes: 0,
          status: 'PLANNED',
        },
        {
          id: randomUUID(),
          planId,
          courseId,
          lessonId: missedLessonId,
          entryType: 'LESSON',
          scheduledStart: formatLocalDateTime(pastStart),
          scheduledEnd: formatLocalDateTime(pastEnd),
          estimatedMinutes: 30,
          actualMinutes: 0,
          status: 'PLANNED',
        },
      ])
      .run()
    db.insert(schema.lessonProgress)
      .values({
        id: randomUUID(),
        courseId,
        lessonId: completedLessonId,
        lastPositionSeconds: 1800,
        watchedSeconds: 1800,
        completionPercentage: 100,
        completed: false,
        completedAt: new Date().toISOString(),
      })
      .run()

    const entries = availabilityRepo.getScheduleEntries()

    expect(entries.find((entry) => entry.lessonId === completedLessonId)?.status).toBe('COMPLETED')
    expect(entries.find((entry) => entry.lessonId === missedLessonId)?.status).toBe('MISSED')
  })

  it('filters schedule entries outside the requested range', () => {
    const courseId = randomUUID()
    const planId = randomUUID()

    db.insert(schema.courses)
      .values({
        id: courseId,
        title: 'Algorithms',
        rootPath: 'C:\\Courses\\Algo',
      })
      .run()

    db.insert(schema.learningPlans)
      .values({
        id: planId,
        title: 'Winter Plan',
        startDate: '2026-12-01',
      })
      .run()

    db.insert(schema.scheduleEntries)
      .values({
        id: randomUUID(),
        planId,
        courseId,
        entryType: 'PRACTICE',
        scheduledStart: '2026-11-20T10:00:00Z',
        scheduledEnd: '2026-11-20T11:00:00Z',
        estimatedMinutes: 60,
        status: 'PLANNED',
      })
      .run()

    db.insert(schema.scheduleEntries)
      .values({
        id: randomUUID(),
        planId,
        courseId,
        entryType: 'LESSON',
        scheduledStart: '2026-12-15T14:00:00Z',
        scheduledEnd: '2026-12-15T15:00:00Z',
        estimatedMinutes: 60,
        status: 'PLANNED',
      })
      .run()

    // Query only December
    const entries = availabilityRepo.getScheduleEntries('2026-12-01', '2026-12-31')
    expect(entries).toHaveLength(1)
    expect(entries[0].scheduledStart).toContain('2026-12-15')
  })
})
