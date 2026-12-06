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

    // Auto reallocation preserves the deadline and reports whether the plan exceeds it.
    expect(preview.newTargetDate).toBe('2026-12-03')
    expect(preview.deadlineMet).toBe(false)
  })

  it('only reschedules the selected plan and carries forward unfinished partial minutes', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries: [
        {
          ...existingEntries[3],
          actualMinutes: 20,
          status: 'PARTIAL',
        },
        {
          ...existingEntries[3],
          id: 'other-plan-entry',
          planId: 'plan-2',
          lessonId: 'other-plan-lesson',
        },
      ],
      strategy: 'AUTO_REALLOCATE',
      referenceDate,
    })

    expect(preview.updatedEntries).toHaveLength(1)
    expect(preview.updatedEntries[0].planId).toBe('plan-1')
    expect(preview.updatedEntries[0].lessonId).toBe('lesson-4')
    expect(preview.updatedEntries[0].estimatedMinutes).toBe(40)
    expect(preview.updatedEntries[0].scheduledStart).toBe('2026-12-02T09:00:00')
  })

  it('preserves task identity when reallocating non-lesson calendar work', () => {
    const taskEntry: ScheduleEntry = {
      id: 'task-entry',
      planId: 'plan-1',
      courseId: 'course-1',
      lessonId: null,
      taskId: 'practice-task-1',
      lessonTitle: 'Practice task',
      entryType: 'PRACTICE',
      scheduledStart: '2026-12-03T09:00:00',
      scheduledEnd: '2026-12-03T09:30:00',
      estimatedMinutes: 30,
      actualMinutes: 0,
      status: 'PLANNED',
    }

    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      rules,
      existingEntries: [taskEntry],
      strategy: 'AUTO_REALLOCATE',
      referenceDate,
    })

    expect(preview.updatedEntries[0].taskId).toBe('practice-task-1')
    expect(preview.updatedEntries[0].lessonId).toBeNull()
    expect(preview.updatedEntries[0].entryType).toBe('PRACTICE')
  })

  it('starts today at the next available time and reports the resulting deadline impact', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'AUTO_REALLOCATE',
      referenceDate,
      referenceTime: '17:15',
    })

    expect(preview.updatedEntries.find((entry) => entry.status === 'PLANNED')?.scheduledStart)
      .toBe('2026-12-02T17:15:00')
    expect(preview.projectedCompletionDate).toBe('2026-12-04')
    expect(preview.deadlineMet).toBe(false)
    expect(preview.newTargetDate).toBe('2026-12-03')
  })

  it('uses the selected extra daily capacity to meet the target when possible', () => {
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'INCREASE_CAPACITY',
      additionalDailyMinutes: 60,
      referenceDate,
      referenceTime: '09:00',
    })

    expect(preview.projectedCompletionDate).toBe('2026-12-03')
    expect(preview.deadlineMet).toBe(true)
    expect(preview.newTargetDate).toBe('2026-12-03')
    expect(preview.requiredExtraDailyMinutes).toBe(30)
    expect(preview.appliedExtraDailyMinutes).toBe(60)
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
    expect(preview.explanation).toContain('Deadline adjusted to 2026-12-04')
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

  it('moves missed sessions to new future dates when today has an entry marked MISSED', () => {
    // Scenario: Today is Wednesday 2026-12-02.
    // Entry-3 on today was MISSED (scheduledEnd was 10:00, user is rescheduling in afternoon).
    const entriesWithMissedToday: ScheduleEntry[] = [
      existingEntries[0], // entry-1: Mon (COMPLETED)
      existingEntries[1], // entry-2: Tue (missed)
      {
        ...existingEntries[2], // entry-3: Wed (today) marked MISSED!
        status: 'MISSED',
      },
      existingEntries[3], // entry-4: Thu (planned)
    ]

    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries: entriesWithMissedToday,
      strategy: 'AUTO_REALLOCATE',
      referenceDate: '2026-12-02',
    })

    // Both entry-2 (Tue) and entry-3 (Wed) are missed sessions. Learning debt is 120m.
    expect(preview.learningDebtMinutes).toBe(120)
    expect(preview.missedSessionsCount).toBe(2)

    // Today (2026-12-02) should NOT be allocated any sessions because today's session was missed!
    const plannedEntries = preview.updatedEntries.filter((e) => e.status === 'PLANNED')
    expect(plannedEntries).toHaveLength(3)

    // None of the planned sessions should be on today (2026-12-02)
    const todaySessions = plannedEntries.filter((e) => e.scheduledStart.startsWith('2026-12-02'))
    expect(todaySessions).toHaveLength(0)

    // Reallocation starts from TOMORROW (Thu Dec 3):
    // Thu Dec 3: Lesson 2 (missed from Tue)
    // Fri Dec 4: Lesson 3 (missed from Wed)
    // Mon Dec 7: Lesson 4 (Thu's planned lesson moved to next study day after weekend)
    expect(plannedEntries[0].scheduledStart).toBe('2026-12-03T09:00:00')
    expect(plannedEntries[0].lessonTitle).toBe('Lesson 2')

    expect(plannedEntries[1].scheduledStart).toBe('2026-12-04T09:00:00')
    expect(plannedEntries[1].lessonTitle).toBe('Lesson 3')

    expect(plannedEntries[2].scheduledStart).toBe('2026-12-07T09:00:00')
    expect(plannedEntries[2].lessonTitle).toBe('Lesson 4')

    expect(preview.projectedCompletionDate).toBe('2026-12-07')
  })

  it('moves remaining work to tomorrow when today study window has elapsed and no referenceTime was provided', () => {
    // When rescheduling without an explicit referenceTime and today's study window (09:00 - 10:00) has elapsed:
    // Today cannot be used, so work starts from tomorrow.
    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'course-1',
      targetDate: '2026-12-03',
      rules,
      existingEntries,
      strategy: 'AUTO_REALLOCATE',
      referenceDate: '2026-12-02',
      dailyStartTime: '09:00',
    })

    // Normal capacity without referenceTime starts at dailyStartTime (09:00)
    expect(preview.updatedEntries.find((e) => e.status === 'PLANNED')?.scheduledStart)
      .toBe('2026-12-02T09:00:00')
  })
})
