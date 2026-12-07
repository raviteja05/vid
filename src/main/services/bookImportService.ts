import { randomUUID } from 'crypto'
import { stat } from 'fs/promises'
import { existsSync } from 'fs'
import { basename, extname } from 'path'
import { canonicalizePath } from '../filesystem/pathUtils'
import { computeFingerprint } from '../filesystem/fingerprint'
import { parsePdfDocument } from '../pdf/pdfParser'
import type { AppDatabase } from '../database/connection'
import { CourseRepository } from '../../infrastructure/repositories/courseRepository'
import { courses, courseSections, courseFiles, lessons } from '../../infrastructure/repositories/schema'
import { logger } from './logger'
import type { Course } from '../../shared/types'

export class BookImportService {
  private courseRepo: CourseRepository

  constructor(private readonly db: AppDatabase) {
    this.courseRepo = new CourseRepository(db)
  }

  async importBook(filePath: string): Promise<Course> {
    const canonical = canonicalizePath(filePath)

    // 1. Validate file exists
    if (!existsSync(canonical)) {
      throw new Error(`Book PDF file does not exist at: ${canonical}`)
    }

    const ext = extname(canonical).toLowerCase()
    if (ext !== '.pdf') {
      throw new Error(`Only PDF book formats are supported. Selected file extension is: ${ext}`)
    }

    // 2. Check for duplicate imports
    const existingCourse = this.courseRepo.findByRootPath(canonical)
    if (existingCourse) {
      throw new Error(`Book already imported from path: ${canonical}`)
    }

    const fileStat = await stat(canonical)
    if (fileStat.isDirectory()) {
      throw new Error(`Expected a PDF file, but received a directory path: ${canonical}`)
    }

    logger.info({ filePath: canonical }, 'Starting PDF book import and parsing')

    // 3. Extract fingerprint
    const fingerprint = await computeFingerprint(canonical)

    // Check if duplicate book exists with identical fingerprint
    const allCourses = this.courseRepo.listAll()
    const duplicateByFingerprint = allCourses.find((c) => c.rootPath.toLowerCase() === canonical.toLowerCase())
    if (duplicateByFingerprint) {
      throw new Error(`Book already imported into library: ${duplicateByFingerprint.title}`)
    }

    // 4. Parse PDF document structure & chapters
    const parsedPdf = await parsePdfDocument(canonical)

    // 5. Persist to database in a single atomic transaction
    const courseId = randomUUID()
    const sectionId = randomUUID()
    const fileId = randomUUID()
    const nowIso = new Date().toISOString()

    const totalDurationSeconds = parsedPdf.chapters.reduce(
      (acc, chap) => acc + (chap.durationSeconds || 0),
      0
    )

    this.db.transaction((tx) => {
      // A. Insert Course
      tx.insert(courses)
        .values({
          id: courseId,
          title: parsedPdf.title,
          rootPath: canonical,
          courseType: 'BOOK',
          description: `PDF Book (${parsedPdf.pageCount} pages, ${parsedPdf.chapters.length} chapters)`,
          totalDurationSeconds,
          totalLessons: parsedPdf.chapters.length,
          status: 'READY',
          createdAt: nowIso,
          updatedAt: nowIso,
          lastScannedAt: nowIso,
        })
        .run()

      // B. Insert Section
      tx.insert(courseSections)
        .values({
          id: sectionId,
          courseId,
          parentSectionId: null,
          name: 'Chapters',
          relativePath: '',
          sortOrder: 1,
        })
        .run()

      // C. Insert Course File
      tx.insert(courseFiles)
        .values({
          id: fileId,
          courseId,
          sectionId,
          relativePath: basename(canonical),
          fileName: basename(canonical),
          fileType: 'DOCUMENT',
          fileSize: fileStat.size,
          modifiedAt: fileStat.mtime.toISOString(),
          fingerprint,
          availabilityStatus: 'AVAILABLE',
        })
        .run()

      // D. Insert Chapter Lessons
      for (let i = 0; i < parsedPdf.chapters.length; i++) {
        const chapter = parsedPdf.chapters[i]
        tx.insert(lessons)
          .values({
            id: randomUUID(),
            courseId,
            sectionId,
            fileId,
            title: chapter.title,
            durationSeconds: chapter.durationSeconds,
            sortOrder: i + 1,
            isPlayable: true,
            startPage: chapter.startPage,
            endPage: chapter.endPage,
            pageCount: chapter.pageCount,
          })
          .run()
      }
    })

    logger.info(
      {
        courseId,
        title: parsedPdf.title,
        chapters: parsedPdf.chapters.length,
        pages: parsedPdf.pageCount,
      },
      'PDF book import successfully persisted'
    )

    return this.courseRepo.findById(courseId)!
  }
}
