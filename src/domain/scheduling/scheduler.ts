import type {
  AvailabilityRule,
  AheadBehindStatus,
  CourseType,
  FeasibilityReport,
  SchedulePlanStatus,
  ScheduleEntryStatus,
  ScheduleEntryType,
} from '../../shared/types'
import { isStudyDay } from './availability'

export interface SchedulableLesson {
  id: string
  courseId: string
  title: string
  durationSeconds: number
  sortOrder: number
  completed?: boolean
  courseType?: CourseType
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
}

export interface ScheduledSessionOutput {
  id?: string
  planId?: string
  courseId: string
  courseTitle?: string
  courseType?: CourseType
  lessonId: string
  lessonTitle: string
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
  taskId?: string | null
  entryType: ScheduleEntryType
  scheduledStart: string
  scheduledEnd: string
  estimatedMinutes: number
  actualMinutes?: number
  status: ScheduleEntryStatus
  sessionPart?: number
  totalParts?: number
}

export interface GenerateScheduleParams {
  courseId: string
  courseTitle?: string
  courseType?: CourseType
  planTitle?: string
  lessons: SchedulableLesson[]
  rules: AvailabilityRule[]
  startDate?: string // YYYY-MM-DD
  targetDate?: string // YYYY-MM-DD
  maxSessionMinutes?: number
  bufferPercentage?: number // e.g. 10 for 10% buffer
  dailyStartTime?: string // HH:mm, default '09:00'
}

export interface ScheduleGenerationResult {
  entries: ScheduledSessionOutput[]
  feasibility: FeasibilityReport
}

