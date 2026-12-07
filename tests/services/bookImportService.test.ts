import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { join } from 'path'
import { writeFileSync, mkdirSync, rmSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { runMigrations } from '../../src/main/database/migrator'
import { BookImportService } from '../../src/main/services/bookImportService'
import { CourseRepository } from '../../src/infrastructure/repositories/courseRepository'
import * as schema from '../../src/infrastructure/repositories/schema'

describe('BookImportService Integration Tests', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let bookImportService: BookImportService
  let courseRepo: CourseRepository
  let tempDir: string

  beforeEach(() => {
    tempDir = join(tmpdir(), `plh-book-import-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
    mkdirSync(tempDir, { recursive: true })

    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)

    db = drizzle(sqlite, { schema })
    bookImportService = new BookImportService(db)
    courseRepo = new CourseRepository(db)
  })

  afterEach(() => {
    sqlite.close()
    if (existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('imports a PDF book with outlines and maps chapters to course lessons', async () => {
    const pdfPath = join(tempDir, 'CleanArchitecture.pdf')

    // Synthetic PDF with 3 pages and 2 outline chapters
    const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R /Outlines 6 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [ 3 0 R 4 0 R 5 0 R ] /Count 3 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
4 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
5 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
6 0 obj
<< /Type /Outlines /First 7 0 R /Last 8 0 R >>
endobj
7 0 obj
<< /Title (Chapter 1: What is Architecture?) /Parent 6 0 R /Next 8 0 R /Dest [ 3 0 R /XYZ null null null ] >>
endobj
8 0 obj
<< /Title (Chapter 2: Starting with the Bricks) /Parent 6 0 R /Dest [ 4 0 R /XYZ null null null ] >>
endobj
trailer
<< /Root 1 0 R /Info 9 0 R >>
9 0 obj
<< /Title (Clean Architecture Guide) >>
endobj
%%EOF`

    writeFileSync(pdfPath, pdfContent, 'latin1')

    const course = await bookImportService.importBook(pdfPath)

    expect(course).toBeDefined()
    expect(course.title).toBe('Clean Architecture Guide')
    expect(course.courseType).toBe('BOOK')
    expect(course.totalLessons).toBe(2)
    expect(course.totalDurationSeconds).toBe(360) // 1 page (120s) + 2 pages (240s) = 360s

    // Verify course details structure
    const details = courseRepo.getCourseDetails(course.id)
    expect(details).not.toBeNull()
    expect(details!.course.courseType).toBe('BOOK')
    expect(details!.sections).toHaveLength(1)
    expect(details!.sections[0].name).toBe('Chapters')
    expect(details!.sections[0].lessons).toHaveLength(2)

    const chap1 = details!.sections[0].lessons[0]
    expect(chap1.title).toBe('Chapter 1: What is Architecture?')
    expect(chap1.startPage).toBe(1)
    expect(chap1.endPage).toBe(1)
    expect(chap1.pageCount).toBe(1)
    expect(chap1.durationSeconds).toBe(120)

    const chap2 = details!.sections[0].lessons[1]
    expect(chap2.title).toBe('Chapter 2: Starting with the Bricks')
    expect(chap2.startPage).toBe(2)
    expect(chap2.endPage).toBe(3)
    expect(chap2.pageCount).toBe(2)
    expect(chap2.durationSeconds).toBe(240)
  })

  it('rejects duplicate book imports for the same file path', async () => {
    const pdfPath = join(tempDir, 'DomainDrivenDesign.pdf')
    const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [ 3 0 R ] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
trailer
<< /Root 1 0 R >>
%%EOF`

    writeFileSync(pdfPath, pdfContent, 'latin1')

    // First import succeeds
    await bookImportService.importBook(pdfPath)

    // Second import throws duplicate error
    await expect(bookImportService.importBook(pdfPath)).rejects.toThrow('Book already imported')
  })

  it('rejects non-PDF files', async () => {
    const textPath = join(tempDir, 'notes.txt')
    writeFileSync(textPath, 'plain text content', 'utf8')

    await expect(bookImportService.importBook(textPath)).rejects.toThrow(
      'Only PDF book formats are supported'
    )
  })

  it('imports a PDF without outlines into fallback reading chapters', async () => {
    const pdfPath = join(tempDir, 'Manual.pdf')
    const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [ 3 0 R 4 0 R ] /Count 2 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
4 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
trailer
<< /Root 1 0 R >>
%%EOF`

    writeFileSync(pdfPath, pdfContent, 'latin1')

    const course = await bookImportService.importBook(pdfPath)
    expect(course.title).toBe('Manual')
    expect(course.courseType).toBe('BOOK')
    expect(course.totalLessons).toBe(1)
    expect(course.totalDurationSeconds).toBe(240)

    const details = courseRepo.getCourseDetails(course.id)
    expect(details!.sections[0].lessons[0].startPage).toBe(1)
    expect(details!.sections[0].lessons[0].endPage).toBe(2)
  })
})
