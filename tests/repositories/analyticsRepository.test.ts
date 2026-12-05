import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { AnalyticsRepository } from '../../src/infrastructure/repositories/analyticsRepository'
import { CourseRepository } from '../../src/infrastructure/repositories/courseRepository'
import { ProgressRepository } from '../../src/infrastructure/repositories/progressRepository'

describe('AnalyticsRepository SQLite Integration', () => {
  let sqlite: InstanceType<typeof Database>
  let db: ReturnType<typeof drizzle>
  let analyticsRepo: AnalyticsRepository
  let courseRepo: CourseRepository
  let progressRepo: ProgressRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    analyticsRepo = new AnalyticsRepository(db as any)
    courseRepo = new CourseRepository(db as any)
    progressRepo = new ProgressRepository(db as any)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('aggregates daily study time series correctly', () => {
    const refDate = new Date('2026-03-05T12:00:00Z')
    const series = analyticsRepo.getTimeSeries(7, refDate)
    expect(series.length).toBe(7)
    expect(series[series.length - 1].date).toBe('2026-03-05')
  })

  it('calculates full analytics summary including pace and consistency', () => {
    // Insert a course
    const course = courseRepo.createCourse({
      id: 'course-react-1',
      title: 'React Advanced Patterns',
      rootPath: 'C:/fake/react',
      totalDurationSeconds: 7200, // 120 minutes
    })

    const refDate = new Date('2026-03-05T12:00:00Z')
    const summary = analyticsRepo.getAnalyticsSummary(7, refDate)

    expect(summary.totalActiveMinutes).toBe(0)
    expect(summary.consistencyScore).toBe(100)
    expect(summary.coursesTrend.length).toBe(1)
    expect(summary.coursesTrend[0].courseTitle).toBe('React Advanced Patterns')
    expect(summary.coursesTrend[0].totalDurationMinutes).toBe(120)
  })
})
