import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import {
  CourseRepository,
  FileRepository,
  LessonRepository,
  ProgressRepository,
} from '../../src/infrastructure/repositories'

describe('ProgressRepository', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let courseRepo: CourseRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository
  let progressRepo: ProgressRepository

  const courseId = 'course-p1'
  const fileId = 'file-p1'
  const lessonId = 'lesson-p1'

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    courseRepo = new CourseRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
    progressRepo = new ProgressRepository(db)

    // Seed test course, file, and 100-second lesson
    courseRepo.createCourse({
      id: courseId,
      title: 'React Fundamentals',
      rootPath: 'D:\\Courses\\React',
    })
    fileRepo.createBatch([
      {
        id: fileId,
        courseId,
        relativePath: 'intro.mp4',
        fileName: 'intro.mp4',
        fileType: 'VIDEO',
        fileSize: 5000000,
        modifiedAt: new Date().toISOString(),
      },
    ])
    lessonRepo.createBatch([
      {
        id: lessonId,
        courseId,
        fileId,
        title: 'Introduction to React',
        durationSeconds: 100, // 100 seconds for easy percentage math
        sortOrder: 1,
      },
    ])
  })

  afterEach(() => {
    sqlite.close()
  })

  it('saves initial progress and accumulates watched duration', () => {
    const p1 = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 25,
      watchedDeltaSeconds: 25,
    })

    expect(p1.lastPositionSeconds).toBe(25)
    expect(p1.watchedSeconds).toBe(25)
    expect(p1.completionPercentage).toBe(25)
    expect(p1.completed).toBe(false)

    // Watch next 25 seconds
    const p2 = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 50,
      watchedDeltaSeconds: 25,
    })

    expect(p2.lastPositionSeconds).toBe(50)
    expect(p2.watchedSeconds).toBe(50)
    expect(p2.completionPercentage).toBe(50)
    expect(p2.completed).toBe(false)
  })

  it('automatically marks completed when reaching 90% threshold', () => {
    const p = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 92,
      watchedDeltaSeconds: 92,
    })

    expect(p.completionPercentage).toBe(92)
    expect(p.completed).toBe(true)
    expect(p.completedAt).not.toBeNull()
  })

  it('keeps a completed lesson complete during subsequent playback saves', () => {
    const completed = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 30,
      watchedDeltaSeconds: 30,
      completed: true,
    })
    expect(completed.completed).toBe(true)

    const subsequentPlaybackSave = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 35,
      watchedDeltaSeconds: 5,
      completed: false,
    })

    expect(subsequentPlaybackSave.completed).toBe(true)
    expect(subsequentPlaybackSave.completedAt).toBe(completed.completedAt)
  })

  it('recovers completed state from its timestamp if a later save cleared the flag', () => {
    const completedAt = '2026-12-05T12:00:00.000Z'
    db.insert(schema.lessonProgress)
      .values({
        id: 'progress-p1',
        courseId,
        lessonId,
        lastPositionSeconds: 30,
        watchedSeconds: 30,
        completionPercentage: 30,
        completed: false,
        completedAt,
      })
      .run()

    expect(progressRepo.getProgress(lessonId)?.completed).toBe(true)

    const recovered = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 35,
      watchedDeltaSeconds: 5,
      completed: false,
    })

    expect(recovered.completed).toBe(true)
    expect(recovered.completedAt).toBe(completedAt)
  })

  it('records and retrieves watch intervals', () => {
    progressRepo.recordWatchInterval(lessonId, 0, 30)
    progressRepo.recordWatchInterval(lessonId, 30, 60)

    const intervals = progressRepo.getWatchIntervals(lessonId)
    expect(intervals).toHaveLength(2)
    expect(intervals[0].startSeconds).toBe(0)
    expect(intervals[0].endSeconds).toBe(30)
    expect(intervals[1].startSeconds).toBe(30)
    expect(intervals[1].endSeconds).toBe(60)
  })

  it('computes course progress summary accurately', () => {
    // Add second lesson (100 seconds)
    lessonRepo.createBatch([
      {
        id: 'lesson-p2',
        courseId,
        fileId,
        title: 'Component State',
        durationSeconds: 100,
        sortOrder: 2,
      },
    ])

    // Complete lesson 1
    progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 95,
      watchedDeltaSeconds: 95,
    })

    const summary = progressRepo.getCourseProgressSummary(courseId)
    expect(summary.totalLessons).toBe(2)
    expect(summary.completedLessons).toBe(1)
    expect(summary.completionPercentage).toBe(50)
  })
})
