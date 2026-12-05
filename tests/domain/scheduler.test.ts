import { describe, it, expect } from 'vitest'
import {
  analyzeFeasibility,
  generateSchedule,
  calculateScheduleStatus,
  calculateLessonEstimatedMinutes,
  parseIsoDate,
  formatIsoDate,
  addDays,
  type SchedulableLesson,
} from '../../src/domain/scheduling/scheduler'
import type { AvailabilityRule } from '../../src/shared/types'

const standardRules: AvailabilityRule[] = [
  { dayOfWeek: 1, availableMinutes: 60, isRestDay: false }, // Mon 60m
  { dayOfWeek: 2, availableMinutes: 90, isRestDay: false }, // Tue 90m
  { dayOfWeek: 3, availableMinutes: 60, isRestDay: false }, // Wed 60m
  { dayOfWeek: 4, availableMinutes: 90, isRestDay: false }, // Thu 90m
  { dayOfWeek: 5, availableMinutes: 60, isRestDay: false }, // Fri 60m
  { dayOfWeek: 6, availableMinutes: 180, isRestDay: false }, // Sat 180m
  { dayOfWeek: 0, availableMinutes: 0, isRestDay: true }, // Sun Rest day
]

describe('Scheduler Domain - Feasibility Analysis', () => {
  it('calculates lesson estimated minutes with and without buffer', () => {
    // 120s = 2m
    expect(calculateLessonEstimatedMinutes(120, 0)).toBe(2)
    // 120s = 2m with 50% buffer = 3m
    expect(calculateLessonEstimatedMinutes(120, 50)).toBe(3)
    // 0s duration defaults to minimum 1m
    expect(calculateLessonEstimatedMinutes(0, 0)).toBe(1)
  })

  it('determines feasible schedule when capacity meets required minutes', () => {
    // 3 lessons of 30m each = 90m total
    const lessons: SchedulableLesson[] = [
      { id: 'l1', courseId: 'c1', title: 'Lesson 1', durationSeconds: 1800, sortOrder: 1 },
      { id: 'l2', courseId: 'c1', title: 'Lesson 2', durationSeconds: 1800, sortOrder: 2 },
      { id: 'l3', courseId: 'c1', title: 'Lesson 3', durationSeconds: 1800, sortOrder: 3 },
    ]

    // Monday 2026-12-07 to Wednesday 2026-12-09 (Mon 60 + Tue 90 + Wed 60 = 210m capacity)
    const result = analyzeFeasibility({
      lessons,
      rules: standardRules,
      startDate: '2026-12-07',
      targetDate: '2026-12-09',
    })

    expect(result.isFeasible).toBe(true)
    expect(result.totalRequiredMinutes).toBe(90)
    expect(result.shortfallMinutes).toBe(0)
    expect(result.availableCapacityMinutes).toBe(210)
    expect(result.projectedCompletionDate).toBe('2026-12-08') // finishes on Tue (60 + 30 = 90)
  })

  it('detects impossible deadline with shortfall calculation and realistic projected date', () => {
    // 4 lessons of 60m each = 240m total (4.0 hrs)
    const lessons: SchedulableLesson[] = [
      { id: 'l1', courseId: 'c1', title: 'Lesson 1', durationSeconds: 3600, sortOrder: 1 },
      { id: 'l2', courseId: 'c1', title: 'Lesson 2', durationSeconds: 3600, sortOrder: 2 },
      { id: 'l3', courseId: 'c1', title: 'Lesson 3', durationSeconds: 3600, sortOrder: 3 },
      { id: 'l4', courseId: 'c1', title: 'Lesson 4', durationSeconds: 3600, sortOrder: 4 },
    ]

    // Target is Tuesday 2026-12-08 (capacity = Mon 60 + Tue 90 = 150m)
    // Shortfall = 240 - 150 = 90m (1.5 hrs)
    const result = analyzeFeasibility({
      lessons,
      rules: standardRules,
      startDate: '2026-12-07',
      targetDate: '2026-12-08',
    })

    expect(result.isFeasible).toBe(false)
    expect(result.totalRequiredMinutes).toBe(240)
    expect(result.availableCapacityMinutes).toBe(150)
    expect(result.shortfallMinutes).toBe(90)
    expect(result.shortfallHours).toBe(1.5)
    // Mon 60 + Tue 90 + Wed 60 + Thu 90 = 300m -> finishes on Thu 2026-12-10
    expect(result.projectedCompletionDate).toBe('2026-12-10')
    expect(result.explanation).toContain('Deadline warning')
  })

  it('handles target date omission by projecting realistic completion date', () => {
    const lessons: SchedulableLesson[] = [
      { id: 'l1', courseId: 'c1', title: 'Lesson 1', durationSeconds: 3600, sortOrder: 1 },
      { id: 'l2', courseId: 'c1', title: 'Lesson 2', durationSeconds: 3600, sortOrder: 2 },
    ]

    const result = analyzeFeasibility({
      lessons,
      rules: standardRules,
      startDate: '2026-12-07',
    })

    expect(result.isFeasible).toBe(true)
    expect(result.totalRequiredMinutes).toBe(120)
    expect(result.projectedCompletionDate).toBe('2026-12-08')
  })
})

