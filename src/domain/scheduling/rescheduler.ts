import type {
  AvailabilityRule,
  ReschedulePreview,
  RescheduleStrategy,
  ScheduleEntry,
  ScheduleEntryStatus,
  ScheduleEntryType,
} from '../../shared/types'
import { isStudyDay } from './availability'
import {
  parseIsoDate,
  formatIsoDate,
  addDays,
  formatTimeWithMinutes,
} from './scheduler'

export type { RescheduleStrategy, ReschedulePreview }

export interface RescheduleInput {
  planId: string
  courseId: string
  courseTitle?: string
  targetDate?: string | null
  rules: AvailabilityRule[]
  existingEntries: ScheduleEntry[]
  strategy: RescheduleStrategy
  referenceDate?: string // YYYY-MM-DD, defaults to today
  additionalDailyMinutes?: number // For INCREASE_CAPACITY
  dailyStartTime?: string // HH:mm, default '09:00'
  maxSessionMinutes?: number
}

export interface UnfinishedLessonWork {
  lessonId: string
  lessonTitle: string
  courseId: string
  courseTitle?: string
  entryType: ScheduleEntryType
  remainingMinutes: number
}

/**
 * Pure TypeScript Rescheduling Engine.
 * 1. Preserves completed historical sessions prior to referenceDate.
 * 2. Identifies past missed/partial sessions (planned date < referenceDate and status !== 'COMPLETED').
 * 3. Calculates learning debt (total uncompleted past minutes).
 * 4. Applies strategy:
 *    - AUTO_REALLOCATE: Places missed work into future active study days starting today,
 *      respecting daily available limits.
 *    - EXTEND_DEADLINE: Reallocates into standard capacity and extends targetDate outwards to accommodate.
 *    - INCREASE_CAPACITY: Calculates required extra daily minutes to preserve targetDate,
 *      or applies provided additionalDailyMinutes.
 */
