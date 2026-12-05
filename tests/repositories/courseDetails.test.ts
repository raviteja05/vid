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
  ProgressRepository,
} from '../../src/infrastructure/repositories'

describe('Course Details Tree Hierarchy', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let courseRepo: CourseRepository
  let sectionRepo: SectionRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository
  let progressRepo: ProgressRepository

  const courseId = 'course-hierarchy-test'

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })

    courseRepo = new CourseRepository(db)
    sectionRepo = new SectionRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
    progressRepo = new ProgressRepository(db)

    // 1. Create course
    courseRepo.createCourse({
      id: courseId,
      title: 'Fullstack Web Development',
      rootPath: 'C:\\Courses\\WebDev',
    })

    // 2. Create sections: Section 1 (root), Section 2 (root), Section 2.1 (child of Section 2)
    sectionRepo.createBatch([
      {
        id: 'sec-1',
        courseId,
        parentSectionId: null,
        name: '01 Frontend Basics',
        relativePath: '01-frontend',
        sortOrder: 1,
      },
      {
        id: 'sec-2',
        courseId,
        parentSectionId: null,
        name: '02 Backend APIs',
        relativePath: '02-backend',
        sortOrder: 2,
      },
      {
        id: 'sec-2-1',
        courseId,
        parentSectionId: 'sec-2',
        name: 'Databases',
        relativePath: '02-backend/databases',
        sortOrder: 3,
      },
    ])

    // 3. Create files: 1 in root, 1 in sec-1, 1 in sec-2, 1 in sec-2-1
    fileRepo.createBatch([
      {
        id: 'f-root',
        courseId,
        sectionId: null,
        relativePath: 'syllabus.pdf',
        fileName: 'syllabus.pdf',
        fileType: 'DOCUMENT',
        fileSize: 1024,
        modifiedAt: new Date().toISOString(),
      },
      {
        id: 'f-v1',
        courseId,
        sectionId: 'sec-1',
        relativePath: '01-frontend/html.mp4',
        fileName: 'html.mp4',
        fileType: 'VIDEO',
        fileSize: 50000000,
        modifiedAt: new Date().toISOString(),
      },
      {
        id: 'f-v2',
        courseId,
        sectionId: 'sec-2',
        relativePath: '02-backend/server.mp4',
        fileName: 'server.mp4',
        fileType: 'VIDEO',
        fileSize: 60000000,
        modifiedAt: new Date().toISOString(),
      },
      {
        id: 'f-v3',
        courseId,
        sectionId: 'sec-2-1',
        relativePath: '02-backend/databases/sql.mp4',
        fileName: 'sql.mp4',
        fileType: 'VIDEO',
        fileSize: 45000000,
        modifiedAt: new Date().toISOString(),
      },
    ])

    // 4. Create lessons
    lessonRepo.createBatch([
      {
        id: 'l-1',
        courseId,
        sectionId: 'sec-1',
        fileId: 'f-v1',
        title: 'HTML & CSS Intro',
        durationSeconds: 600, // 10m
        sortOrder: 1,
      },
      {
        id: 'l-2',
        courseId,
        sectionId: 'sec-2',
        fileId: 'f-v2',
        title: 'Express Server Setup',
        durationSeconds: 1200, // 20m
        sortOrder: 2,
      },
      {
        id: 'l-3',
        courseId,
        sectionId: 'sec-2-1',
        fileId: 'f-v3',
        title: 'SQL Schema Design',
        durationSeconds: 900, // 15m
        sortOrder: 3,
      },
    ])

    // 5. Complete lesson 1
    progressRepo.saveProgress({
      courseId,
      lessonId: 'l-1',
      lastPositionSeconds: 600,
      watchedDeltaSeconds: 600,
      completed: true,
    })
  })

  afterEach(() => {
    sqlite.close()
  })

  it('assembles complete course tree with nested subsections', () => {
    const details = courseRepo.getCourseDetails(courseId)
    expect(details).not.toBeNull()

    // Root files
    expect(details?.rootFiles).toHaveLength(1)
    expect(details?.rootFiles[0].fileName).toBe('syllabus.pdf')

    // Root sections
    expect(details?.sections).toHaveLength(2)

    // Section 1
    const sec1 = details?.sections.find((s) => s.id === 'sec-1')
    expect(sec1).toBeDefined()
    expect(sec1?.lessons).toHaveLength(1)
    expect(sec1?.lessons[0].title).toBe('HTML & CSS Intro')
    expect(sec1?.lessons[0].completed).toBe(true)
    expect(sec1?.totalDurationSeconds).toBe(600)
    expect(sec1?.subsections).toHaveLength(0)

    // Section 2
    const sec2 = details?.sections.find((s) => s.id === 'sec-2')
    expect(sec2).toBeDefined()
    expect(sec2?.lessons).toHaveLength(1)
    expect(sec2?.lessons[0].title).toBe('Express Server Setup')
    expect(sec2?.lessons[0].completed).toBe(false)
    expect(sec2?.totalDurationSeconds).toBe(1200)

    // Nested subsection in Section 2
    expect(sec2?.subsections).toHaveLength(1)
    const subSec = sec2?.subsections[0]
    expect(subSec?.name).toBe('Databases')
    expect(subSec?.lessons).toHaveLength(1)
    expect(subSec?.lessons[0].title).toBe('SQL Schema Design')
    expect(subSec?.totalDurationSeconds).toBe(900)

    // Overall progress summary
    expect(details?.progressSummary.totalLessons).toBe(3)
    expect(details?.progressSummary.completedLessons).toBe(1)
    expect(details?.progressSummary.completionPercentage).toBe(33)
  })

  it('returns null for non-existent course', () => {
    const details = courseRepo.getCourseDetails('non-existent-course-id')
    expect(details).toBeNull()
  })
})
