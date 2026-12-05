import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { eq } from 'drizzle-orm'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import {
  CourseRepository,
  FileRepository,
  LessonRepository,
  ProgressRepository,
} from '../../src/infrastructure/repositories'

describe('Dashboard Stats and Progress Queries', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let courseRepo: CourseRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository
  let progressRepo: ProgressRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    courseRepo = new CourseRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
    progressRepo = new ProgressRepository(db)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('returns null and empty metrics when no courses exist', () => {
    expect(progressRepo.getMostRecentLesson()).toBeNull()
    const metrics = progressRepo.getLibraryMetrics()
    expect(metrics).toEqual({
      activeCourses: 0,
      totalWatchedSeconds: 0,
      completedLessons: 0,
      totalLessons: 0,
      overallCompletionPercentage: 0,
    })
    expect(progressRepo.getRecentActivity()).toEqual([])
  })

  it('queries getMostRecentLesson correctly', () => {
    const course = courseRepo.createCourse({
      id: 'c1',
      title: 'Course 1',
      rootPath: 'C:\\test\\c1',
    })

    fileRepo.createBatch([
      {
        id: 'f1',
        courseId: 'c1',
        relativePath: '01-intro.mp4',
        fileName: '01-intro.mp4',
        fileType: 'VIDEO',
        fileSize: 1000,
        modifiedAt: new Date().toISOString(),
      },
      {
        id: 'f2',
        courseId: 'c1',
        relativePath: '02-lesson.mp4',
        fileName: '02-lesson.mp4',
        fileType: 'VIDEO',
        fileSize: 1000,
        modifiedAt: new Date().toISOString(),
      },
    ])

    lessonRepo.createBatch([
      {
        id: 'l1',
        courseId: 'c1',
        fileId: 'f1',
        title: 'Lesson 1',
        durationSeconds: 200,
        sortOrder: 1,
      },
      {
        id: 'l2',
        courseId: 'c1',
        fileId: 'f2',
        title: 'Lesson 2',
        durationSeconds: 300,
        sortOrder: 2,
      },
    ])

    // Watch lesson 1 first
    progressRepo.saveProgress({
      courseId: 'c1',
      lessonId: 'l1',
      lastPositionSeconds: 50,
      watchedDeltaSeconds: 50,
    })

    // Watch lesson 2 second
    progressRepo.saveProgress({
      courseId: 'c1',
      lessonId: 'l2',
      lastPositionSeconds: 120,
      watchedDeltaSeconds: 120,
    })

    const mostRecent = progressRepo.getMostRecentLesson()
    expect(mostRecent).not.toBeNull()
    expect(mostRecent?.course.id).toBe('c1')
    expect(mostRecent?.lesson.id).toBe('l2')
    expect(mostRecent?.lesson.title).toBe('Lesson 2')
    expect(mostRecent?.progress.lastPositionSeconds).toBe(120)
    expect(mostRecent?.progress.watchedSeconds).toBe(120)
  })

  it('calculates getLibraryMetrics accurately across multiple courses', () => {
    courseRepo.createCourse({
      id: 'c1',
      title: 'Course 1',
      rootPath: 'C:\\test\\c1',
    })
    courseRepo.createCourse({
      id: 'c2',
      title: 'Course 2',
      rootPath: 'C:\\test\\c2',
    })

    fileRepo.createBatch([
      {
        id: 'f1',
        courseId: 'c1',
        relativePath: 'c1-1.mp4',
        fileName: 'c1-1.mp4',
        fileType: 'VIDEO',
        fileSize: 1000,
        modifiedAt: new Date().toISOString(),
      },
      {
        id: 'f2',
        courseId: 'c2',
        relativePath: 'c2-1.mp4',
        fileName: 'c2-1.mp4',
        fileType: 'VIDEO',
        fileSize: 1000,
        modifiedAt: new Date().toISOString(),
      },
    ])

    lessonRepo.createBatch([
      {
        id: 'l1',
        courseId: 'c1',
        fileId: 'f1',
        title: 'Course 1 Lesson',
        durationSeconds: 100,
        sortOrder: 1,
      },
      {
        id: 'l2',
        courseId: 'c2',
        fileId: 'f2',
        title: 'Course 2 Lesson',
        durationSeconds: 100,
        sortOrder: 1,
      },
    ])

    // Lesson 1: 100s watched (100% completed)
    progressRepo.saveProgress({
      courseId: 'c1',
      lessonId: 'l1',
      lastPositionSeconds: 100,
      watchedDeltaSeconds: 100,
      completed: true,
    })

    // Lesson 2: 50s watched
    progressRepo.saveProgress({
      courseId: 'c2',
      lessonId: 'l2',
      lastPositionSeconds: 50,
      watchedDeltaSeconds: 50,
    })

    const metrics = progressRepo.getLibraryMetrics()
    expect(metrics.activeCourses).toBe(2)
    expect(metrics.totalLessons).toBe(2)
    expect(metrics.completedLessons).toBe(1)
    expect(metrics.totalWatchedSeconds).toBe(150)
    // Duration-weighted progress: (100 + 50) / 200 = 75%
    expect(metrics.overallCompletionPercentage).toBe(75)
  })

  it('queries getRecentActivity sorted by lastWatchedAt descending', () => {
    courseRepo.createCourse({
      id: 'c1',
      title: 'Course Alpha',
      rootPath: 'C:\\test\\c1',
    })

    fileRepo.createBatch([
      {
        id: 'f1',
        courseId: 'c1',
        relativePath: 'c1-1.mp4',
        fileName: 'c1-1.mp4',
        fileType: 'VIDEO',
        fileSize: 1000,
        modifiedAt: new Date().toISOString(),
      },
      {
        id: 'f2',
        courseId: 'c1',
        relativePath: 'c1-2.mp4',
        fileName: 'c1-2.mp4',
        fileType: 'VIDEO',
        fileSize: 1000,
        modifiedAt: new Date().toISOString(),
      },
    ])

    lessonRepo.createBatch([
      {
        id: 'l1',
        courseId: 'c1',
        fileId: 'f1',
        title: 'Alpha 1',
        durationSeconds: 100,
        sortOrder: 1,
      },
      {
        id: 'l2',
        courseId: 'c1',
        fileId: 'f2',
        title: 'Alpha 2',
        durationSeconds: 200,
        sortOrder: 2,
      },
    ])

    progressRepo.saveProgress({
      courseId: 'c1',
      lessonId: 'l1',
      lastPositionSeconds: 30,
      watchedDeltaSeconds: 30,
    })

    progressRepo.saveProgress({
      courseId: 'c1',
      lessonId: 'l2',
      lastPositionSeconds: 80,
      watchedDeltaSeconds: 80,
    })

    // Explicitly order timestamps so sort order is deterministic regardless of clock resolution
    db.update(schema.lessonProgress)
      .set({ lastWatchedAt: '2026-01-01T10:00:00Z' })
      .where(eq(schema.lessonProgress.lessonId, 'l1'))
      .run()

    db.update(schema.lessonProgress)
      .set({ lastWatchedAt: '2026-01-02T10:00:00Z' })
      .where(eq(schema.lessonProgress.lessonId, 'l2'))
      .run()

    const activity = progressRepo.getRecentActivity(5)
    expect(activity.length).toBe(2)
    expect(activity[0].lessonId).toBe('l2')
    expect(activity[0].lessonTitle).toBe('Alpha 2')
    expect(activity[0].courseTitle).toBe('Course Alpha')
    expect(activity[1].lessonId).toBe('l1')
  })
})