describe('Scheduler Domain - Deterministic Schedule Generation', () => {
  it('allocates lessons sequentially across study days without exceeding capacity', () => {
    const lessons: SchedulableLesson[] = [
      { id: 'l1', courseId: 'c1', title: 'Lesson 1', durationSeconds: 2700, sortOrder: 1 }, // 45m
      { id: 'l2', courseId: 'c1', title: 'Lesson 2', durationSeconds: 1800, sortOrder: 2 }, // 30m
      { id: 'l3', courseId: 'c1', title: 'Lesson 3', durationSeconds: 2700, sortOrder: 3 }, // 45m
    ]

    // Mon 2026-12-07 has 60m capacity:
    // Lesson 1 (45m) fits. Remaining capacity: 15m.
    // Lesson 2 (30m): 15m placed on Mon, 15m placed on Tue.
    // Tue 2026-12-08 has 90m capacity:
    // Lesson 2 part 2 (15m) placed. Remaining: 75m.
    // Lesson 3 (45m) placed.
    const result = generateSchedule({
      courseId: 'c1',
      courseTitle: 'TypeScript Deep Dive',
      lessons,
      rules: standardRules,
      startDate: '2026-12-07',
    })

    expect(result.entries.length).toBe(4) // l1, l2 (part 1), l2 (part 2), l3

    const monEntries = result.entries.filter((e) => e.scheduledStart.startsWith('2026-12-07'))
    const tueEntries = result.entries.filter((e) => e.scheduledStart.startsWith('2026-12-08'))

    const monMinutes = monEntries.reduce((sum, e) => sum + e.estimatedMinutes, 0)
    const tueMinutes = tueEntries.reduce((sum, e) => sum + e.estimatedMinutes, 0)

    expect(monMinutes).toBe(60) // Exactly matches Mon available minutes
    expect(tueMinutes).toBe(60) // 15m + 45m <= 90m Tue capacity

    // Verify time range formatting
    expect(monEntries[0].scheduledStart).toBe('2026-12-07T09:00:00')
    expect(monEntries[0].scheduledEnd).toBe('2026-12-07T09:45:00')
    expect(monEntries[1].scheduledStart).toBe('2026-12-07T09:45:00')
    expect(monEntries[1].scheduledEnd).toBe('2026-12-07T10:00:00')
  })

  it('skips designated rest days and days with zero minutes', () => {
    // Saturday 2026-12-12 is 180m, Sunday 2026-12-13 is rest day (0m), Monday 2026-12-14 is 60m
    const lessons: SchedulableLesson[] = [
      { id: 'l1', courseId: 'c1', title: 'Sat Lesson', durationSeconds: 7200, sortOrder: 1 }, // 120m
      { id: 'l2', courseId: 'c1', title: 'Next Lesson', durationSeconds: 7200, sortOrder: 2 }, // 120m
    ]

    const result = generateSchedule({
      courseId: 'c1',
      lessons,
      rules: standardRules,
      startDate: '2026-12-12', // Saturday
    })

    // Sunday (2026-12-13) should have zero entries
    const sunEntries = result.entries.filter((e) => e.scheduledStart.startsWith('2026-12-13'))
    expect(sunEntries.length).toBe(0)

    // Remainder should roll over to Monday 2026-12-14
    const monEntries = result.entries.filter((e) => e.scheduledStart.startsWith('2026-12-14'))
    expect(monEntries.length).toBeGreaterThan(0)
  })

  it('enforces maxSessionMinutes constraint', () => {
    const lessons: SchedulableLesson[] = [
      { id: 'l1', courseId: 'c1', title: 'Long Lesson', durationSeconds: 7200, sortOrder: 1 }, // 120m
    ]

    // Saturday 180m capacity, but maxSessionMinutes = 60m
    const result = generateSchedule({
      courseId: 'c1',
      lessons,
      rules: standardRules,
      startDate: '2026-12-12', // Sat
      maxSessionMinutes: 60,
    })

    // Should create two 60-minute sessions on Saturday
    const satEntries = result.entries.filter((e) => e.scheduledStart.startsWith('2026-12-12'))
    expect(satEntries.length).toBe(2)
    expect(satEntries[0].estimatedMinutes).toBe(60)
    expect(satEntries[1].estimatedMinutes).toBe(60)
  })
})

