import { eq, and, desc, sql } from 'drizzle-orm'
import { lessonProgress, watchIntervals, lessons, courses, courseFiles } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type {
  LessonProgress,
  WatchInterval,
  Course,
  Lesson,
  CourseStatus,
  ContinueLearningLesson,
  LibraryMetrics,
  RecentActivityItem,
} from '../../shared/types'
import { randomUUID } from 'crypto'
import { calculateDurationWeightedProgress } from '../../domain/progress/progressCalculator'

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
      completed: Boolean(row.completed || row.completedAt),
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
      const isCompleted =
        existing.completed || data.completed === true || completionPercentage >= 90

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
      const isCompleted = data.completed === true || completionPercentage >= 90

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

  getMostRecentLesson(): ContinueLearningLesson | null {
    // Find the most recently watched lesson progress record
    const recentProgress = this.db
      .select()
      .from(lessonProgress)
      .orderBy(desc(lessonProgress.lastWatchedAt))
      .limit(1)
      .get()

    if (!recentProgress) {
      return null
    }

    const lessonRow = this.db
      .select({
        lesson: lessons,
        course: courses,
        file: courseFiles,
      })
      .from(lessons)
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .innerJoin(courseFiles, eq(lessons.fileId, courseFiles.id))
      .where(eq(lessons.id, recentProgress.lessonId))
      .get()

    if (!lessonRow) {
      return null
    }

    const course: Course = {
      id: lessonRow.course.id,
      title: lessonRow.course.title,
      rootPath: lessonRow.course.rootPath,
      description: lessonRow.course.description ?? undefined,
      totalDurationSeconds: lessonRow.course.totalDurationSeconds,
      totalLessons: lessonRow.course.totalLessons,
      completedLessons: 0,
      createdAt: lessonRow.course.createdAt,
      updatedAt: lessonRow.course.updatedAt,
      lastScannedAt: lessonRow.course.lastScannedAt,
      status: lessonRow.course.status as CourseStatus,
    }

    const lesson: Lesson = {
      id: lessonRow.lesson.id,
      courseId: lessonRow.lesson.courseId,
      fileId: lessonRow.lesson.fileId,
      title: lessonRow.lesson.title,
      durationSeconds: lessonRow.lesson.durationSeconds,
      sortOrder: lessonRow.lesson.sortOrder,
      isPlayable: Boolean(lessonRow.lesson.isPlayable),
      relativePath: lessonRow.file.relativePath,
    }

    const progress: LessonProgress = {
      lessonId: recentProgress.lessonId,
      courseId: recentProgress.courseId,
      lastPositionSeconds: recentProgress.lastPositionSeconds,
      watchedSeconds: recentProgress.watchedSeconds,
      completionPercentage: recentProgress.completionPercentage,
      completed: Boolean(recentProgress.completed),
      completedAt: recentProgress.completedAt,
      lastWatchedAt: recentProgress.lastWatchedAt,
    }

    return { course, lesson, progress }
  }

  getLibraryMetrics(): LibraryMetrics {
    // 1. Total active courses (status READY or INDEXING)
    const courseList = this.db.select().from(courses).all()
    const activeCourses = courseList.filter((c) => c.status === 'READY' || c.status === 'INDEXING').length

    // 2. All lessons
    const allLessons = this.db
      .select({ id: lessons.id, durationSeconds: lessons.durationSeconds })
      .from(lessons)
      .all()
    const totalLessons = allLessons.length

    // 3. All progress records
    const allProgress = this.db.select().from(lessonProgress).all()

    const totalWatchedSeconds = allProgress.reduce((sum, p) => sum + (p.watchedSeconds || 0), 0)
    const completedLessons = allProgress.filter((p) => p.completed).length

    // Build items for duration-weighted progress calculation across library
    const progressByLesson = new Map(allProgress.map((p) => [p.lessonId, p]))
    const items = allLessons.map((l) => {
      const p = progressByLesson.get(l.id)
      return {
        durationSeconds: l.durationSeconds,
        watchedSeconds: p ? p.watchedSeconds : 0,
        completed: p ? Boolean(p.completed) : false,
      }
    })

    const overallCompletionPercentage = calculateDurationWeightedProgress(items)

    return {
      activeCourses,
      totalWatchedSeconds: Math.round(totalWatchedSeconds),
      completedLessons,
      totalLessons,
      overallCompletionPercentage,
    }
  }

  getRecentActivity(limit = 10): RecentActivityItem[] {
    const rows = this.db
      .select({
        progress: lessonProgress,
        lesson: lessons,
        course: courses,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
      .innerJoin(courses, eq(lessonProgress.courseId, courses.id))
      .orderBy(desc(lessonProgress.lastWatchedAt))
      .limit(limit)
      .all()

    return rows.map((r) => ({
      courseId: r.course.id,
      courseTitle: r.course.title,
      lessonId: r.lesson.id,
      lessonTitle: r.lesson.title,
      durationSeconds: r.lesson.durationSeconds,
      watchedSeconds: r.progress.watchedSeconds,
      completionPercentage: r.progress.completionPercentage,
      completed: Boolean(r.progress.completed),
      lastWatchedAt: r.progress.lastWatchedAt,
    }))
  }
}
