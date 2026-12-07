import type {
  AvailabilityRule,
  CourseType,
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
  courseType?: CourseType
  targetDate?: string | null
  rules: AvailabilityRule[]
  existingEntries: ScheduleEntry[]
  strategy: RescheduleStrategy
  referenceDate?: string // YYYY-MM-DD, defaults to today
  referenceTime?: string // HH:mm, defaults to the current local time
  additionalDailyMinutes?: number // For INCREASE_CAPACITY
  dailyStartTime?: string // HH:mm, default '09:00'
  maxSessionMinutes?: number
}

export interface UnfinishedLessonWork {
  lessonId?: string | null
  taskId?: string | null
  lessonTitle: string
  courseId: string
  courseTitle?: string
  courseType?: CourseType
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
  entryType: ScheduleEntryType
  remainingMinutes: number
}

/**
 * Pure TypeScript Rescheduling Engine.
 * 1. Preserves completed sessions.
 * 2. Reallocates missed and pending work for the selected plan, in chronological order.
 * 3. Calculates learning debt (total uncompleted past minutes).
 * 4. Applies strategy:
 *    - AUTO_REALLOCATE: Uses standard capacity and preserves targetDate.
 *    - EXTEND_DEADLINE: Uses standard capacity and extends targetDate when needed.
 *    - INCREASE_CAPACITY: Uses the selected extra capacity and preserves targetDate.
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
    referenceTime,
    additionalDailyMinutes = 0,
    dailyStartTime = '09:00',
    maxSessionMinutes,
  } = input

  const todayStr = referenceDate ?? formatIsoDate(new Date())
  const planEntries = existingEntries
    .filter((entry) => entry.planId === planId)
    .sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart))
  const [startHourStr, startMinStr] = dailyStartTime.split(':')
  const startHour = parseInt(startHourStr, 10)
  const startMinute = parseInt(startMinStr, 10)
  const defaultDailyStartMinutes =
    (Number.isFinite(startHour) ? startHour : 9) * 60 +
    (Number.isFinite(startMinute) ? startMinute : 0)
  const now = new Date()
  const nowTime = referenceTime ?? (
    referenceDate
      ? dailyStartTime
      : `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  )
  const [nowHour, nowMinute] = nowTime.split(':').map((part) => parseInt(part, 10))
  const notBeforeMinutes = Math.max(
    defaultDailyStartMinutes,
    Math.ceil(((nowHour || 0) * 60 + (nowMinute || 0)) / 15) * 15
  )

  // Separate completed history and pending/missed entries
  const preservedEntries: ScheduleEntry[] = []
  const pastMissedEntries: ScheduleEntry[] = []
  const futureEntries: ScheduleEntry[] = []

  let learningDebtMinutes = 0

  for (const entry of planEntries) {
    const entryDateStr = entry.scheduledStart.slice(0, 10)
    const isCompleted = entry.status === 'COMPLETED'

    if (isCompleted) {
      preservedEntries.push(entry)
    } else if (entryDateStr < todayStr || entry.status === 'MISSED') {
      pastMissedEntries.push(entry)
      const uncompleted = Math.max(0, entry.estimatedMinutes - (entry.actualMinutes ?? 0))
      learningDebtMinutes += uncompleted
    } else {
      futureEntries.push(entry)
    }
  }

  const learningDebtHours = Math.round((learningDebtMinutes / 60) * 10) / 10
  const missedSessionsCount = pastMissedEntries.length
  const hasTodayMissedSessions = pastMissedEntries.some(
    (entry) => entry.scheduledStart.slice(0, 10) === todayStr
  )

  // Build rule map
  const ruleMap = new Map<number, AvailabilityRule>()
  for (const r of rules) {
    ruleMap.set(r.dayOfWeek, { ...r })
  }

  let effectiveExtraDailyMinutes = additionalDailyMinutes

  // Reallocate unfinished missed work first, followed by pending future work.
  const workQueue: UnfinishedLessonWork[] = []

  for (const entry of pastMissedEntries) {
    const uncompleted = Math.max(0, entry.estimatedMinutes - (entry.actualMinutes ?? 0))
    if (uncompleted > 0) {
      workQueue.push({
        lessonId: entry.lessonId,
        taskId: entry.taskId,
        lessonTitle: entry.lessonTitle ?? 'Lesson',
        courseId: entry.courseId || courseId,
        courseTitle: entry.courseTitle || courseTitle,
        courseType: entry.courseType ?? input.courseType,
        startPage: entry.startPage,
        endPage: entry.endPage,
        pageCount: entry.pageCount,
        entryType: entry.entryType,
        remainingMinutes: uncompleted,
      })
    }
  }

  for (const entry of futureEntries) {
    const remainingMinutes = Math.max(
      0,
      entry.estimatedMinutes - (entry.actualMinutes ?? 0)
    )
    if (remainingMinutes === 0) continue

    workQueue.push({
      lessonId: entry.lessonId,
      taskId: entry.taskId,
      lessonTitle: entry.lessonTitle ?? 'Lesson',
      courseId: entry.courseId || courseId,
      courseTitle: entry.courseTitle || courseTitle,
      courseType: entry.courseType ?? input.courseType,
      startPage: entry.startPage,
      endPage: entry.endPage,
      pageCount: entry.pageCount,
      entryType: entry.entryType,
      remainingMinutes,
    })
  }

  const preservedMinutesByDate = new Map<string, number>()
  const latestPreservedEndByDate = new Map<string, number>()
  for (const entry of preservedEntries) {
    const dateStr = entry.scheduledStart.slice(0, 10)
    const usedMinutes = entry.actualMinutes > 0 ? entry.actualMinutes : entry.estimatedMinutes
    preservedMinutesByDate.set(
      dateStr,
      (preservedMinutesByDate.get(dateStr) ?? 0) + usedMinutes
    )
    const endTime = entry.scheduledEnd.slice(11, 16).split(':').map(Number)
    const endMinutes =
      entry.scheduledEnd.slice(0, 10) === dateStr
        ? (endTime[0] ?? 0) * 60 + (endTime[1] ?? 0)
        : 24 * 60
    latestPreservedEndByDate.set(
      dateStr,
      Math.max(latestPreservedEndByDate.get(dateStr) ?? 0, endMinutes)
    )
  }

  let requiredExtraDailyMinutes: number | undefined
  if (strategy === 'INCREASE_CAPACITY' && targetDate) {
    let studyDaysCount = 0
    let availableMinutes = 0
    let checkDate = parseIsoDate(todayStr)
    const target = parseIsoDate(targetDate)

    while (checkDate <= target) {
      const dateStr = formatIsoDate(checkDate)
      const dayRule = ruleMap.get(checkDate.getDay())
      if (dayRule && isStudyDay(dayRule)) {
        const isTodayUnusable =
          dateStr === todayStr &&
          (hasTodayMissedSessions ||
            (!referenceTime &&
              notBeforeMinutes >= defaultDailyStartMinutes + dayRule.availableMinutes))

        if (!isTodayUnusable) {
          const earliestStart =
            dateStr === todayStr ? notBeforeMinutes : defaultDailyStartMinutes
          const pointer = Math.max(
            earliestStart,
            latestPreservedEndByDate.get(dateStr) ?? 0
          )
          const windowEnd =
            referenceTime && dateStr === todayStr
              ? pointer + Math.max(0, dayRule.availableMinutes - (preservedMinutesByDate.get(dateStr) ?? 0))
              : defaultDailyStartMinutes + dayRule.availableMinutes
          const timeRoom = Math.max(0, windowEnd - pointer)
          if (timeRoom > 0) {
            studyDaysCount++
            const usedMinutes = preservedMinutesByDate.get(dateStr) ?? 0
            availableMinutes += Math.min(
              Math.max(0, dayRule.availableMinutes - usedMinutes),
              timeRoom
            )
          }
        }
      }
      checkDate = addDays(checkDate, 1)
    }

    if (studyDaysCount > 0) {
      const remainingMinutes = workQueue.reduce((total, item) => total + item.remainingMinutes, 0)
      requiredExtraDailyMinutes = Math.ceil(
        Math.max(0, remainingMinutes - availableMinutes) / studyDaysCount
      )
      if (effectiveExtraDailyMinutes === 0) {
        effectiveExtraDailyMinutes = requiredExtraDailyMinutes
      }
    }
  }

  const getDayAllocation = (date: Date, earliestStartMinutes: number) => {
    const dateStr = formatIsoDate(date)
    const dayRule = ruleMap.get(date.getDay())
    const baseCapacity = dayRule && isStudyDay(dayRule) ? dayRule.availableMinutes : 0
    const increasedCapacity =
      strategy === 'INCREASE_CAPACITY' ? effectiveExtraDailyMinutes : 0
    const totalCapacity = baseCapacity + increasedCapacity
    const usedMinutes = preservedMinutesByDate.get(dateStr) ?? 0

    // If this day is todayStr and today already had a missed session, today's capacity is spent
    if (dateStr === todayStr && hasTodayMissedSessions) {
      return {
        pointer: defaultDailyStartMinutes,
        remaining: 0,
      }
    }

    // If referenceTime was not explicitly passed and today's study window has elapsed
    if (dateStr === todayStr && !referenceTime) {
      const windowEnd = defaultDailyStartMinutes + totalCapacity
      if (earliestStartMinutes >= windowEnd) {
        return {
          pointer: defaultDailyStartMinutes,
          remaining: 0,
        }
      }
    }

    const pointer = Math.max(
      defaultDailyStartMinutes,
      earliestStartMinutes,
      latestPreservedEndByDate.get(dateStr) ?? 0
    )

    const windowEnd =
      referenceTime && dateStr === todayStr
        ? pointer + Math.max(0, totalCapacity - usedMinutes)
        : defaultDailyStartMinutes + totalCapacity

    return {
      pointer,
      remaining: Math.min(
        Math.max(0, totalCapacity - usedMinutes),
        Math.max(0, windowEnd - pointer)
      ),
    }
  }

  let currentDate = parseIsoDate(todayStr)
  let { remaining: currentDayRemaining, pointer: currentDayTimePointer } = getDayAllocation(
    currentDate,
    notBeforeMinutes
  )
  let safetyCounter = 0
  const maxSafetyDays = 3650

  const reallocatedEntries: ScheduleEntry[] = []
  let queueIndex = 0

  while (queueIndex < workQueue.length && safetyCounter < maxSafetyDays) {
    if (currentDayRemaining <= 0) {
      currentDate = addDays(currentDate, 1)
      const allocation = getDayAllocation(currentDate, defaultDailyStartMinutes)
      currentDayRemaining = allocation.remaining
      currentDayTimePointer = allocation.pointer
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
      courseType: item.courseType,
      lessonId: item.lessonId ?? null,
      lessonTitle: item.lessonTitle,
      startPage: item.startPage,
      endPage: item.endPage,
      pageCount: item.pageCount,
      taskId: item.taskId ?? null,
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

  if (queueIndex < workQueue.length) {
    throw new Error('Unable to allocate all remaining work within the scheduling horizon.')
  }

  // Sort updated entries: preserved completed history + freshly scheduled entries
  const allUpdatedEntries = [...preservedEntries, ...reallocatedEntries].sort((a, b) =>
    a.scheduledStart.localeCompare(b.scheduledStart)
  )

  // Determine projected last date
  const projectedCompletionDate =
    reallocatedEntries.length > 0
      ? reallocatedEntries[reallocatedEntries.length - 1].scheduledStart.slice(0, 10)
      : todayStr
  const deadlineMet = !targetDate || projectedCompletionDate <= targetDate

  let newTargetDate = targetDate
  if (strategy === 'EXTEND_DEADLINE') {
    newTargetDate =
      targetDate && targetDate > projectedCompletionDate ? targetDate : projectedCompletionDate
  }

  let explanation = ''
  if (strategy === 'AUTO_REALLOCATE') {
    explanation = `Reallocated remaining work across future study days at your configured daily capacity. Projected finish: ${projectedCompletionDate}; the target date is unchanged.`
  } else if (strategy === 'EXTEND_DEADLINE') {
    explanation = `Reallocated remaining work at your configured daily capacity. Deadline adjusted to ${newTargetDate}.`
  } else if (strategy === 'INCREASE_CAPACITY') {
    explanation = deadlineMet
      ? `Added ${effectiveExtraDailyMinutes} mins per active study day. Projected finish: ${projectedCompletionDate}; target deadline met.`
      : `Added ${effectiveExtraDailyMinutes} mins per active study day. Projected finish: ${projectedCompletionDate}, which is after the target deadline.`
  }

  return {
    planId,
    strategy,
    learningDebtMinutes,
    learningDebtHours,
    missedSessionsCount,
    reallocatedSessionsCount: reallocatedEntries.length,
    projectedCompletionDate,
    deadlineMet,
    appliedExtraDailyMinutes:
      strategy === 'INCREASE_CAPACITY' ? effectiveExtraDailyMinutes : undefined,
    originalTargetDate: targetDate,
    newTargetDate,
    requiredExtraDailyMinutes:
      requiredExtraDailyMinutes && requiredExtraDailyMinutes > 0
        ? requiredExtraDailyMinutes
        : undefined,
    updatedEntries: allUpdatedEntries,
    explanation,
  }
}
