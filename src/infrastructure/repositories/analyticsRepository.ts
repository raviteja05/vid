import { eq, sql, desc, sum } from 'drizzle-orm'
import {
  courses,
  lessonProgress,
  scheduleEntries,
  learningSessions,
  availabilityRules,
  learningPlans,
} from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type {
  AnalyticsSummary,
  DailyStudyRecord,
  CourseCompletionTrend,
} from '../../shared/types'
import {
  calculateAverageDailyPace,
  calculateConsistencyScore,
  projectCompletionDate,
  generateTimeSeriesSlots,
} from '../../domain/analytics'

export class AnalyticsRepository {
  constructor(private readonly db: AppDatabase) {}

  /**
   * Builds daily study time series comparing planned vs actual study minutes.
   */
  getTimeSeries(daysCount = 14, referenceDate = new Date()): DailyStudyRecord[] {
    const dates = generateTimeSeriesSlots(daysCount, referenceDate)
    const startDate = dates[0]
    const endDate = dates[dates.length - 1]

    // 1. Query actual study minutes from learning_sessions (or lesson_progress)
    const actualSessions = this.db
      .select({
        day: sql<string>`DATE(${learningSessions.startedAt})`,
        minutes: sql<number>`COALESCE(SUM(${learningSessions.activeSeconds} / 60.0), 0)`,
      })
      .from(learningSessions)
      .where(
        sql`DATE(${learningSessions.startedAt}) >= ${startDate} AND DATE(${learningSessions.startedAt}) <= ${endDate}`
      )
      .groupBy(sql`DATE(${learningSessions.startedAt})`)
      .all()

    // Also factor in lesson_progress completed/watched on those days if no session records
    const progressWatched = this.db
      .select({
        day: sql<string>`DATE(${lessonProgress.lastWatchedAt})`,
        minutes: sql<number>`COALESCE(SUM(${lessonProgress.watchedSeconds} / 60.0), 0)`,
      })
      .from(lessonProgress)
      .where(
        sql`DATE(${lessonProgress.lastWatchedAt}) >= ${startDate} AND DATE(${lessonProgress.lastWatchedAt}) <= ${endDate}`
      )
      .groupBy(sql`DATE(${lessonProgress.lastWatchedAt})`)
      .all()

    const actualMap = new Map<string, number>()
    for (const row of actualSessions) {
      actualMap.set(row.day, Math.round(Number(row.minutes)))
    }
    for (const row of progressWatched) {
      const cur = actualMap.get(row.day) ?? 0
      actualMap.set(row.day, Math.max(cur, Math.round(Number(row.minutes))))
    }

    // 2. Query planned study minutes from schedule_entries
    const plannedRows = this.db
      .select({
        day: sql<string>`DATE(${scheduleEntries.scheduledStart})`,
        minutes: sql<number>`COALESCE(SUM(${scheduleEntries.estimatedMinutes}), 0)`,
      })
      .from(scheduleEntries)
      .where(
        sql`DATE(${scheduleEntries.scheduledStart}) >= ${startDate} AND DATE(${scheduleEntries.scheduledStart}) <= ${endDate}`
      )
      .groupBy(sql`DATE(${scheduleEntries.scheduledStart})`)
      .all()

    const plannedMap = new Map<string, number>()
    for (const row of plannedRows) {
      plannedMap.set(row.day, Math.round(Number(row.minutes)))
    }

    const dayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

    return dates.map((dateStr) => {
      const d = new Date(`${dateStr}T00:00:00Z`)
      const dayLabel = dayFormatter.format(d)
      return {
        date: dateStr,
        dayLabel,
        actualMinutes: actualMap.get(dateStr) ?? 0,
        plannedMinutes: plannedMap.get(dateStr) ?? 0,
      }
    })
  }

  /**
   * Generates course-by-course completion trends and finish forecasts.
   */
  getCoursesTrend(averageDailyMinutes: number, referenceDate = new Date()): CourseCompletionTrend[] {
    const courseList = this.db
      .select({
        id: courses.id,
        title: courses.title,
        totalDurationSeconds: courses.totalDurationSeconds,
      })
      .from(courses)
      .all()

    const trends: CourseCompletionTrend[] = []

    for (const c of courseList) {
      const watchedRes = this.db
        .select({
          watched: sql<number>`COALESCE(SUM(${lessonProgress.watchedSeconds}), 0)`,
        })
        .from(lessonProgress)
        .where(eq(lessonProgress.courseId, c.id))
        .get()

      const totalDurationMinutes = Math.round(c.totalDurationSeconds / 60)
      const completedMinutes = Math.round(Number(watchedRes?.watched ?? 0) / 60)
      const remainingMinutes = Math.max(0, totalDurationMinutes - completedMinutes)
      const completionPercentage =
        totalDurationMinutes > 0
          ? Math.min(100, Math.round((completedMinutes / totalDurationMinutes) * 100))
          : 0

      const finishDate = projectCompletionDate(remainingMinutes, averageDailyMinutes, referenceDate)

      trends.push({
        courseId: c.id,
        courseTitle: c.title,
        totalDurationMinutes,
        completedMinutes,
        remainingMinutes,
        completionPercentage,
        projectedFinishDate: finishDate,
        dailyPaceMinutes: averageDailyMinutes,
      })
    }

    return trends
  }

  /**
   * Computes full analytics summary for requested window.
   */
  getAnalyticsSummary(daysCount = 14, referenceDate = new Date()): AnalyticsSummary {
    const timeSeries = this.getTimeSeries(daysCount, referenceDate)

    const totalActiveMinutes = timeSeries.reduce((acc, cur) => acc + cur.actualMinutes, 0)
    const totalActiveHours = Math.round((totalActiveMinutes / 60) * 10) / 10

    const averageDailyMinutes = calculateAverageDailyPace(timeSeries, daysCount)

    // Consistency based on active days vs days where study was planned or available
    const consistencyScore = calculateConsistencyScore(
      timeSeries.map((r) => ({
        actualMinutes: r.actualMinutes,
        isScheduledStudyDay: r.plannedMinutes > 0,
      }))
    )

    // Learning Debt calculation from missed schedule entries
    const refDateStr = referenceDate.toISOString().split('T')[0]
    const debtRes = this.db
      .select({
        debt: sql<number>`COALESCE(SUM(${scheduleEntries.estimatedMinutes} - ${scheduleEntries.actualMinutes}), 0)`,
      })
      .from(scheduleEntries)
      .where(
        sql`DATE(${scheduleEntries.scheduledStart}) < ${refDateStr} AND ${scheduleEntries.status} != 'COMPLETED'`
      )
      .get()

    const learningDebtMinutes = Math.max(0, Math.round(Number(debtRes?.debt ?? 0)))
    const learningDebtHours = Math.round((learningDebtMinutes / 60) * 10) / 10

    const coursesTrend = this.getCoursesTrend(averageDailyMinutes, referenceDate)

    // Total remaining across all courses
    const totalRemainingMinutes = coursesTrend.reduce((acc, c) => acc + c.remainingMinutes, 0)
    const projectedOverallFinishDate = projectCompletionDate(
      totalRemainingMinutes,
      averageDailyMinutes,
      referenceDate
    )

    return {
      totalActiveMinutes,
      totalActiveHours,
      averageDailyMinutes,
      consistencyScore,
      learningDebtMinutes,
      learningDebtHours,
      projectedOverallFinishDate,
      timeSeries,
      coursesTrend,
    }
  }
}
