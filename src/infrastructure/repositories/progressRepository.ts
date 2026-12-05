import { eq, and } from 'drizzle-orm'
import { lessonProgress, watchIntervals, lessons } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { LessonProgress, WatchInterval } from '../../shared/types'
import { randomUUID } from 'crypto'

export class ProgressRepository {
  constructor(private readonly db: AppDatabase) {}

  getProgress(lessonId: string): LessonProgress | null {
    const row = this.db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.lessonId, lessonId))
      .get()

    if (!row) return null

    return {
      lessonId: row.lessonId,
      courseId: row.courseId,
      lastPositionSeconds: row.lastPositionSeconds,
      watchedSeconds: row.watchedSeconds,
      completionPercentage: row.completionPercentage,
      completed: Boolean(row.completed),
      completedAt: row.completedAt,
      lastWatchedAt: row.lastWatchedAt,
    }
  }

  saveProgress(data: {
    courseId: string
    lessonId: string
    lastPositionSeconds: number
    watchedDeltaSeconds: number
    completed?: boolean
  }): LessonProgress {
    const existing = this.getProgress(data.lessonId)
    const now = new Date().toISOString()

    // Query lesson duration to calculate accurate percentage
    const lesson = this.db
      .select({ durationSeconds: lessons.durationSeconds })
      .from(lessons)
      .where(eq(lessons.id, data.lessonId))
      .get()

    const duration = lesson?.durationSeconds || 0

    if (existing) {
      const newWatchedSeconds = existing.watchedSeconds + data.watchedDeltaSeconds
      const completionPercentage =
        duration > 0 ? Math.min(100, Math.round((newWatchedSeconds / duration) * 100)) : 0
      const isCompleted = data.completed ?? (completionPercentage >= 90 || existing.completed)

      this.db
        .update(lessonProgress)
        .set({
          lastPositionSeconds: data.lastPositionSeconds,
          watchedSeconds: newWatchedSeconds,
          completionPercentage,
          completed: isCompleted,
          completedAt: isCompleted && !existing.completed ? now : existing.completedAt,
          lastWatchedAt: now,
        })
        .where(eq(lessonProgress.lessonId, data.lessonId))
        .run()
    } else {
      const completionPercentage =
        duration > 0 ? Math.min(100, Math.round((data.watchedDeltaSeconds / duration) * 100)) : 0
      const isCompleted = data.completed ?? completionPercentage >= 90

      this.db
        .insert(lessonProgress)
        .values({
          id: randomUUID(),
          courseId: data.courseId,
          lessonId: data.lessonId,
          lastPositionSeconds: data.lastPositionSeconds,
          watchedSeconds: data.watchedDeltaSeconds,
          completionPercentage,
          completed: isCompleted,
          completedAt: isCompleted ? now : null,
          lastWatchedAt: now,
        })
        .run()
    }

    return this.getProgress(data.lessonId)!
  }

  recordWatchInterval(lessonId: string, startSeconds: number, endSeconds: number): WatchInterval {
    const id = randomUUID()
    this.db
      .insert(watchIntervals)
      .values({
        id,
        lessonId,
        startSeconds,
        endSeconds,
      })
      .run()

    return {
      id,
      lessonId,
      startSeconds,
      endSeconds,
    }
  }

  getWatchIntervals(lessonId: string): WatchInterval[] {
    const rows = this.db
      .select()
      .from(watchIntervals)
      .where(eq(watchIntervals.lessonId, lessonId))
      .all()

    return rows.map((r) => ({
      id: r.id,
      lessonId: r.lessonId,
      startSeconds: r.startSeconds,
      endSeconds: r.endSeconds,
    }))
  }

  getCourseProgressSummary(courseId: string): {
    totalLessons: number
    completedLessons: number
    completionPercentage: number
  } {
    const allLessons = this.db
      .select({ id: lessons.id, durationSeconds: lessons.durationSeconds })
      .from(lessons)
      .where(eq(lessons.courseId, courseId))
      .all()

    if (allLessons.length === 0) {
      return { totalLessons: 0, completedLessons: 0, completionPercentage: 0 }
    }

    const progressRows = this.db
      .select({
        lessonId: lessonProgress.lessonId,
        completed: lessonProgress.completed,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.courseId, courseId))
      .all()

    const completedSet = new Set(progressRows.filter((p) => p.completed).map((p) => p.lessonId))
    const completedCount = completedSet.size
    const percentage = Math.round((completedCount / allLessons.length) * 100)

    return {
      totalLessons: allLessons.length,
      completedLessons: completedCount,
      completionPercentage: percentage,
    }
  }
}