describe('Scheduler Domain - Ahead/Behind & Learning Debt Analysis', () => {
  it('reports ON_TRACK when completed minutes match planned minutes to date', () => {
    const status = calculateScheduleStatus({
      planId: 'p1',
      planTitle: 'Test Plan',
      startDate: '2026-12-01',
      targetDate: '2026-12-10',
      referenceDate: '2026-12-05',
      entries: [
        { scheduledStart: '2026-12-02T09:00:00', estimatedMinutes: 60, status: 'COMPLETED' },
        { scheduledStart: '2026-12-04T09:00:00', estimatedMinutes: 60, status: 'COMPLETED' },
        { scheduledStart: '2026-12-08T09:00:00', estimatedMinutes: 60, status: 'PLANNED' },
      ],
    })

    expect(status.status).toBe('ON_TRACK')
    expect(status.plannedMinutesToDate).toBe(120)
    expect(status.completedMinutesToDate).toBe(120)
    expect(status.varianceMinutes).toBe(0)
    expect(status.learningDebtMinutes).toBe(0)
  })

  it('reports AHEAD when more minutes are completed than planned to date', () => {
    const status = calculateScheduleStatus({
      planId: 'p1',
      planTitle: 'Test Plan',
      startDate: '2026-12-01',
      referenceDate: '2026-12-03',
      entries: [
        { scheduledStart: '2026-12-02T09:00:00', estimatedMinutes: 60, status: 'COMPLETED' },
        // User finished future session ahead of time
        { scheduledStart: '2026-12-05T09:00:00', estimatedMinutes: 45, status: 'COMPLETED' },
      ],
    })

    expect(status.status).toBe('AHEAD')
    expect(status.varianceMinutes).toBe(45)
    expect(status.learningDebtMinutes).toBe(0)
  })

  it('reports BEHIND and computes learningDebtMinutes for missed past sessions', () => {
    // Reference date is Dec 05. Dec 02 (60m) was completed, Dec 03 (45m) and Dec 04 (60m) were missed.
    const status = calculateScheduleStatus({
      planId: 'p1',
      planTitle: 'Test Plan',
      startDate: '2026-12-01',
      referenceDate: '2026-12-05',
      entries: [
        { scheduledStart: '2026-12-02T09:00:00', estimatedMinutes: 60, status: 'COMPLETED' },
        { scheduledStart: '2026-12-03T09:00:00', estimatedMinutes: 45, status: 'PLANNED' },
        { scheduledStart: '2026-12-04T09:00:00', estimatedMinutes: 60, status: 'PLANNED' },
        { scheduledStart: '2026-12-07T09:00:00', estimatedMinutes: 60, status: 'PLANNED' }, // future
      ],
    })

    expect(status.status).toBe('BEHIND')
    expect(status.plannedMinutesToDate).toBe(165) // 60 + 45 + 60
    expect(status.completedMinutesToDate).toBe(60)
    expect(status.varianceMinutes).toBe(-105)
    // Past uncompleted: Dec 03 (45m) + Dec 04 (60m) = 105m debt
    expect(status.learningDebtMinutes).toBe(105)
    expect(status.learningDebtHours).toBe(1.8) // 105 / 60 = 1.75 -> rounded to 1.8
  })

  it('recognizes completed lessons through completedLessonIds set', () => {
    const status = calculateScheduleStatus({
      planId: 'p1',
      planTitle: 'Test Plan',
      startDate: '2026-12-01',
      referenceDate: '2026-12-03',
      completedLessonIds: new Set(['lesson-abc']),
      entries: [
        {
          scheduledStart: '2026-12-02T09:00:00',
          estimatedMinutes: 50,
          status: 'PLANNED', // Status says planned, but progress table indicates lesson is completed
          lessonId: 'lesson-abc',
        },
      ],
    })

    expect(status.status).toBe('ON_TRACK')
    expect(status.completedMinutesToDate).toBe(50)
    expect(status.learningDebtMinutes).toBe(0)
  })
})
