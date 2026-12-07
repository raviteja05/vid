import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { runMigrations } from '../../src/main/database/migrator'
import { courses, courseSections, courseFiles, lessons, learningPlans, scheduleEntries } from '../../src/infrastructure/repositories/schema'
import { ScheduleRepository } from '../../src/infrastructure/repositories/scheduleRepository'
import { AvailabilityRepository } from '../../src/infrastructure/repositories/availabilityRepository'
import {
  analyzeFeasibility,
  generateSchedule,
  calculateScheduleStatus,
  type SchedulableLesson,
} from '../../src/domain/scheduling/scheduler'
import { rescheduleStudyPlan } from '../../src/domain/scheduling/rescheduler'
import type { AvailabilityRule, ScheduleEntry } from '../../src/shared/types'
import { randomUUID } from 'crypto'

const standardRules: AvailabilityRule[] = [
  { dayOfWeek: 1, availableMinutes: 60, isRestDay: false }, // Mon 60m
  { dayOfWeek: 2, availableMinutes: 60, isRestDay: false }, // Tue 60m
  { dayOfWeek: 3, availableMinutes: 60, isRestDay: false }, // Wed 60m
  { dayOfWeek: 4, availableMinutes: 60, isRestDay: false }, // Thu 60m
  { dayOfWeek: 5, availableMinutes: 60, isRestDay: false }, // Fri 60m
  { dayOfWeek: 6, availableMinutes: 0, isRestDay: true },   // Sat Rest
  { dayOfWeek: 0, availableMinutes: 0, isRestDay: true },   // Sun Rest
]

