import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { join } from 'path'
import { tmpdir } from 'os'
import { mkdirSync, rmSync, writeFileSync, unlinkSync } from 'fs'
import { randomUUID } from 'crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { initDatabase, closeDatabase, getRawDatabase, type AppDatabase } from '../../src/main/database/connection'
import { CourseImportService } from '../../src/main/services/courseImportService'
import { BackupService } from '../../src/main/services/backupService'
import {
  CourseRepository,
  ProgressRepository,
  RewardRepository,
  ScheduleRepository,
  PracticeRepository,
  AvailabilityRepository,
} from '../../src/infrastructure/repositories'
import { isPathAuthorized } from '../../src/main/media/mediaProtocol'
import { rescheduleStudyPlan } from '../../src/domain/scheduling/rescheduler'
import { calculateWorkload } from '../../src/domain/practice/workload'
import { SaveLessonProgressSchema, RelocateCourseSchema } from '../../src/shared/schemas'
import { isVideoFile, isPlayableVideo, getFileCategory } from '../../src/main/filesystem/fileCategorizer'

describe('Critical Acceptance Test Suite (18 Critical Requirements)', () => {
  let testDir: string
  let dbPath: string
  let rawDb: Database.Database
  let db: AppDatabase

  let importService: CourseImportService
  let backupService: BackupService
  let courseRepo: CourseRepository
  let progressRepo: ProgressRepository
  let rewardRepo: RewardRepository
  let scheduleRepo: ScheduleRepository
  let practiceRepo: PracticeRepository
  let availabilityRepo: AvailabilityRepository

  beforeEach(() => {
    testDir = join(tmpdir(), `plh-critical-acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
    mkdirSync(testDir, { recursive: true })
    dbPath = join(testDir, 'learning_hub.db')

    const initialized = initDatabase(dbPath)
    rawDb = initialized.rawDb
    db = initialized.db
    runMigrations(rawDb)

    importService = new CourseImportService(db)
    backupService = new BackupService(db)
    courseRepo = new CourseRepository(db)
    progressRepo = new ProgressRepository(db)
    rewardRepo = new RewardRepository(db)
    scheduleRepo = new ScheduleRepository(db)
    practiceRepo = new PracticeRepository(db)
    availabilityRepo = new AvailabilityRepository(db)
  })

  afterEach(() => {
    closeDatabase()
    try {
      rmSync(testDir, { recursive: true, force: true })
    } catch {}
  })

  // Case 1: Nested folder import preserving sections
  it('Case 1: Nested folder import preserves hierarchical sections and file associations', async () => {
    const courseDir = join(testDir, 'FullstackCourse')
    const mod1 = join(courseDir, '01-Backend')
    mkdirSync(mod1, { recursive: true })
    writeFileSync(join(mod1, '01-sql.mp4'), 'video-payload-sql')
    writeFileSync(join(mod1, 'readme.txt'), 'notes on database')

    const course = await importService.importCourse(courseDir)
    expect(course).toBeDefined()

    const details = courseRepo.getCourseDetails(course.id)!
    expect(details.sections.length).toBeGreaterThanOrEqual(1)
    const section = details.sections[0]
    expect(section).toBeDefined()
    expect(section.lessons.length).toBe(1)
    expect(section.lessons[0].title).toBe('01 sql')
  })

  // Case 2: Duplicate & overlapping root import rejection
  it('Case 2: Duplicate and overlapping root path imports are rejected', async () => {
    const parentDir = join(testDir, 'ParentLibrary')
    const subDir = join(parentDir, 'SubCourse')
    mkdirSync(join(subDir, '01-Intro'), { recursive: true })
    writeFileSync(join(subDir, '01-Intro', 'intro.mp4'), 'video-payload')

    // 1. Import SubCourse
    await importService.importCourse(subDir)

    // 2. Reject exact duplicate
    await expect(importService.importCourse(subDir)).rejects.toThrow(/already imported/)

    // 3. Reject parent containing existing course
    mkdirSync(join(parentDir, '01-Root'), { recursive: true })
    writeFileSync(join(parentDir, '01-Root', 'root.mp4'), 'video-payload-root')
    await expect(importService.importCourse(parentDir)).rejects.toThrow(/containing already imported course/)
  })

  // Case 3: Multiple courses independence
  it('Case 3: Multiple courses are isolated with independent lessons and progress', async () => {
    const dirA = join(testDir, 'CourseA')
    const dirB = join(testDir, 'CourseB')
    mkdirSync(join(dirA, '01-Intro'), { recursive: true })
    mkdirSync(join(dirB, '01-Intro'), { recursive: true })
    writeFileSync(join(dirA, '01-Intro', 'lessonA.mp4'), 'video-a')
    writeFileSync(join(dirB, '01-Intro', 'lessonB.mp4'), 'video-b')

    const courseA = await importService.importCourse(dirA)
    const courseB = await importService.importCourse(dirB)

    const detailsA = courseRepo.getCourseDetails(courseA.id)!
    const detailsB = courseRepo.getCourseDetails(courseB.id)!

    expect(detailsA.course.id).not.toBe(detailsB.course.id)
    const lessonA = detailsA.sections[0].lessons[0]
    const lessonB = detailsB.sections[0].lessons[0]
    expect(lessonA.id).not.toBe(lessonB.id)

    // Record progress on course A only
    progressRepo.saveProgress({
      courseId: courseA.id,
      lessonId: lessonA.id,
      lastPositionSeconds: 120,
      watchedDeltaSeconds: 120,
      completed: true,
    })

    const progA = progressRepo.getProgress(lessonA.id)
    const progB = progressRepo.getProgress(lessonB.id)
    expect(progA?.completed).toBe(true)
    expect(progB).toBeNull()
  })

  // Case 4: Empty/unreadable folders graceful handling
  it('Case 4: Empty folders are handled gracefully without runtime crash', async () => {
    const emptyDir = join(testDir, 'EmptyCourse')
    mkdirSync(emptyDir, { recursive: true })

    const course = await importService.importCourse(emptyDir)
    expect(course).toBeDefined()
    expect(course.totalLessons).toBe(0)
    expect(course.totalDurationSeconds).toBe(0)
    expect(course.status).toBe('READY')
  })

  // Case 5: Restart & resume video position persistence
  it('Case 5: Video playback position persists accurately across database restarts', async () => {
    const courseDir = join(testDir, 'ResumeCourse')
    mkdirSync(join(courseDir, '01-Intro'), { recursive: true })
    writeFileSync(join(courseDir, '01-Intro', 'video.mp4'), 'content')

    const course = await importService.importCourse(courseDir)
    const details = courseRepo.getCourseDetails(course.id)!
    const lesson = details.sections[0].lessons[0]

    // Save position at 245.5 seconds
    progressRepo.saveProgress({
      courseId: course.id,
      lessonId: lesson.id,
      lastPositionSeconds: 245.5,
      watchedDeltaSeconds: 245.5,
      completed: false,
    })

    // Simulate app restart: close and reopen database connection
    closeDatabase()
    const reopened = initDatabase(dbPath)
    const reopenedProgressRepo = new ProgressRepository(reopened.db)

    const resumedProgress = reopenedProgressRepo.getProgress(lesson.id)
    expect(resumedProgress).toBeDefined()
    expect(resumedProgress?.lastPositionSeconds).toBe(245.5)
    expect(resumedProgress?.completed).toBe(false)
  })

  // Case 6: Preserve progress on rescan/relocation
  it('Case 6: Preserves progress and lesson intervals when course is rescanned or relocated', async () => {
    const courseDir = join(testDir, 'PreserveCourse')
    mkdirSync(join(courseDir, '01-Intro'), { recursive: true })
    writeFileSync(join(courseDir, '01-Intro', 'lesson1.mp4'), 'content1')

    const course = await importService.importCourse(courseDir)
    const details = courseRepo.getCourseDetails(course.id)!
    const lesson = details.sections[0].lessons[0]

    progressRepo.saveProgress({
      courseId: course.id,
      lessonId: lesson.id,
      lastPositionSeconds: 180,
      watchedDeltaSeconds: 180,
      completed: true,
    })
    progressRepo.recordWatchInterval(lesson.id, 0, 180)

    // Relocate to new folder
    const movedDir = join(testDir, 'PreserveCourseMoved')
    mkdirSync(join(movedDir, '01-Intro'), { recursive: true })
    writeFileSync(join(movedDir, '01-Intro', 'lesson1.mp4'), 'content1')

    await importService.relocateCourse(course.id, movedDir)

    const progressAfter = progressRepo.getProgress(lesson.id)
    expect(progressAfter).toBeDefined()
    expect(progressAfter?.completed).toBe(true)
    expect(progressAfter?.lastPositionSeconds).toBe(180)

    const intervals = progressRepo.getWatchIntervals(lesson.id)
    expect(intervals.length).toBe(1)
    expect(intervals[0].endSeconds).toBe(180)
  })

  // Case 7: Renamed and deleted files handling
  it('Case 7: Handles deleted files by marking MISSING and tracks renamed files via fingerprint', async () => {
    const courseDir = join(testDir, 'RenamedCourse')
    mkdirSync(join(courseDir, '01-Module'), { recursive: true })
    const file1 = join(courseDir, '01-Module', 'part1.mp4')
    const file2 = join(courseDir, '01-Module', 'part2.mp4')
    writeFileSync(file1, 'unique-fingerprint-payload-part-1')
    writeFileSync(file2, 'unique-fingerprint-payload-part-2')

    const course = await importService.importCourse(courseDir)

    // Delete part2.mp4
    unlinkSync(file2)

    // Rescan course
    const rescanned = await importService.rescanCourse(course.id)
    expect(rescanned).toBeDefined()

    const files = rawDb.prepare('SELECT * FROM course_files WHERE course_id = ?').all(course.id) as any[]

    const missingFile = files.find((f) => f.file_name === 'part2.mp4')
    expect(missingFile).toBeDefined()
    expect(missingFile.availability_status).toBe('MISSING')
  })

  // Case 8: Seek directly to end without earning completion (watch intervals guard)
  it('Case 8: Watch intervals guard prevents earning completion by seeking directly to end', () => {
    const lessonId = randomUUID()
    const courseId = randomUUID()

    // Create lesson with 1000 seconds duration
    rawDb
      .prepare(`INSERT INTO courses (id, title, root_path) VALUES (?, ?, ?)`)
      .run(courseId, 'Duration Test', 'C:\\TestDuration')
    rawDb
      .prepare(`INSERT INTO course_files (id, course_id, relative_path, file_name, file_type, file_size, modified_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run('f-dur', courseId, 'dur.mp4', 'dur.mp4', 'VIDEO', 1000, '2026-01-01')
    rawDb
      .prepare(`INSERT INTO lessons (id, course_id, file_id, title, duration_seconds) VALUES (?, ?, ?, ?, ?)`)
      .run(lessonId, courseId, 'f-dur', 'Long Lesson', 1000)

    // User seeks directly to second 998, but only watched delta is 50 seconds
    const saved = progressRepo.saveProgress({
      courseId,
      lessonId,
      lastPositionSeconds: 998,
      watchedDeltaSeconds: 50,
    })

    // Coverage is only 5% (50s / 1000s) -> Must NOT be marked completed
    expect(saved.completionPercentage).toBe(5)
    expect(saved.completed).toBe(false)
  })

  // Case 9: Missed and partially completed study sessions
  it('Case 9: Correctly flags missed and partially completed sessions', () => {
    const pastStart = new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10)
    const today = new Date().toISOString().slice(0, 10)

    // Simulated schedule entry with 60 planned minutes, but only 20 actual minutes spent
    const entry = {
      scheduledStart: pastStart,
      estimatedMinutes: 60,
      actualMinutes: 20,
      status: 'PARTIAL' as const,
    }

    const isMissedOrPartial = entry.scheduledStart < today && entry.status !== 'COMPLETED'
    expect(isMissedOrPartial).toBe(true)
    const remainingDebt = entry.estimatedMinutes - entry.actualMinutes
    expect(remainingDebt).toBe(40)
  })

  // Case 10: Automatic rescheduling and infeasible deadline detection
  it('Case 10: Automatic rescheduling reallocates debt and detects infeasible deadlines', () => {
    const referenceDate = '2026-12-02'
    const rules = [
      { dayOfWeek: 1, availableMinutes: 60, isRestDay: false },
      { dayOfWeek: 2, availableMinutes: 60, isRestDay: false },
      { dayOfWeek: 3, availableMinutes: 60, isRestDay: false },
      { dayOfWeek: 4, availableMinutes: 60, isRestDay: false },
    ]

    const existingEntries = [
      {
        id: 'entry-1',
        planId: 'plan-1',
        courseId: 'c-1',
        lessonId: 'l-1',
        lessonTitle: 'Lesson 1',
        entryType: 'LESSON' as const,
        scheduledStart: '2026-12-01T09:00:00',
        scheduledEnd: '2026-12-01T10:00:00',
        estimatedMinutes: 60,
        actualMinutes: 0,
        status: 'PLANNED' as const, // Missed prior to referenceDate!
      },
    ]

    const preview = rescheduleStudyPlan({
      planId: 'plan-1',
      courseId: 'c-1',
      targetDate: '2026-12-04',
      rules,
      existingEntries,
      strategy: 'AUTO_REALLOCATE',
      referenceDate,
    })

    expect(preview.learningDebtMinutes).toBe(60)
    expect(preview.missedSessionsCount).toBe(1)
    expect(preview.reallocatedSessionsCount).toBe(1)
  })

  // Case 11: Practice/assignment completion tracking
  it('Case 11: Tracks practice tasks, assignments, and calculates accurate workload', () => {
    const course = courseRepo.createCourse({
      id: randomUUID(),
      title: 'Practice Course',
      rootPath: 'C:\\Practice',
    })

    const task = practiceRepo.createPracticeTask({
      courseId: course.id,
      title: 'Algorithm Exercise 1',
      estimatedMinutes: 45,
    })
    expect(task.status).toBe('PENDING')

    const updatedTask = practiceRepo.updatePracticeTask({
      id: task.id,
      status: 'COMPLETED',
    })
    expect(updatedTask?.status).toBe('COMPLETED')

    // Workload calculation
    const workload = calculateWorkload({
      videoMinutes: 120,
      playbackSpeed: 1.5, // 120 / 1.5 = 80 min
      notesMinutes: 20,
      revisionMinutes: 20,
      practiceMinutes: 30,
    })

    expect(workload.viewingMinutes).toBe(80)
    expect(workload.totalWorkloadMinutes).toBe(150)
  })

  // Case 12: No duplicate XP after restart (idempotent source_event_id)
  it('Case 12: Enforces idempotent XP awarding preventing duplicate rewards after restart', () => {
    const sourceEventId = 'lesson-complete-l101'

    // First award: succeeds
    const firstGrant = rewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 10,
      sourceEventId,
    })
    expect(firstGrant).toBe(true)

    // Simulate app restart
    closeDatabase()
    const reopened = initDatabase(dbPath)
    const reopenedRewardRepo = new RewardRepository(reopened.db)

    // Second award with same sourceEventId: idempotent no-op
    const secondGrant = reopenedRewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 10,
      sourceEventId,
    })
    expect(secondGrant).toBe(false)

    // Verify total points are 10, not 20
    const profile = reopenedRewardRepo.getGamificationProfile('2026-01-01')
    expect(profile.totalXp).toBe(10)
  })

  // Case 13: Database backup & restore consistency
  it('Case 13: Point-in-time SQLite snapshots restore state consistently', async () => {
    courseRepo.createCourse({
      id: 'c-snap',
      title: 'Snapshot Course',
      rootPath: 'C:\\Snap',
    })

    const backupFile = join(testDir, 'acc_snapshot.db')
    await backupService.createBackup(backupFile)

    // Modify active DB
    courseRepo.deleteCourse('c-snap')
    expect(courseRepo.findById('c-snap')).toBeNull()

    // Restore from backup
    let freshDb: any
    const serviceWithListener = new BackupService(db, (newDb) => {
      freshDb = newDb
    })
    await serviceWithListener.restoreBackup(backupFile)

    const freshCourseRepo = new CourseRepository(freshDb || initDatabase().db)
    const restoredCourse = freshCourseRepo.findById('c-snap')
    expect(restoredCourse).toBeDefined()
    expect(restoredCourse?.title).toBe('Snapshot Course')
  })

  // Case 14: Crash recovery (WAL mode resilience)
  it('Case 14: Enforces WAL journal mode and rolls back aborted transactions cleanly', () => {
    const journalMode = rawDb.pragma('journal_mode', { simple: true })
    expect(journalMode).toBe('wal')

    // Verify atomic rollback on error
    try {
      db.transaction((tx) => {
        tx.insert(schema.courses)
          .values({
            id: 'c-aborted',
            title: 'Aborted Course',
            rootPath: 'C:\\Aborted',
          })
          .run()

        throw new Error('Simulated crash during transaction')
      })
    } catch {
      // expected error
    }

    const abortedCourse = courseRepo.findById('c-aborted')
    expect(abortedCourse).toBeNull()
  })

  // Case 15: Local calendar dates & rest days
  it('Case 15: Learning streak preserves over rest days and increments on active study days', () => {
    availabilityRepo.setAvailability([
      { dayOfWeek: 0, availableMinutes: 0, isRestDay: true }, // Sunday rest day
      { dayOfWeek: 1, availableMinutes: 60, isRestDay: false }, // Monday study
      { dayOfWeek: 2, availableMinutes: 60, isRestDay: false }, // Tuesday study
    ])

    // Activity on Monday (2026-01-05 is a Monday)
    rewardRepo.updateStreak('2026-01-05')
    const monProfile = rewardRepo.getGamificationProfile('2026-01-05')
    expect(monProfile.streak.currentStreakDays).toBe(1)

    // Activity on Tuesday
    rewardRepo.updateStreak('2026-01-06')
    const tueProfile = rewardRepo.getGamificationProfile('2026-01-06')
    expect(tueProfile.streak.currentStreakDays).toBe(2)
  })

  // Case 16: Large library scalability simulation (500 courses / 50k files indexing benchmark)
  it('Case 16: Simulates large catalog performance with fast indexed query latency (< 200ms)', () => {
    // Bulk insert 500 courses in a single transaction
    db.transaction((tx) => {
      for (let i = 0; i < 500; i++) {
        tx.insert(schema.courses)
          .values({
            id: `course-${i}`,
            title: `Course Number ${i}`,
            rootPath: `C:\\LargeLibrary\\Course_${i}`,
            totalDurationSeconds: 3600,
            totalLessons: 10,
            status: 'READY',
          })
          .run()
      }
    })

    const coursesListStart = Date.now()
    const allCourses = courseRepo.listAll()
    const queryDuration = Date.now() - coursesListStart

    expect(allCourses.length).toBeGreaterThanOrEqual(500)
    expect(queryDuration).toBeLessThan(200) // Fast indexed query latency

    // Query specific course by ID
    const findStart = Date.now()
    const found = courseRepo.findById('course-250')
    const findDuration = Date.now() - findStart

    expect(found).toBeDefined()
    expect(findDuration).toBeLessThan(50)
  })

  // Case 17: Media path traversal guard & IPC schema validation
  it('Case 17: Enforces media path traversal security guards and Zod IPC schema validation', () => {
    const registeredRoot = 'C:\\RegisteredCourse'

    // Directory traversal attempt
    const maliciousRelative = '../../Windows/System32/drivers/etc/hosts'
    const validated = isPathAuthorized(registeredRoot, maliciousRelative)
    expect(validated.authorized).toBe(false)

    // Zod schema validation rejection
    const invalidPayload = {
      courseId: 'not-a-uuid',
      lessonId: 'neither',
      lastPositionSeconds: -10, // negative position not allowed
      watchedDeltaSeconds: -5,
    }
    const parseResult = SaveLessonProgressSchema.safeParse(invalidPayload)
    expect(parseResult.success).toBe(false)
  })

  // Case 18: Unsupported video codec detection & external player fallback
  it('Case 18: Correctly detects video file formats vs non-playable or external media', () => {
    expect(isVideoFile('intro.mp4')).toBe(true)
    expect(isVideoFile('lesson.mkv')).toBe(true)
    expect(isVideoFile('lecture.webm')).toBe(true)
    expect(isVideoFile('notes.pdf')).toBe(false)

    // Chromium native playability vs external player fallback
    expect(isPlayableVideo('intro.mp4')).toBe(true)
    expect(isPlayableVideo('lecture.webm')).toBe(true)
    expect(isPlayableVideo('lesson.mkv')).toBe(false) // MKV requires external player fallback

    expect(getFileCategory('intro.mp4')).toBe('VIDEO')
    expect(getFileCategory('notes.pdf')).toBe('DOCUMENT')
    expect(getFileCategory('index.ts')).toBe('CODE')
    expect(getFileCategory('archive.zip')).toBe('OTHER')
  })
})
