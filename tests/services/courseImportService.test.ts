import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { CourseImportService } from '../../src/main/services/courseImportService'
import {
  CourseRepository,
  SectionRepository,
  FileRepository,
  LessonRepository,
  ProgressRepository,
} from '../../src/infrastructure/repositories'
import { writeFileSync, mkdirSync, rmSync, unlinkSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

describe('CourseImportService', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let importService: CourseImportService
  let courseRepo: CourseRepository
  let sectionRepo: SectionRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository
  let progressRepo: ProgressRepository

  const fixtureDir = join(tmpdir(), 'plh-service-fixture-' + Date.now())

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })

    importService = new CourseImportService(db)
    courseRepo = new CourseRepository(db)
    sectionRepo = new SectionRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
    progressRepo = new ProgressRepository(db)

    // Set up disk fixture
    mkdirSync(join(fixtureDir, 'Section 1'), { recursive: true })
    mkdirSync(join(fixtureDir, 'Section 2'), { recursive: true })

    writeFileSync(join(fixtureDir, 'Section 1', 'lesson1.mp4'), 'video 1 content')
    writeFileSync(join(fixtureDir, 'Section 1', 'notes.md'), '# Notes')
    writeFileSync(join(fixtureDir, 'Section 2', 'lesson2.mp4'), 'video 2 content')
  })

  afterEach(() => {
    sqlite.close()
    rmSync(fixtureDir, { recursive: true, force: true })
  })

  it('imports course and creates sections, files, and lessons in database', async () => {
    const course = await importService.importCourse(fixtureDir)

    expect(course.id).toBeDefined()
    expect(course.rootPath).toBeDefined()
    expect(course.totalLessons).toBe(2)

    // Check sections in database
    const sections = sectionRepo.findByCourseId(course.id)
    expect(sections).toHaveLength(2)

    // Check files in database
    const files = fileRepo.findByCourseId(course.id)
    expect(files).toHaveLength(3)

    // Check lessons in database
    const lessons = lessonRepo.findByCourseId(course.id)
    expect(lessons).toHaveLength(2)
  })

  it('rejects duplicate import of the same folder', async () => {
    await importService.importCourse(fixtureDir)

    await expect(importService.importCourse(fixtureDir)).rejects.toThrow(
      /Course already imported/
    )
  })

  it('rejects overlapping subfolder import', async () => {
    await importService.importCourse(fixtureDir)

    const subfolder = join(fixtureDir, 'Section 1')
    await expect(importService.importCourse(subfolder)).rejects.toThrow(
      /Cannot import folder inside an existing course root/
    )
  })

  it('incrementally rescans course when files are added or deleted while preserving progress', async () => {
    const course = await importService.importCourse(fixtureDir)
    const initialLessons = lessonRepo.findByCourseId(course.id)
    expect(initialLessons).toHaveLength(2)

    // Record progress on lesson 1
    progressRepo.saveProgress({
      courseId: course.id,
      lessonId: initialLessons[0].id,
      lastPositionSeconds: 45,
      watchedDeltaSeconds: 45,
    })

    const initialProgress = progressRepo.getProgress(initialLessons[0].id)
    expect(initialProgress?.lastPositionSeconds).toBe(45)

    // Add a 3rd video lesson on disk
    writeFileSync(join(fixtureDir, 'Section 2', 'lesson3.mp4'), 'video 3 content')

    // Delete notes.md on disk
    unlinkSync(join(fixtureDir, 'Section 1', 'notes.md'))

    // Trigger rescan
    const updatedCourse = await importService.rescanCourse(course.id)
    expect(updatedCourse.totalLessons).toBe(3)

    // Verify progress on lesson 1 was preserved
    const preservedProgress = progressRepo.getProgress(initialLessons[0].id)
    expect(preservedProgress?.lastPositionSeconds).toBe(45)

    // Verify deleted file is marked MISSING
    const files = fileRepo.findByCourseId(course.id)
    const deletedFile = files.find((f) => f.fileName === 'notes.md')
    expect(deletedFile?.availabilityStatus).toBe('MISSING')
  })
})
