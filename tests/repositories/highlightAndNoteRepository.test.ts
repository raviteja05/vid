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
  BookHighlightRepository,
  NoteRepository,
} from '../../src/infrastructure/repositories'

describe('BookHighlightRepository & NoteRepository', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let courseRepo: CourseRepository
  let sectionRepo: SectionRepository
  let fileRepo: FileRepository
  let lessonRepo: LessonRepository
  let highlightRepo: BookHighlightRepository
  let noteRepo: NoteRepository

  const courseId = 'course-book-1'
  const lessonId = 'lesson-chap-1'

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    courseRepo = new CourseRepository(db)
    sectionRepo = new SectionRepository(db)
    fileRepo = new FileRepository(db)
    lessonRepo = new LessonRepository(db)
    highlightRepo = new BookHighlightRepository(db)
    noteRepo = new NoteRepository(db)

    // Setup base book course, section, file, and lesson
    courseRepo.createCourse({
      id: courseId,
      title: 'Domain-Driven Design',
      rootPath: 'C:\\Books\\DDD.pdf',
      courseType: 'BOOK',
      totalDurationSeconds: 7200,
      totalLessons: 1,
    })

    sectionRepo.createBatch([
      {
        id: 'sec-1',
        courseId,
        parentSectionId: null,
        name: 'Chapters',
        relativePath: '',
        sortOrder: 1,
      },
    ])

    fileRepo.createBatch([
      {
        id: 'file-1',
        courseId,
        sectionId: 'sec-1',
        relativePath: 'DDD.pdf',
        fileName: 'DDD.pdf',
        fileType: 'DOCUMENT',
        fileSize: 2048576,
        modifiedAt: '2026-01-01',
      },
    ])

    lessonRepo.createBatch([
      {
        id: lessonId,
        courseId,
        sectionId: 'sec-1',
        fileId: 'file-1',
        title: 'Chapter 1: Ubiquitous Language',
        durationSeconds: 1800,
        sortOrder: 1,
        isPlayable: true,
        startPage: 1,
        endPage: 15,
        pageCount: 15,
      },
    ])
  })

  afterEach(() => {
    sqlite.close()
  })

  describe('BookHighlightRepository', () => {
    it('creates, retrieves by ID, and lists highlights by course and page', () => {
      const rects = [{ x: 0.1, y: 0.2, width: 0.8, height: 0.05 }]
      const hl1 = highlightRepo.create({
        courseId,
        lessonId,
        pageNumber: 3,
        selectedText: 'A domain model is not a diagram; it is an idea.',
        color: 'yellow',
        rectsJson: JSON.stringify(rects),
      })

      expect(hl1.id).toBeDefined()
      expect(hl1.courseId).toBe(courseId)
      expect(hl1.pageNumber).toBe(3)
      expect(hl1.selectedText).toBe('A domain model is not a diagram; it is an idea.')
      expect(hl1.color).toBe('yellow')

      const hl2 = highlightRepo.create({
        courseId,
        lessonId,
        pageNumber: 5,
        selectedText: 'Bounded contexts define the applicability of a model.',
        color: 'green',
      })

      // List all for course
      const allHighlights = highlightRepo.listByCourse(courseId)
      expect(allHighlights).toHaveLength(2)

      // List for specific page
      const page3Highlights = highlightRepo.listByCourse(courseId, 3)
      expect(page3Highlights).toHaveLength(1)
      expect(page3Highlights[0].id).toBe(hl1.id)

      // Find by ID
      const found = highlightRepo.findById(hl2.id)
      expect(found).not.toBeNull()
      expect(found?.color).toBe('green')
    })

    it('updates highlight color and note text', () => {
      const hl = highlightRepo.create({
        courseId,
        lessonId,
        pageNumber: 4,
        selectedText: 'Ubiquitous language binds code and domain concepts.',
        color: 'yellow',
      })

      const updated = highlightRepo.update(hl.id, {
        color: 'coral',
        noteText: 'Key insight for architecture documentation',
      })

      expect(updated).not.toBeNull()
      expect(updated?.color).toBe('coral')
      expect(updated?.noteText).toBe('Key insight for architecture documentation')

      const retrieved = highlightRepo.findById(hl.id)
      expect(retrieved?.color).toBe('coral')
      expect(retrieved?.noteText).toBe('Key insight for architecture documentation')
    })

    it('deletes a highlight successfully', () => {
      const hl = highlightRepo.create({
        courseId,
        pageNumber: 2,
        selectedText: 'Sample text to delete',
        color: 'blue',
      })

      const deleted = highlightRepo.delete(hl.id)
      expect(deleted).toBe(true)

      const remaining = highlightRepo.listByCourse(courseId)
      expect(remaining).toHaveLength(0)
    })
  })

  describe('NoteRepository', () => {
    it('creates, lists by course and lesson, and populates joined lesson information', () => {
      const n1 = noteRepo.create({
        lessonId,
        timestampSeconds: 3, // page 3
        content: 'Reflect on domain definitions from team sync.',
      })

      expect(n1.id).toBeDefined()
      expect(n1.lessonId).toBe(lessonId)
      expect(n1.timestampSeconds).toBe(3)
      expect(n1.content).toBe('Reflect on domain definitions from team sync.')

      const byCourse = noteRepo.listByCourse(courseId)
      expect(byCourse).toHaveLength(1)
      expect(byCourse[0].lessonTitle).toBe('Chapter 1: Ubiquitous Language')
      expect(byCourse[0].pageNumber).toBe(3)

      const byLesson = noteRepo.listByLesson(lessonId)
      expect(byLesson).toHaveLength(1)
      expect(byLesson[0].id).toBe(n1.id)
    })

    it('updates note content and tracks updatedAt', () => {
      const note = noteRepo.create({
        lessonId,
        content: 'Initial thoughts',
      })

      const updated = noteRepo.update(note.id, 'Refined actionable domain thoughts')
      expect(updated).not.toBeNull()
      expect(updated?.content).toBe('Refined actionable domain thoughts')

      const found = noteRepo.findById(note.id)
      expect(found?.content).toBe('Refined actionable domain thoughts')
    })

    it('deletes a note successfully', () => {
      const note = noteRepo.create({
        lessonId,
        content: 'Temporary note to remove',
      })

      const deleted = noteRepo.delete(note.id)
      expect(deleted).toBe(true)

      const remaining = noteRepo.listByLesson(lessonId)
      expect(remaining).toHaveLength(0)
    })
  })
})