describe('Phase 18: Book Calendar Scheduling & Unified Study Plans', () => {
  describe('Feasibility Analysis for Book Courses', () => {
    it('calculates total pages, reading pace in pages/day, and feasible projection', () => {
      // 3 book chapters: 15 pages (30m), 20 pages (40m), 25 pages (50m) = 60 pages total (120m / 2 hours)
      const bookLessons: SchedulableLesson[] = [
        {
          id: 'ch-1',
          courseId: 'book-1',
          title: 'Chapter 1: Foundations',
          durationSeconds: 15 * 120, // 30m
          sortOrder: 1,
          courseType: 'BOOK',
          startPage: 1,
          endPage: 15,
          pageCount: 15,
        },
        {
          id: 'ch-2',
          courseId: 'book-1',
          title: 'Chapter 2: Deep Dive',
          durationSeconds: 20 * 120, // 40m
          sortOrder: 2,
          courseType: 'BOOK',
          startPage: 16,
          endPage: 35,
          pageCount: 20,
        },
        {
          id: 'ch-3',
          courseId: 'book-1',
          title: 'Chapter 3: Advanced Concepts',
          durationSeconds: 25 * 120, // 50m
          sortOrder: 3,
          courseType: 'BOOK',
          startPage: 36,
          endPage: 60,
          pageCount: 25,
        },
      ]

      // Start Mon 2026-12-07, Target Wed 2026-12-09 (Mon 60 + Tue 60 + Wed 60 = 180m capacity, 3 study days)
      const report = analyzeFeasibility({
        lessons: bookLessons,
        rules: standardRules,
        startDate: '2026-12-07',
        targetDate: '2026-12-09',
      })

      expect(report.isFeasible).toBe(true)
      expect(report.totalRequiredMinutes).toBe(120)
      expect(report.totalRequiredHours).toBe(2)
      expect(report.totalPages).toBe(60)
      // 60 pages / 3 study days = 20 pages/day
      expect(report.dailyPacePagesNeeded).toBe(20)
      expect(report.dailyPaceMinutesNeeded).toBe(40)
      expect(report.explanation).toContain('60 pages')
      expect(report.explanation).toContain('~20 pages/study day')
      // Mon 60m + Tue 60m = 120m -> finishes on Tue 2026-12-08
      expect(report.projectedCompletionDate).toBe('2026-12-08')
    })

    it('detects impossible reading deadlines with page shortfall explanation', () => {
      // 5 chapters of 30 pages each (60m each) = 150 pages, 300m (5 hours)
      const bookLessons: SchedulableLesson[] = Array.from({ length: 5 }, (_, i) => ({
        id: `ch-${i + 1}`,
        courseId: 'book-large',
        title: `Chapter ${i + 1}`,
        durationSeconds: 30 * 120, // 60m
        sortOrder: i + 1,
        courseType: 'BOOK',
        startPage: i * 30 + 1,
        endPage: (i + 1) * 30,
        pageCount: 30,
      }))

      // Target is Tuesday 2026-12-08 (capacity = Mon 60 + Tue 60 = 120m)
      const report = analyzeFeasibility({
        lessons: bookLessons,
        rules: standardRules,
        startDate: '2026-12-07',
        targetDate: '2026-12-08',
      })

      expect(report.isFeasible).toBe(false)
      expect(report.totalPages).toBe(150)
      expect(report.shortfallMinutes).toBe(180) // 300 - 120 = 180m
      expect(report.shortfallHours).toBe(3.0)
      expect(report.explanation).toContain('Deadline warning')
      expect(report.explanation).toContain('150 pages')
      // Mon 60, Tue 60, Wed 60, Thu 60, Fri 60 = 300m -> finishes Friday 2026-12-11
      expect(report.projectedCompletionDate).toBe('2026-12-11')
    })
  })

  describe('Deterministic Book Schedule Generation', () => {
    it('schedules book chapters with page numbers and handles split chapters across sessions', () => {
      // Chapter 1: 20 pages (40m), Chapter 2: 30 pages (60m)
      const bookLessons: SchedulableLesson[] = [
        {
          id: 'ch-1',
          courseId: 'b1',
          title: 'Chapter 1: Intro',
          durationSeconds: 40 * 60, // 40m
          sortOrder: 1,
          courseType: 'BOOK',
          startPage: 1,
          endPage: 20,
          pageCount: 20,
        },
        {
          id: 'ch-2',
          courseId: 'b1',
          title: 'Chapter 2: Core Patterns',
          durationSeconds: 60 * 60, // 60m
          sortOrder: 2,
          courseType: 'BOOK',
          startPage: 21,
          endPage: 50,
          pageCount: 30,
        },
      ]

      // Mon 2026-12-07 has 60m capacity:
      // Chapter 1 (40m) fits completely: p. 1-20. Remaining capacity = 20m.
      // Chapter 2 (60m) is split:
      // Part 1 gets 20m on Mon (proportional pages: 20m/60m * 30 pages = 10 pages -> p. 21-30).
      // Part 2 gets remaining 40m on Tue 2026-12-08 (p. 31-50).
      const result = generateSchedule({
        courseId: 'b1',
        courseTitle: 'The Pragmatic Programmer',
        courseType: 'BOOK',
        planTitle: 'Pragmatic Reading Plan',
        lessons: bookLessons,
        rules: standardRules,
        startDate: '2026-12-07',
      })

      expect(result.entries).toHaveLength(3)

      // Entry 1: Chapter 1 on Mon
      expect(result.entries[0].courseType).toBe('BOOK')
      expect(result.entries[0].lessonId).toBe('ch-1')
      expect(result.entries[0].startPage).toBe(1)
      expect(result.entries[0].endPage).toBe(20)
      expect(result.entries[0].pageCount).toBe(20)
      expect(result.entries[0].estimatedMinutes).toBe(40)
      expect(result.entries[0].scheduledStart).toBe('2026-12-07T09:00:00')
      expect(result.entries[0].scheduledEnd).toBe('2026-12-07T09:40:00')

      // Entry 2: Chapter 2 Part 1 on Mon
      expect(result.entries[1].courseType).toBe('BOOK')
      expect(result.entries[1].lessonId).toBe('ch-2')
      expect(result.entries[1].sessionPart).toBe(1)
      expect(result.entries[1].startPage).toBe(21)
      expect(result.entries[1].endPage).toBe(30)
      expect(result.entries[1].pageCount).toBe(10)
      expect(result.entries[1].estimatedMinutes).toBe(20)
      expect(result.entries[1].scheduledStart).toBe('2026-12-07T09:40:00')
      expect(result.entries[1].scheduledEnd).toBe('2026-12-07T10:00:00')

      // Entry 3: Chapter 2 Part 2 on Tue
      expect(result.entries[2].courseType).toBe('BOOK')
      expect(result.entries[2].lessonId).toBe('ch-2')
      expect(result.entries[2].sessionPart).toBe(2)
      expect(result.entries[2].startPage).toBe(31)
      expect(result.entries[2].endPage).toBe(50)
      expect(result.entries[2].pageCount).toBe(20)
      expect(result.entries[2].estimatedMinutes).toBe(40)
      expect(result.entries[2].scheduledStart).toBe('2026-12-08T09:00:00')
      expect(result.entries[2].scheduledEnd).toBe('2026-12-08T09:40:00')
    })
  })

  describe('Reallocating Missed Reading Sessions', () => {
    it('preserves completed reading sessions and reallocates missed chapter pages', () => {
      // Scenario: Today is Wednesday 2026-12-09
      // Monday 2026-12-07: Read Chapter 1 (p. 1-20) -> COMPLETED
      // Tuesday 2026-12-08: Chapter 2 (p. 21-40) -> MISSED
      // Wednesday 2026-12-09: Chapter 3 (p. 41-60) -> PLANNED
      const existingEntries: ScheduleEntry[] = [
        {
          id: 'ent-1',
          planId: 'plan-book',
          courseId: 'book-1',
          courseTitle: 'Design Patterns',
          courseType: 'BOOK',
          lessonId: 'ch-1',
          lessonTitle: 'Chapter 1: Creational',
          startPage: 1,
          endPage: 20,
          pageCount: 20,
          entryType: 'LESSON',
          scheduledStart: '2026-12-07T09:00:00',
          scheduledEnd: '2026-12-07T10:00:00',
          estimatedMinutes: 60,
          actualMinutes: 60,
          status: 'COMPLETED',
        },
        {
          id: 'ent-2',
          planId: 'plan-book',
          courseId: 'book-1',
          courseTitle: 'Design Patterns',
          courseType: 'BOOK',
          lessonId: 'ch-2',
          lessonTitle: 'Chapter 2: Structural',
          startPage: 21,
          endPage: 40,
          pageCount: 20,
          entryType: 'LESSON',
          scheduledStart: '2026-12-08T09:00:00',
          scheduledEnd: '2026-12-08T10:00:00',
          estimatedMinutes: 60,
          actualMinutes: 0,
          status: 'MISSED',
        },
        {
          id: 'ent-3',
          planId: 'plan-book',
          courseId: 'book-1',
          courseTitle: 'Design Patterns',
          courseType: 'BOOK',
          lessonId: 'ch-3',
          lessonTitle: 'Chapter 3: Behavioral',
          startPage: 41,
          endPage: 60,
          pageCount: 20,
          entryType: 'LESSON',
          scheduledStart: '2026-12-09T09:00:00',
          scheduledEnd: '2026-12-09T10:00:00',
          estimatedMinutes: 60,
          actualMinutes: 0,
          status: 'PLANNED',
        },
      ]

      const preview = rescheduleStudyPlan({
        planId: 'plan-book',
        courseId: 'book-1',
        courseTitle: 'Design Patterns',
        courseType: 'BOOK',
        targetDate: '2026-12-10',
        rules: standardRules,
        existingEntries,
        strategy: 'AUTO_REALLOCATE',
        referenceDate: '2026-12-09',
        referenceTime: '08:00',
      })

      expect(preview.learningDebtMinutes).toBe(60)
      expect(preview.learningDebtHours).toBe(1.0)
      expect(preview.missedSessionsCount).toBe(1)
      expect(preview.reallocatedSessionsCount).toBe(2)

      // Verified updated entries preserve completed chapter 1 and reallocate chapters 2 and 3 with pages
      const updated = preview.updatedEntries
      expect(updated[0].status).toBe('COMPLETED')
      expect(updated[0].startPage).toBe(1)
      expect(updated[0].endPage).toBe(20)

      // Reallocated chapter 2 placed on Wednesday 2026-12-09
      expect(updated[1].courseType).toBe('BOOK')
      expect(updated[1].lessonId).toBe('ch-2')
      expect(updated[1].startPage).toBe(21)
      expect(updated[1].endPage).toBe(40)
      expect(updated[1].scheduledStart).toBe('2026-12-09T09:00:00')

      // Reallocated chapter 3 placed on Thursday 2026-12-10
      expect(updated[2].courseType).toBe('BOOK')
      expect(updated[2].lessonId).toBe('ch-3')
      expect(updated[2].startPage).toBe(41)
      expect(updated[2].endPage).toBe(60)
      expect(updated[2].scheduledStart).toBe('2026-12-10T09:00:00')
      expect(preview.deadlineMet).toBe(true)
    })
  })

  describe('Database Persistence & Repository Integration for Books', () => {
    let sqlite: Database.Database
    let scheduleRepo: ScheduleRepository
    let availabilityRepo: AvailabilityRepository
    const bookCourseId = randomUUID()
    const sectionId = randomUUID()
    const fileId = randomUUID()
    const chapter1Id = randomUUID()
    const chapter2Id = randomUUID()

    beforeEach(() => {
      sqlite = new Database(':memory:')
      sqlite.pragma('foreign_keys = ON')
      runMigrations(sqlite)
      const db = drizzle(sqlite)
      scheduleRepo = new ScheduleRepository(db)
      availabilityRepo = new AvailabilityRepository(db)

      // Seed book course
      db.insert(courses)
        .values({
          id: bookCourseId,
          title: 'Clean Code',
          rootPath: 'C:\\Books\\clean_code.pdf',
          courseType: 'BOOK',
          totalDurationSeconds: 12000,
          totalLessons: 2,
          completedLessons: 0,
          status: 'READY',
        })
        .run()

      db.insert(courseSections)
        .values({
          id: sectionId,
          courseId: bookCourseId,
          name: 'Chapters',
          relativePath: 'Chapters',
          sortOrder: 1,
        })
        .run()

      db.insert(courseFiles)
        .values({
          id: fileId,
          courseId: bookCourseId,
          sectionId,
          relativePath: 'clean_code.pdf',
          fileName: 'clean_code.pdf',
          fileType: 'DOCUMENT',
          fileSize: 1048576,
          modifiedAt: new Date().toISOString(),
        })
        .run()

      db.insert(lessons)
        .values({
          id: chapter1Id,
          courseId: bookCourseId,
          sectionId,
          fileId,
          title: 'Meaningful Names',
          relativePath: 'clean_code.pdf',
          fileFormat: 'pdf',
          durationSeconds: 3600,
          sortOrder: 1,
          startPage: 1,
          endPage: 30,
          pageCount: 30,
        })
        .run()

      db.insert(lessons)
        .values({
          id: chapter2Id,
          courseId: bookCourseId,
          sectionId,
          fileId,
          title: 'Functions',
          relativePath: 'clean_code.pdf',
          fileFormat: 'pdf',
          durationSeconds: 3600,
          sortOrder: 2,
          startPage: 31,
          endPage: 60,
          pageCount: 30,
        })
        .run()
    })

    afterEach(() => {
      sqlite.close()
    })

    it('persists book study plan and retrieves schedule entries with bookType and page metadata', () => {
      const saved = scheduleRepo.saveSchedulePlan(
        {
          title: 'Clean Code Reading Plan',
          startDate: '2026-12-07',
          targetDate: '2026-12-25',
          status: 'ACTIVE',
        },
        [
          {
            courseId: bookCourseId,
            courseTitle: 'Clean Code',
            courseType: 'BOOK',
            lessonId: chapter1Id,
            lessonTitle: 'Meaningful Names',
            startPage: 1,
            endPage: 30,
            pageCount: 30,
            entryType: 'LESSON',
            scheduledStart: '2026-12-07T09:00:00',
            scheduledEnd: '2026-12-07T10:00:00',
            estimatedMinutes: 60,
            actualMinutes: 0,
            status: 'PLANNED',
          },
          {
            courseId: bookCourseId,
            courseTitle: 'Clean Code',
            courseType: 'BOOK',
            lessonId: chapter2Id,
            lessonTitle: 'Functions',
            startPage: 31,
            endPage: 60,
            pageCount: 30,
            entryType: 'LESSON',
            scheduledStart: '2026-12-08T09:00:00',
            scheduledEnd: '2026-12-08T10:00:00',
            estimatedMinutes: 60,
            actualMinutes: 0,
            status: 'PLANNED',
          },
        ]
      )

      expect(saved.plan.courseType).toBe('BOOK')
      expect(saved.entries).toHaveLength(2)

      // Query active plan
      const activePlan = scheduleRepo.getActivePlan()
      expect(activePlan).not.toBeNull()
      expect(activePlan?.title).toBe('Clean Code Reading Plan')
      expect(activePlan?.courseType).toBe('BOOK')

      // Query schedule entries via AvailabilityRepository
      const entries = availabilityRepo.getScheduleEntries()
      expect(entries).toHaveLength(2)
      expect(entries[0].courseType).toBe('BOOK')
      expect(entries[0].startPage).toBe(1)
      expect(entries[0].endPage).toBe(30)
      expect(entries[0].pageCount).toBe(30)

      expect(entries[1].courseType).toBe('BOOK')
      expect(entries[1].startPage).toBe(31)
      expect(entries[1].endPage).toBe(60)
      expect(entries[1].pageCount).toBe(30)

      // Query plan status
      const planStatusBeforeStart = scheduleRepo.getPlanStatus(saved.plan.id, '2026-12-06')
      expect(planStatusBeforeStart).not.toBeNull()
      expect(planStatusBeforeStart?.courseType).toBe('BOOK')
      expect(planStatusBeforeStart?.status).toBe('ON_TRACK')

      // Without completed reading, past scheduled sessions accumulate debt
      const planStatusAfterScheduled = scheduleRepo.getPlanStatus(saved.plan.id, '2026-12-09')
      expect(planStatusAfterScheduled?.status).toBe('BEHIND')
      expect(planStatusAfterScheduled?.learningDebtMinutes).toBe(120)
    })
  })
})
