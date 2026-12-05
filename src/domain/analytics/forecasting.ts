export interface DailyStudyRecord {
  date: string // YYYY-MM-DD
  dayLabel: string // 'Mon', 'Tue', etc.
  actualMinutes: number
  plannedMinutes: number
}

export interface CourseCompletionTrend {
  courseId: string
  courseTitle: string
  totalDurationMinutes: number
  completedMinutes: number
  remainingMinutes: number
  completionPercentage: number
  projectedFinishDate: string | null
  dailyPaceMinutes: number
}

export interface AnalyticsSummary {
  totalActiveMinutes: number
  totalActiveHours: number
  averageDailyMinutes: number // over window (e.g. 7, 14, 30 days)
  consistencyScore: number // percentage (0 - 100)
  learningDebtMinutes: number
  learningDebtHours: number
  projectedOverallFinishDate: string | null
  timeSeries: DailyStudyRecord[]
  coursesTrend: CourseCompletionTrend[]
}

/**
 * Calculates study consistency score.
 * Consistency = (activeStudyDays / totalExpectedStudyDays) * 100
 * A day is considered active if actualMinutes >= thresholdMinutes (defaults to 1).
 */
export function calculateConsistencyScore(
  records: Array<{ actualMinutes: number; isScheduledStudyDay?: boolean }>,
  thresholdMinutes = 1
): number {
  if (records.length === 0) return 100

  const scheduledOrTotal = records.filter(
    (r) => r.isScheduledStudyDay !== false
  )

  const activeDays = scheduledOrTotal.filter((r) => r.actualMinutes >= thresholdMinutes).length
  const totalDays = scheduledOrTotal.length

  if (totalDays === 0) return 100

  return Math.min(100, Math.round((activeDays / totalDays) * 100))
}

/**
 * Computes average daily study pace over a specified historical window.
 */
export function calculateAverageDailyPace(
  records: Array<{ actualMinutes: number }>,
  totalDaysInPeriod: number
): number {
  if (totalDaysInPeriod <= 0 || records.length === 0) return 0
  const totalMinutes = records.reduce((sum, r) => sum + r.actualMinutes, 0)
  return Math.round((totalMinutes / totalDaysInPeriod) * 10) / 10
}

/**
 * Projects course or overall finish date given remaining minutes and average daily study minutes.
 */
export function projectCompletionDate(
  remainingMinutes: number,
  averageDailyMinutes: number,
  referenceDate = new Date()
): string | null {
  if (remainingMinutes <= 0) {
    return referenceDate.toISOString().split('T')[0]
  }

  if (averageDailyMinutes <= 0) {
    return null // Cannot forecast without active study pace
  }

  const daysNeeded = Math.ceil(remainingMinutes / averageDailyMinutes)
  const finishDate = new Date(referenceDate)
  finishDate.setDate(finishDate.getDate() + daysNeeded)

  return finishDate.toISOString().split('T')[0]
}

/**
 * Generates contiguous date slots for a time series backwards from a reference date.
 */
export function generateTimeSeriesSlots(
  daysCount: number,
  referenceDate = new Date()
): string[] {
  const dates: string[] = []
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(referenceDate)
    d.setDate(d.getDate() - i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}
