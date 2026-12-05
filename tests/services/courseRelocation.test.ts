import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { join } from 'path'
import { tmpdir } from 'os'
import { mkdirSync, rmSync, writeFileSync } from 'fs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { CourseImportService } from '../../src/main/services/courseImportService'
import { CourseRepository, ProgressRepository } from '../../src/infrastructure/repositories'
import { initDatabase, closeDatabase, type AppDatabase } from '../../src/main/database/connection'

describe('Course Relocation Engine', () => {
  let testDir: string
  let dbPath: string
  let rawDb: Database.Database
  let db: AppDatabase
  let importService: CourseImportService
  let courseRepo: CourseRepository
  let progressRepo: ProgressRepository

  let course1Dir: string
  let course2Dir: string
  let newRelocatedDir: string

  beforeEach(async () => {
    testDir = join(tmpdir(), `plh-reloc-test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
    mkdirSync(testDir, { recursive: true })
    dbPath = join(testDir, 'learning_hub.db')

    const initialized = initDatabase(dbPath)
    rawDb = initialized.rawDb
    db = initialized.db
    runMigrations(rawDb)

    importService = new CourseImportService(db)
    courseRepo = new CourseRepository(db)
    progressRepo = new ProgressRepository(db)

    // Set up course1 folder
    course1Dir = join(testDir, 'CourseOne')
    mkdirSync(join(course1Dir, '01-Intro'), { recursive: true })
    writeFileSync(join(course1Dir, '01-Intro', 'lesson1.mp4'), 'video-stream-content-lesson-1')
    writeFileSync(join(course1Dir, '01-Intro', 'lesson2.mp4'), 'video-stream-content-lesson-2')

    // Set up course2 folder
    course2Dir = join(testDir, 'CourseTwo')
    mkdirSync(join(course2Dir, '01-Start'), { recursive: true })
    writeFileSync(join(course2Dir, '01-Start', 'overview.mp4'), 'video-stream-content-course2')

    // New target directory for relocation
    newRelocatedDir = join(testDir, 'ExternalDrive', 'CourseOneMoved')
    mkdirSync(join(newRelocatedDir, '01-Intro'), { recursive: true })
    writeFileSync(join(newRelocatedDir, '01-Intro', 'lesson1.mp4'), 'video-stream-content-lesson-1')
    writeFileSync(join(newRelocatedDir, '01-Intro', 'lesson2.mp4'), 'video-stream-content-lesson-2')
  })

  afterEach(() => {
    closeDatabase()
    try {
      rmSync(testDir, { recursive: true, force: true })
    } catch {}
  })

  it('relocates course to new directory and preserves existing lesson IDs and watched progress', async () => {
    // 1. Import CourseOne
    const importedCourse = await importService.importCourse(course1Dir)
    expect(importedCourse.id).toBeDefined()

    // 2. Fetch lessons and record progress on lesson 1
    const details = courseRepo.getCourseDetails(importedCourse.id)!
    expect(details.sections.length).toBe(1)
    const firstLesson = details.sections[0].lessons[0]
    expect(firstLesson).toBeDefined()

    progressRepo.saveProgress({
      courseId: importedCourse.id,
      lessonId: firstLesson.id,
      lastPositionSeconds: 150,
      watchedDeltaSeconds: 150,
      completed: false,
    })

    const initialProgress = progressRepo.getProgress(firstLesson.id)
    expect(initialProgress).toBeDefined()
    expect(initialProgress?.lastPositionSeconds).toBe(150)

    // 3. Relocate course to newRelocatedDir
    const relocatedCourse = await importService.relocateCourse(importedCourse.id, newRelocatedDir)
    expect(relocatedCourse.rootPath).toBe(newRelocatedDir)

    // 4. Verify progress is preserved for firstLesson
    const detailsAfter = courseRepo.getCourseDetails(importedCourse.id)!
    const lessonAfter = detailsAfter.sections[0].lessons.find((l) => l.title === firstLesson.title)
    expect(lessonAfter).toBeDefined()
    expect(lessonAfter?.id).toBe(firstLesson.id)

    const preservedProgress = progressRepo.getProgress(firstLesson.id)
    expect(preservedProgress).toBeDefined()
    expect(preservedProgress?.lastPositionSeconds).toBe(150)
  })

  it('rejects relocation if destination folder does not exist on disk', async () => {
    const importedCourse = await importService.importCourse(course1Dir)
    const nonExistentPath = join(testDir, 'DoesNot', 'Exist')

    await expect(
      importService.relocateCourse(importedCourse.id, nonExistentPath)
    ).rejects.toThrow(/does not exist/)
  })

  it('rejects relocation if destination overlaps with another imported course', async () => {
    const c1 = await importService.importCourse(course1Dir)
    await importService.importCourse(course2Dir)

    // Try to relocate c1 into course2Dir
    await expect(
      importService.relocateCourse(c1.id, course2Dir)
    ).rejects.toThrow(/Another course is already registered/)
  })
})