// Date helpers
export function parseIsoDate(dateStr: string): Date {
  const [yearStr, monthStr, dayStr] = dateStr.slice(0, 10).split('-')
  const y = parseInt(yearStr, 10)
  const m = parseInt(monthStr, 10) - 1
  const d = parseInt(dayStr, 10)
  return new Date(y, m, d, 0, 0, 0, 0)
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function formatTimeWithMinutes(
  date: Date,
  minutesFromMidnight: number
): string {
  const d = new Date(date)
  const hours = Math.floor(minutesFromMidnight / 60)
  const mins = minutesFromMidnight % 60
  d.setHours(hours, mins, 0, 0)

  const datePart = formatIsoDate(d)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = '00'
  return `${datePart}T${hh}:${mm}:${ss}`
}

/**
 * Calculates estimated minutes for a lesson, applying optional buffer time.
 * If raw duration is 0, defaults to minimum 1 minute.
 */
export function calculateLessonEstimatedMinutes(
  durationSeconds: number,
  bufferPercentage = 0
): number {
  if (durationSeconds <= 0) return 1
  const rawMinutes = Math.ceil(durationSeconds / 60)
  const buffered = rawMinutes * (1 + Math.max(0, bufferPercentage) / 100)
  return Math.max(1, Math.ceil(buffered))
}

/**
 * Analyzes whether a set of lessons can be completed by the target date given availability rules.
 */
export function analyzeFeasibility(params: {
  lessons: SchedulableLesson[]
  rules: AvailabilityRule[]
  startDate?: string
  targetDate?: string
  bufferPercentage?: number
}): FeasibilityReport {
  const { lessons, rules, targetDate, bufferPercentage = 0 } = params
  const startDateStr = params.startDate ?? formatIsoDate(new Date())
  const start = parseIsoDate(startDateStr)

  // Calculate total required minutes
  const totalRequiredMinutes = lessons.reduce((sum, lesson) => {
    return sum + calculateLessonEstimatedMinutes(lesson.durationSeconds, bufferPercentage)
  }, 0)
  const totalRequiredHours = Math.round((totalRequiredMinutes / 60) * 10) / 10

  const ruleMap = new Map<number, AvailabilityRule>()
  for (const r of rules) {
    ruleMap.set(r.dayOfWeek, r)
  }

  // Calculate total pages for books if present
  const totalPages = lessons.reduce((sum, lesson) => {
    if (lesson.pageCount && lesson.pageCount > 0) return sum + lesson.pageCount
    if (lesson.startPage != null && lesson.endPage != null && lesson.endPage >= lesson.startPage) {
      return sum + (lesson.endPage - lesson.startPage + 1)
    }
    return sum
  }, 0)

  // Calculate projected realistic completion date sequentially
  let simulatedDate = new Date(start)
  let accumulatedMinutes = 0
  let projectedCompletionDate = startDateStr
  const maxSimulationDays = 3650 // 10 years limit
  let daysSimulated = 0

  if (totalRequiredMinutes > 0) {
    while (accumulatedMinutes < totalRequiredMinutes && daysSimulated < maxSimulationDays) {
      const dayRule = ruleMap.get(simulatedDate.getDay())
      if (dayRule && isStudyDay(dayRule)) {
        accumulatedMinutes += dayRule.availableMinutes
        if (accumulatedMinutes >= totalRequiredMinutes) {
          projectedCompletionDate = formatIsoDate(simulatedDate)
          break
        }
      }
      simulatedDate = addDays(simulatedDate, 1)
      daysSimulated++
    }
  }

  // If no target date provided, target matches projected completion
  if (!targetDate) {
    const isBook = totalPages > 0
    return {
      isFeasible: true,
      totalRequiredMinutes,
      totalRequiredHours,
      availableCapacityMinutes: totalRequiredMinutes,
      availableCapacityHours: totalRequiredHours,
      shortfallMinutes: 0,
      shortfallHours: 0,
      projectedCompletionDate,
      targetDate: projectedCompletionDate,
      totalPages: isBook ? totalPages : undefined,
      dailyPacePagesNeeded: isBook ? totalPages : undefined,
      explanation: isBook
        ? `Feasible. Estimated completion date is ${projectedCompletionDate} for ${totalPages} pages based on configured weekly availability.`
        : `Feasible. Estimated completion date is ${projectedCompletionDate} based on configured weekly availability.`,
    }
  }

  // If target date is provided, compute capacity between startDate and targetDate
  const target = parseIsoDate(targetDate)
  let availableCapacityMinutes = 0
  let studyDaysCount = 0
  let iterDate = new Date(start)

  while (iterDate <= target) {
    const dayRule = ruleMap.get(iterDate.getDay())
    if (dayRule && isStudyDay(dayRule)) {
      availableCapacityMinutes += dayRule.availableMinutes
      studyDaysCount++
    }
    iterDate = addDays(iterDate, 1)
  }

  const availableCapacityHours = Math.round((availableCapacityMinutes / 60) * 10) / 10
  const isFeasible = availableCapacityMinutes >= totalRequiredMinutes
  const shortfallMinutes = isFeasible ? 0 : totalRequiredMinutes - availableCapacityMinutes
  const shortfallHours = Math.round((shortfallMinutes / 60) * 10) / 10

  const dailyPaceMinutesNeeded =
    studyDaysCount > 0 ? Math.ceil(totalRequiredMinutes / studyDaysCount) : totalRequiredMinutes

  const dailyPacePagesNeeded =
    totalPages > 0 && studyDaysCount > 0
      ? Math.ceil(totalPages / studyDaysCount)
      : totalPages > 0
        ? totalPages
        : undefined

  let explanation = ''
  if (isFeasible) {
    if (totalPages > 0) {
      explanation = `Schedule is feasible! You have ${availableCapacityHours}h of study time available for ${totalRequiredHours}h of reading (${totalPages} pages, ~${dailyPacePagesNeeded ?? 0} pages/study day).`
    } else {
      explanation = `Schedule is feasible! You have ${availableCapacityHours}h of study time available for ${totalRequiredHours}h of course material.`
    }
  } else {
    if (totalPages > 0) {
      explanation = `Deadline warning: Target date ${targetDate} has a shortfall of ${shortfallHours}h (${shortfallMinutes}m). Earliest projected completion date is ${projectedCompletionDate} for ${totalPages} pages.`
    } else {
      explanation = `Deadline warning: Target date ${targetDate} has a shortfall of ${shortfallHours}h (${shortfallMinutes}m). Earliest projected completion date is ${projectedCompletionDate}.`
    }
  }

  return {
    isFeasible,
    totalRequiredMinutes,
    totalRequiredHours,
    availableCapacityMinutes,
    availableCapacityHours,
    shortfallMinutes,
    shortfallHours,
    projectedCompletionDate,
    targetDate,
    dailyPaceMinutesNeeded,
    dailyPacePagesNeeded,
    totalPages: totalPages > 0 ? totalPages : undefined,
    explanation,
  }
}

interface LessonQueueItem {
  lesson: SchedulableLesson
  remainingMinutes: number
  totalMinutes: number
  part: number
  currentPageCursor: number | null
}

/**
 * Pure deterministic scheduling algorithm.
 * Allocates lessons into daily study capacity without exceeding daily available minutes.
 */
export function generateSchedule(params: GenerateScheduleParams): ScheduleGenerationResult {
  const {
    courseId,
    courseTitle,
    courseType,
    lessons,
    rules,
    startDate,
    targetDate,
    maxSessionMinutes,
    bufferPercentage = 0,
    dailyStartTime = '09:00',
  } = params

  const startDateStr = startDate ?? formatIsoDate(new Date())
  const feasibility = analyzeFeasibility({
    lessons,
    rules,
    startDate: startDateStr,
    targetDate,
    bufferPercentage,
  })

  const ruleMap = new Map<number, AvailabilityRule>()
  for (const r of rules) {
    ruleMap.set(r.dayOfWeek, r)
  }

  // Parse daily start time (e.g. '09:00' -> 540 minutes from midnight)
  const [startHourStr, startMinStr] = dailyStartTime.split(':')
  const defaultDailyStartMinutes =
    (parseInt(startHourStr, 10) || 9) * 60 + (parseInt(startMinStr, 10) || 0)

  // Sort lessons by sortOrder
  const sortedLessons = [...lessons].sort((a, b) => a.sortOrder - b.sortOrder)

  // Build lesson queue
  const queue: LessonQueueItem[] = sortedLessons.map((lesson) => {
    const estimatedMinutes = calculateLessonEstimatedMinutes(
      lesson.durationSeconds,
      bufferPercentage
    )
    return {
      lesson,
      remainingMinutes: estimatedMinutes,
      totalMinutes: estimatedMinutes,
      part: 1,
      currentPageCursor: lesson.startPage ?? null,
    }
  })

  const entries: ScheduledSessionOutput[] = []
  let currentDate = parseIsoDate(startDateStr)
  let currentDayRule = ruleMap.get(currentDate.getDay())
  let currentDayRemaining =
    currentDayRule && isStudyDay(currentDayRule) ? currentDayRule.availableMinutes : 0
  let currentDayTimePointer = defaultDailyStartMinutes
  let safetyCounter = 0
  const maxSafetyDays = 3650

  let queueIndex = 0

  while (queueIndex < queue.length && safetyCounter < maxSafetyDays) {
    // If today has no capacity remaining or is not a study day, advance to next day
    if (currentDayRemaining <= 0) {
      currentDate = addDays(currentDate, 1)
      currentDayRule = ruleMap.get(currentDate.getDay())
      currentDayRemaining =
        currentDayRule && isStudyDay(currentDayRule) ? currentDayRule.availableMinutes : 0
      currentDayTimePointer = defaultDailyStartMinutes
      safetyCounter++
      continue
    }

    const item = queue[queueIndex]

    // Determine how many minutes we can allocate to this session
    let sessionMinutes = Math.min(item.remainingMinutes, currentDayRemaining)
    if (maxSessionMinutes && maxSessionMinutes > 0) {
      sessionMinutes = Math.min(sessionMinutes, maxSessionMinutes)
    }

    const scheduledStart = formatTimeWithMinutes(currentDate, currentDayTimePointer)
    const scheduledEnd = formatTimeWithMinutes(
      currentDate,
      currentDayTimePointer + sessionMinutes
    )

    // Calculate startPage, endPage, pageCount for this session
    let sessionStartPage = item.lesson.startPage ?? null
    let sessionEndPage = item.lesson.endPage ?? null
    let sessionPageCount = item.lesson.pageCount ?? null

    if (
      item.lesson.startPage != null &&
      item.lesson.endPage != null &&
      item.lesson.endPage >= item.lesson.startPage
    ) {
      const lessonTotalPages = item.lesson.endPage - item.lesson.startPage + 1
      const isLastPart = item.remainingMinutes <= sessionMinutes
      sessionStartPage = item.currentPageCursor ?? item.lesson.startPage
      if (isLastPart) {
        sessionEndPage = item.lesson.endPage
      } else {
        const fraction = sessionMinutes / item.totalMinutes
        const partPages = Math.max(
          1,
          Math.min(lessonTotalPages, Math.round(fraction * lessonTotalPages))
        )
        sessionEndPage = Math.min(item.lesson.endPage, sessionStartPage + partPages - 1)
      }
      sessionPageCount = sessionEndPage - sessionStartPage + 1
      item.currentPageCursor = sessionEndPage + 1
    } else if (item.lesson.pageCount != null && item.lesson.pageCount > 0) {
      const fraction = sessionMinutes / item.totalMinutes
      sessionPageCount = Math.max(1, Math.round(fraction * item.lesson.pageCount))
    }

    entries.push({
      courseId,
      courseTitle,
      courseType: item.lesson.courseType ?? courseType,
      lessonId: item.lesson.id,
      lessonTitle: item.lesson.title,
      startPage: sessionStartPage,
      endPage: sessionEndPage,
      pageCount: sessionPageCount,
      entryType: 'LESSON',
      scheduledStart,
      scheduledEnd,
      estimatedMinutes: sessionMinutes,
      actualMinutes: 0,
      status: 'PLANNED',
      sessionPart: item.part,
    })

    currentDayTimePointer += sessionMinutes
    currentDayRemaining -= sessionMinutes
    item.remainingMinutes -= sessionMinutes

    if (item.remainingMinutes <= 0) {
      queueIndex++
    } else {
      item.part++
    }
  }

  return {
    entries,
    feasibility,
  }
}

export interface ScheduleStatusEvaluationInput {
  planId: string
  planTitle: string
  courseId?: string
  courseTitle?: string
  courseType?: CourseType
  startDate: string
  targetDate?: string | null
  entries: Array<{
    scheduledStart: string
    estimatedMinutes: number
    actualMinutes?: number
    status: ScheduleEntryStatus
    lessonId?: string | null
  }>
  referenceDate?: string // YYYY-MM-DD, defaults to today
  completedLessonIds?: Set<string>
  totalLessons?: number
  completedLessons?: number
  projectedCompletionDate?: string
}

/**
 * Calculates ahead/behind progress metrics, variance, and learning debt.
 */
export function calculateScheduleStatus(
  input: ScheduleStatusEvaluationInput
): SchedulePlanStatus {
  const {
    planId,
    planTitle,
    courseId,
    courseTitle,
    courseType,
    startDate,
    targetDate,
    entries,
    referenceDate,
    completedLessonIds = new Set<string>(),
    totalLessons = 0,
    completedLessons = 0,
  } = input

  const todayStr = referenceDate ?? formatIsoDate(new Date())

  let totalPlannedMinutes = 0
  let totalCompletedMinutes = 0
  let plannedMinutesToDate = 0
  let completedMinutesToDate = 0
  let learningDebtMinutes = 0

  for (const entry of entries) {
    const entryDateStr = entry.scheduledStart.slice(0, 10)
    const isCompleted =
      entry.status === 'COMPLETED' ||
      (entry.lessonId != null && completedLessonIds.has(entry.lessonId))

    totalPlannedMinutes += entry.estimatedMinutes
    if (isCompleted) {
      totalCompletedMinutes += entry.actualMinutes && entry.actualMinutes > 0
        ? entry.actualMinutes
        : entry.estimatedMinutes
    }

    // Due up to today (including today)
    if (entryDateStr <= todayStr) {
      plannedMinutesToDate += entry.estimatedMinutes

      if (isCompleted) {
        completedMinutesToDate += entry.actualMinutes && entry.actualMinutes > 0
          ? entry.actualMinutes
          : entry.estimatedMinutes
      }
    }

    // Past entries (strictly before today or marked as MISSED) that were not completed count as learning debt
    const isMissed = entry.status === 'MISSED' || (entryDateStr < todayStr && !isCompleted)
    if (isMissed && !isCompleted) {
      const remainingUnfinished = Math.max(
        0,
        entry.estimatedMinutes - (entry.actualMinutes ?? 0)
      )
      learningDebtMinutes += remainingUnfinished
    }
  }

  const varianceMinutes = totalCompletedMinutes - plannedMinutesToDate
  let status: AheadBehindStatus = 'ON_TRACK'
  if (varianceMinutes > 0) {
    status = 'AHEAD'
  } else if (varianceMinutes < 0) {
    status = 'BEHIND'
  }

  const learningDebtHours = Math.round((learningDebtMinutes / 60) * 10) / 10

  // Projected completion date
  let projectedCompletionDate = input.projectedCompletionDate
  if (!projectedCompletionDate && entries.length > 0) {
    const lastEntry = entries[entries.length - 1]
    projectedCompletionDate = lastEntry.scheduledStart.slice(0, 10)
  }
  if (!projectedCompletionDate) {
    projectedCompletionDate = targetDate ?? todayStr
  }

  const isFeasible = !targetDate || projectedCompletionDate <= targetDate

  return {
    planId,
    planTitle,
    courseId,
    courseTitle,
    courseType,
    startDate,
    targetDate: targetDate ?? null,
    status,
    varianceMinutes,
    learningDebtMinutes,
    learningDebtHours,
    plannedMinutesToDate,
    completedMinutesToDate,
    totalPlannedMinutes,
    totalCompletedMinutes,
    totalLessons,
    completedLessons,
    isFeasible,
    projectedCompletionDate,
  }
}