export function rescheduleStudyPlan(input: RescheduleInput): ReschedulePreview {
  const {
    planId,
    courseId,
    courseTitle,
    targetDate,
    rules,
    existingEntries,
    strategy,
    referenceDate,
    additionalDailyMinutes = 0,
    dailyStartTime = '09:00',
    maxSessionMinutes,
  } = input

  const todayStr = referenceDate ?? formatIsoDate(new Date())

  // Separate completed history and pending/missed entries
  const preservedEntries: ScheduleEntry[] = []
  const pastMissedEntries: ScheduleEntry[] = []
  const futureEntries: ScheduleEntry[] = []

  let learningDebtMinutes = 0

  for (const entry of existingEntries) {
    const entryDateStr = entry.scheduledStart.slice(0, 10)
    const isCompleted = entry.status === 'COMPLETED'

    if (entryDateStr < todayStr) {
      if (isCompleted) {
        preservedEntries.push(entry)
      } else {
        pastMissedEntries.push(entry)
        const uncompleted = Math.max(0, entry.estimatedMinutes - (entry.actualMinutes ?? 0))
        learningDebtMinutes += uncompleted
      }
    } else {
      // Today or future
      if (isCompleted) {
        preservedEntries.push(entry)
      } else {
        futureEntries.push(entry)
      }
    }
  }

  const learningDebtHours = Math.round((learningDebtMinutes / 60) * 10) / 10
  const missedSessionsCount = pastMissedEntries.length

  // Build rule map
  const ruleMap = new Map<number, AvailabilityRule>()
  for (const r of rules) {
    ruleMap.set(r.dayOfWeek, { ...r })
  }

  // If strategy is INCREASE_CAPACITY, boost availableMinutes for study days
  let effectiveExtraDailyMinutes = additionalDailyMinutes
  if (strategy === 'INCREASE_CAPACITY' && effectiveExtraDailyMinutes === 0 && targetDate) {
    // Calculate how many active study days exist between today and targetDate
    let studyDaysCount = 0
    let checkDate = parseIsoDate(todayStr)
    const targetObj = parseIsoDate(targetDate)

    while (checkDate <= targetObj) {
      const r = ruleMap.get(checkDate.getDay())
      if (r && isStudyDay(r)) {
        studyDaysCount++
      }
      checkDate = addDays(checkDate, 1)
    }

    if (studyDaysCount > 0) {
      effectiveExtraDailyMinutes = Math.ceil(learningDebtMinutes / studyDaysCount)
    } else {
      effectiveExtraDailyMinutes = 30
    }
  }

  // Work queue to allocate starting from today:
  // Combine unfinished missed entries + future uncompleted entries (ordered)
  const workQueue: UnfinishedLessonWork[] = []

  for (const entry of pastMissedEntries) {
    const uncompleted = Math.max(0, entry.estimatedMinutes - (entry.actualMinutes ?? 0))
    if (uncompleted > 0) {
      workQueue.push({
        lessonId: entry.lessonId ?? '',
        lessonTitle: entry.lessonTitle ?? 'Lesson',
        courseId: entry.courseId || courseId,
        courseTitle: entry.courseTitle || courseTitle,
        entryType: entry.entryType,
        remainingMinutes: uncompleted,
      })
    }
  }

  for (const entry of futureEntries) {
    workQueue.push({
      lessonId: entry.lessonId ?? '',
      lessonTitle: entry.lessonTitle ?? 'Lesson',
      courseId: entry.courseId || courseId,
      courseTitle: entry.courseTitle || courseTitle,
      entryType: entry.entryType,
      remainingMinutes: entry.estimatedMinutes,
    })
  }

  // Allocate starting from today
  const [startHourStr, startMinStr] = dailyStartTime.split(':')
  const defaultDailyStartMinutes =
    (parseInt(startHourStr, 10) || 9) * 60 + (parseInt(startMinStr, 10) || 0)

  let currentDate = parseIsoDate(todayStr)
  let currentDayRule = ruleMap.get(currentDate.getDay())
  let baseCapacity =
    currentDayRule && isStudyDay(currentDayRule) ? currentDayRule.availableMinutes : 0
  let currentDayRemaining =
    baseCapacity > 0 && strategy === 'INCREASE_CAPACITY'
      ? baseCapacity + effectiveExtraDailyMinutes
      : baseCapacity

  let currentDayTimePointer = defaultDailyStartMinutes
  let safetyCounter = 0
  const maxSafetyDays = 3650

  const reallocatedEntries: ScheduleEntry[] = []
  let queueIndex = 0

  while (queueIndex < workQueue.length && safetyCounter < maxSafetyDays) {
    if (currentDayRemaining <= 0) {
      currentDate = addDays(currentDate, 1)
      currentDayRule = ruleMap.get(currentDate.getDay())
      baseCapacity =
        currentDayRule && isStudyDay(currentDayRule) ? currentDayRule.availableMinutes : 0
      currentDayRemaining =
        baseCapacity > 0 && strategy === 'INCREASE_CAPACITY'
          ? baseCapacity + effectiveExtraDailyMinutes
          : baseCapacity
      currentDayTimePointer = defaultDailyStartMinutes
      safetyCounter++
      continue
    }

    const item = workQueue[queueIndex]
    let sessionMinutes = Math.min(item.remainingMinutes, currentDayRemaining)
    if (maxSessionMinutes && maxSessionMinutes > 0) {
      sessionMinutes = Math.min(sessionMinutes, maxSessionMinutes)
    }

    const scheduledStart = formatTimeWithMinutes(currentDate, currentDayTimePointer)
    const scheduledEnd = formatTimeWithMinutes(
      currentDate,
      currentDayTimePointer + sessionMinutes
    )

    reallocatedEntries.push({
      id: `entry-${Date.now()}-${reallocatedEntries.length + 1}`,
      planId,
      courseId: item.courseId,
      courseTitle: item.courseTitle,
      lessonId: item.lessonId,
      lessonTitle: item.lessonTitle,
      taskId: null,
      entryType: item.entryType,
      scheduledStart,
      scheduledEnd,
      estimatedMinutes: sessionMinutes,
      actualMinutes: 0,
      status: 'PLANNED',
    })

    currentDayTimePointer += sessionMinutes
    currentDayRemaining -= sessionMinutes
    item.remainingMinutes -= sessionMinutes

    if (item.remainingMinutes <= 0) {
      queueIndex++
    }
  }

  // Sort updated entries: preserved completed history + freshly scheduled entries
  const allUpdatedEntries = [...preservedEntries, ...reallocatedEntries].sort((a, b) =>
    a.scheduledStart.localeCompare(b.scheduledStart)
  )

  // Determine projected last date
  const lastSessionDateStr =
    reallocatedEntries.length > 0
      ? reallocatedEntries[reallocatedEntries.length - 1].scheduledStart.slice(0, 10)
      : targetDate ?? todayStr

  let newTargetDate = targetDate
  if (strategy === 'EXTEND_DEADLINE') {
    newTargetDate = lastSessionDateStr
  } else if (strategy === 'AUTO_REALLOCATE' && targetDate && lastSessionDateStr > targetDate) {
    newTargetDate = lastSessionDateStr
  }

  let explanation = ''
  if (strategy === 'AUTO_REALLOCATE') {
    explanation = `Recovered ${learningDebtMinutes} mins of missed study across future study days starting from today without exceeding daily limits.`
  } else if (strategy === 'EXTEND_DEADLINE') {
    explanation = `Extended completion deadline to ${newTargetDate} to fit ${learningDebtMinutes} mins of missed study without increasing daily load.`
  } else if (strategy === 'INCREASE_CAPACITY') {
    explanation = `Maintained deadline by adding ${effectiveExtraDailyMinutes} mins of study per day to clear learning debt.`
  }

  return {
    planId,
    strategy,
    learningDebtMinutes,
    learningDebtHours,
    missedSessionsCount,
    reallocatedSessionsCount: reallocatedEntries.length,
    originalTargetDate: targetDate,
    newTargetDate,
    requiredExtraDailyMinutes: effectiveExtraDailyMinutes > 0 ? effectiveExtraDailyMinutes : undefined,
    updatedEntries: allUpdatedEntries,
    explanation,
  }
}
