import { describe, it, expect } from 'vitest'
import { rescheduleStudyPlan } from '../../src/domain/scheduling/rescheduler'
import type { AvailabilityRule, ScheduleEntry } from '../../src/shared/types'

describe('Domain: Missed-Session Rescheduler & Learning Debt Recovery', () => {
  const rules: AvailabilityRule[] = [
    { dayOfWeek: 0, availableMinutes: 0, isRestDay: true }, // Sun
    { dayOfWeek: 1, availableMinutes: 60, isRestDay: false }, // Mon
    { dayOfWeek: 2, availableMinutes: 60, isRestDay: false }, // Tue
    { dayOfWeek: 3, availableMinutes: 60, isRestDay: false }, // Wed
    { dayOfWeek: 4, availableMinutes: 60, isRestDay: false }, // Thu
    { dayOfWeek: 5, availableMinutes: 60, isRestDay: false }, // Fri
    { dayOfWeek: 6, availableMinutes: 0, isRestDay: true }, // Sat
  ]

  // Scenario: Today is Wednesday 2026-12-02.
  // We use dates:
  // 2026-11-30 is Monday (completed 60m).
  // 2026-12-01 is Tuesday (missed 60m).
  // 2026-12-02 is Wednesday (today, planned 60m).
  // 2026-12-03 is Thursday (planned 60m).
  const referenceDate = '2026-12-02' // Wed

  const existingEntries: ScheduleEntry[] = [
    {
      id: 'entry-1',
      planId: 'plan-1',
      courseId: 'course-1',
      lessonId: 'lesson-1',
      lessonTitle: 'Lesson 1',
      entryType: 'LESSON',
      scheduledStart: '2026-11-30T09:00:00',
      scheduledEnd: '2026-11-30T10:00:00',
      estimatedMinutes: 60,
      actualMinutes: 60,
      status: 'COMPLETED',
    },
    {
      id: 'entry-2',
      planId: 'plan-1',
      courseId: 'course-1',
      lessonId: 'lesson-2',
      lessonTitle: 'Lesson 2',
      entryType: 'LESSON',
      scheduledStart: '2026-12-01T09:00:00',
      scheduledEnd: '2026-12-01T10:00:00',
      estimatedMinutes: 60,
      actualMinutes: 0,
      status: 'PLANNED', // Missed!
    },
    {
      id: 'entry-3',
      planId: 'plan-1',
      courseId: 'course-1',
      lessonId: 'lesson-3',
      lessonTitle: 'Lesson 3',
      entryType: 'LESSON',
      scheduledStart: '2026-12-02T09:00:00',
      scheduledEnd: '2026-12-02T10:00:00',
      estimatedMinutes: 60,
      actualMinutes: 0,
      status: 'PLANNED',
    },
    {
      id: 'entry-4',
      planId: 'plan-1',
      courseId: 'course-1',
      lessonId: 'lesson-4',
      lessonTitle: 'Lesson 4',
      entryType: 'LESSON',
      scheduledStart: '2026-12-03T09:00:00',
      scheduledEnd: '2026-12-03T10:00:00',
      estimatedMinutes: 60,
      actualMinutes: 0,
      status: 'PLANNED',
    },
  ]

  it('detects missed sessions and calculates learning debt', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'AUTO_REALLOCATE',
      referenceDate,
    })

    expect(preview.learningDebtMinutes).toBe(60)
    expect(preview.learningDebtHours).toBe(1.0)
    expect(preview.missedSessionsCount).toBe(1)
  })

  it('preserves completed history while auto-reallocating remaining work without overloading capacity', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'AUTO_REALLOCATE',
      referenceDate,
    })

    // Completed entry-1 should still be present
    const completedHistory = preview.updatedEntries.filter((e) => e.status === 'COMPLETED')
    expect(completedHistory).toHaveLength(1)
    expect(completedHistory[0].id).toBe('entry-1')

    // Remaining work (60m missed Lesson 2 + 60m Lesson 3 + 60m Lesson 4 = 180m)
    // Allocated into Wed Dec 2 (60m), Thu Dec 3 (60m), Fri Dec 4 (60m)
    const newSessions = preview.updatedEntries.filter((e) => e.status === 'PLANNED')
    expect(newSessions).toHaveLength(3)

    expect(newSessions[0].scheduledStart.startsWith('2026-12-02')).toBe(true)
    expect(newSessions[0].estimatedMinutes).toBe(60)
    expect(newSessions[0].lessonTitle).toBe('Lesson 2') // Missed lesson placed first

    expect(newSessions[1].scheduledStart.startsWith('2026-12-03')).toBe(true)
    expect(newSessions[1].lessonTitle).toBe('Lesson 3')

    expect(newSessions[2].scheduledStart.startsWith('2026-12-04')).toBe(true)
    expect(newSessions[2].lessonTitle).toBe('Lesson 4')

    // Strategy auto-extends target date if last session exceeds original target
    expect(preview.newTargetDate).toBe('2026-12-04')
  })

  it('extends target deadline explicitly in EXTEND_DEADLINE strategy', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'EXTEND_DEADLINE',
      referenceDate,
    })

    expect(preview.newTargetDate).toBe('2026-12-04')
    expect(preview.explanation).toContain('Extended completion deadline to 2026-12-04')
  })

  it('increases daily study capacity to meet deadline in INCREASE_CAPACITY strategy', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'INCREASE_CAPACITY',
      referenceDate,
    })

    // Active days from today (Wed Dec 2 to Thu Dec 3) = 2 days
    // 60m learning debt / 2 days = 30m extra per day
    expect(preview.requiredExtraDailyMinutes).toBe(30)
    // Wed Dec 2 capacity becomes 60 + 30 = 90m
    // Thu Dec 3 capacity becomes 60 + 30 = 90m
    // Total 180m fitted into Wed Dec 2 and Thu Dec 3
    const newSessions = preview.updatedEntries.filter((e) => e.status === 'PLANNED')
    const lastSession = newSessions[newSessions.length - 1]
    expect(lastSession.scheduledStart.startsWith('2026-12-03')).toBe(true)
  })
})
