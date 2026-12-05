import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import {
  CourseRepository,
  SectionRepository,
  FileRepository,
  LessonRepository,
} from '../../src/infrastructure/repositories'

describe('CourseRepository and Hierarchy Cascade', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let courseRepo: CourseRepository
  let sectionRepo: SectionRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    courseRepo = new CourseRepository(db)
    sectionRepo = new SectionRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('creates, retrieves, and lists courses', () => {
    const course = courseRepo.createCourse({
      id: 'c1-uuid',
      title: 'Mastering TypeScript',
      rootPath: 'D:\\Courses\\TS',
      description: 'Comprehensive guide',
      totalDurationSeconds: 3600,
      totalLessons: 10,
    })

    expect(course.id).toBe('c1-uuid')
    expect(course.title).toBe('Mastering TypeScript')
    expect(course.rootPath).toBe('D:\\Courses\\TS')

    const byId = courseRepo.findById('c1-uuid')
    expect(byId).not.toBeNull()
    expect(byId?.title).toBe('Mastering TypeScript')

    const byPath = courseRepo.findByRootPath('D:\\Courses\\TS')
    expect(byPath).not.toBeNull()
    expect(byPath?.id).toBe('c1-uuid')

    const all = courseRepo.listAll()
    expect(all).toHaveLength(1)
  })

  it('cascades deletion across sections, files, and lessons', () => {
    // 1. Create course
    courseRepo.createCourse({
      id: 'c-cascade',
      title: 'Python Essentials',
      rootPath: 'D:\\Courses\\Python',
    })

    // 2. Add section
    sectionRepo.createBatch([
      {
        id: 'sec-1',
        courseId: 'c-cascade',
        name: '01 Introduction',
        relativePath: '01-intro',
        sortOrder: 1,
      },
    ])

    // 3. Add file
    fileRepo.createBatch([
      {
        id: 'f-1',
        courseId: 'c-cascade',
        sectionId: 'sec-1',
        relativePath: '01-intro/welcome.mp4',
        fileName: 'welcome.mp4',
        fileType: 'VIDEO',
        fileSize: 1048576,
        modifiedAt: new Date().toISOString(),
      },
    ])

    // 4. Add lesson
    lessonRepo.createBatch([
      {
        id: 'l-1',
        courseId: 'c-cascade',
        sectionId: 'sec-1',
        fileId: 'f-1',
        title: 'Welcome to Python',
        durationSeconds: 300,
        sortOrder: 1,
      },
    ])

    expect(sectionRepo.findByCourseId('c-cascade')).toHaveLength(1)
    expect(fileRepo.findByCourseId('c-cascade')).toHaveLength(1)
    expect(lessonRepo.findByCourseId('c-cascade')).toHaveLength(1)

    // 5. Delete course -> CASCADE
    const deleted = courseRepo.deleteCourse('c-cascade')
    expect(deleted).toBe(true)

    expect(courseRepo.findById('c-cascade')).toBeNull()
    expect(sectionRepo.findByCourseId('c-cascade')).toHaveLength(0)
    expect(fileRepo.findByCourseId('c-cascade')).toHaveLength(0)
    expect(lessonRepo.findByCourseId('c-cascade')).toHaveLength(0)
  })

  it('relocates course to new root path', () => {
    courseRepo.createCourse({
      id: 'c-reloc',
      title: 'Java Masterclass',
      rootPath: 'D:\\OldPath\\Java',
    })

    const relocated = courseRepo.relocateCourse('c-reloc', 'E:\\NewPath\\Java')
    expect(relocated).not.toBeNull()
    expect(relocated?.rootPath).toBe('E:\\NewPath\\Java')
  })
})
