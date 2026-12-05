import { randomUUID } from 'crypto'
import { canonicalizePath, validateDirectoryPath, checkPathOverlap } from '../filesystem/pathUtils'
import { scanCourseDirectory, type ScanResult } from '../filesystem/scanner'
import type { AppDatabase } from '../database/connection'
import {
  CourseRepository,
  SectionRepository,
  FileRepository,
  LessonRepository,
} from '../../infrastructure/repositories'
import { courses, courseSections, courseFiles, lessons, importJobs } from '../../infrastructure/repositories/schema'
import { eq } from 'drizzle-orm'
import { logger } from './logger'
import type { Course } from '../../shared/types'

export class CourseImportService {
  private courseRepo: CourseRepository
  private sectionRepo: SectionRepository
  private fileRepo: FileRepository
  private lessonRepo: LessonRepository

  constructor(private readonly db: AppDatabase) {
    this.courseRepo = new CourseRepository(db)
    this.sectionRepo = new SectionRepository(db)
    this.fileRepo = new FileRepository(db)
    this.lessonRepo = new LessonRepository(db)
  }

  async importCourse(
    folderPath: string,
    onProgress?: (indexedCount: number, currentFile: string) => void
  ): Promise<Course> {
    const canonical = canonicalizePath(folderPath)

    // 1. Validate directory exists
    const validation = validateDirectoryPath(canonical)
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid course directory path')
    }

    // 2. Check for duplicate or overlapping course roots
    const existingCourses = this.courseRepo.listAll()
    const existingPaths = existingCourses.map((c) => c.rootPath)
    const overlapCheck = checkPathOverlap(canonical, existingPaths)

    if (overlapCheck.isOverlap) {
      if (overlapCheck.type === 'EXACT') {
        throw new Error(`Course already imported from path: ${overlapCheck.overlappingPath}`)
      } else if (overlapCheck.type === 'SUBDIRECTORY') {
        throw new Error(
          `Cannot import folder inside an existing course root: ${overlapCheck.overlappingPath}`
        )
      } else {
        throw new Error(
          `Cannot import folder containing already imported course: ${overlapCheck.overlappingPath}`
        )
      }
    }

    logger.info({ rootPath: canonical }, 'Starting course scan')

    // 3. Scan directory
    const scanResult: ScanResult = await scanCourseDirectory(canonical, onProgress)

    // 4. Save to database in a single atomic transaction
    const courseId = randomUUID()

    // Map scanned section relative paths to generated database section IDs
    const sectionIdMap = new Map<string, string>()
    for (const sec of scanResult.sections) {
      sectionIdMap.set(sec.relativePath, sec.id)
    }

    this.db.transaction((tx) => {
      // a. Insert course
      tx.insert(courses)
        .values({
          id: courseId,
          title: scanResult.courseTitle,
          rootPath: canonical,
          totalDurationSeconds: scanResult.totalDurationSeconds,
          totalLessons: scanResult.totalLessons,
          status: 'READY',
        })
        .run()

      // b. Insert sections
      for (const sec of scanResult.sections) {
        const parentId = sec.parentRelativePath ? sectionIdMap.get(sec.parentRelativePath) : null
        tx.insert(courseSections)
          .values({
            id: sec.id,
            courseId,
            parentSectionId: parentId ?? null,
            name: sec.name,
            relativePath: sec.relativePath,
            sortOrder: sec.sortOrder,
          })
          .run()
      }

      // c. Insert files and lessons
      for (const f of scanResult.files) {
        const secId = f.sectionRelativePath ? sectionIdMap.get(f.sectionRelativePath) : null

        tx.insert(courseFiles)
          .values({
            id: f.id,
            courseId,
            sectionId: secId ?? null,
            relativePath: f.relativePath,
            fileName: f.fileName,
            fileType: f.fileType,
            fileSize: f.fileSize,
            modifiedAt: f.modifiedAt,
            fingerprint: f.fingerprint,
            availabilityStatus: 'AVAILABLE',
          })
          .run()

        if (f.isLesson) {
          tx.insert(lessons)
            .values({
              id: randomUUID(),
              courseId,
              sectionId: secId ?? null,
              fileId: f.id,
              title: f.lessonTitle || f.fileName,
              durationSeconds: f.lessonDuration || 0,
              sortOrder: f.sortOrder || 1,
              isPlayable: f.isPlayable ?? true,
            })
            .run()
        }
      }

      // d. Record import job completion
      tx.insert(importJobs)
        .values({
          id: randomUUID(),
          courseId,
          status: 'COMPLETED',
          filesIndexed: scanResult.files.length,
          filesUpdated: 0,
          filesRemoved: 0,
          completedAt: new Date().toISOString(),
        })
        .run()
    })

    logger.info(
      {
        courseId,
        title: scanResult.courseTitle,
        sections: scanResult.sections.length,
        files: scanResult.files.length,
        lessons: scanResult.totalLessons,
      },
      'Course import successfully persisted'
    )

    return this.courseRepo.findById(courseId)!
  }

  async rescanCourse(
    courseId: string,
    onProgress?: (indexedCount: number, currentFile: string) => void
  ): Promise<Course> {
    const existing = this.courseRepo.findById(courseId)
    if (!existing) {
      throw new Error(`Course not found: ${courseId}`)
    }

    const validation = validateDirectoryPath(existing.rootPath)
    if (!validation.valid) {
      this.courseRepo.updateCourse(courseId, { status: 'MISSING' })
      throw new Error(`Course root folder is missing on disk: ${existing.rootPath}`)
    }

    // 1. Scan filesystem
    const scanResult = await scanCourseDirectory(existing.rootPath, onProgress)

    // 2. Fetch current DB state
    const currentFiles = this.fileRepo.findByCourseId(courseId)
    const currentLessons = this.lessonRepo.findByCourseId(courseId)

    const fileByPath = new Map(currentFiles.map((f) => [f.relativePath, f]))
    const fileByFingerprint = new Map(
      currentFiles.filter((f) => f.fingerprint).map((f) => [f.fingerprint!, f])
    )
    const scannedPathSet = new Set(scanResult.files.map((f) => f.relativePath))

    let filesUpdated = 0
    let filesRemoved = 0

    this.db.transaction((tx) => {
      // Re-sync sections
      tx.delete(courseSections).where(eq(courseSections.courseId, courseId)).run()

      const sectionIdMap = new Map<string, string>()
      for (const sec of scanResult.sections) {
        sectionIdMap.set(sec.relativePath, sec.id)
      }

      for (const sec of scanResult.sections) {
        const parentId = sec.parentRelativePath ? sectionIdMap.get(sec.parentRelativePath) : null
        tx.insert(courseSections)
          .values({
            id: sec.id,
            courseId,
            parentSectionId: parentId ?? null,
            name: sec.name,
            relativePath: sec.relativePath,
            sortOrder: sec.sortOrder,
          })
          .run()
      }

      // Check existing files that are no longer on disk
      for (const existingFile of currentFiles) {
        if (!scannedPathSet.has(existingFile.relativePath)) {
          // Check if file was renamed/moved (same fingerprint found in scan)
          const matchingScanned = scanResult.files.find(
            (f) => f.fingerprint === existingFile.fingerprint
          )

          if (matchingScanned) {
            // Relocate file record to new path
            tx.update(courseFiles)
              .set({
                relativePath: matchingScanned.relativePath,
                fileName: matchingScanned.fileName,
                sectionId: matchingScanned.sectionRelativePath
                  ? sectionIdMap.get(matchingScanned.sectionRelativePath) ?? null
                  : null,
                availabilityStatus: 'AVAILABLE',
              })
              .where(eq(courseFiles.id, existingFile.id))
              .run()
            filesUpdated++
          } else {
            // Mark missing
            tx.update(courseFiles)
              .set({ availabilityStatus: 'MISSING' })
              .where(eq(courseFiles.id, existingFile.id))
              .run()
            filesRemoved++
          }
        }
      }

      // Process scanned files: update existing or insert new
      for (const scanned of scanResult.files) {
        const existingFile = fileByPath.get(scanned.relativePath)
        const secId = scanned.sectionRelativePath
          ? sectionIdMap.get(scanned.sectionRelativePath) ?? null
          : null

        if (existingFile) {
          // File exists at this path: check if modified
          if (
            existingFile.fingerprint !== scanned.fingerprint ||
            existingFile.fileSize !== scanned.fileSize ||
            existingFile.availabilityStatus === 'MISSING'
          ) {
            tx.update(courseFiles)
              .set({
                fileSize: scanned.fileSize,
                modifiedAt: scanned.modifiedAt,
                fingerprint: scanned.fingerprint,
                availabilityStatus: 'AVAILABLE',
                sectionId: secId,
              })
              .where(eq(courseFiles.id, existingFile.id))
              .run()

            if (scanned.isLesson) {
              tx.update(lessons)
                .set({
                  sectionId: secId,
                  ...(scanned.lessonDuration ? { durationSeconds: scanned.lessonDuration } : {}),
                })
                .where(eq(lessons.fileId, existingFile.id))
                .run()
            }
            filesUpdated++
          }
        } else {
          // Check if this was a relocated file already handled
          const moved = fileByFingerprint.get(scanned.fingerprint)
          if (!moved) {
            // New file: insert
            const newFileId = scanned.id
            tx.insert(courseFiles)
              .values({
                id: newFileId,
                courseId,
                sectionId: secId,
                relativePath: scanned.relativePath,
                fileName: scanned.fileName,
                fileType: scanned.fileType,
                fileSize: scanned.fileSize,
                modifiedAt: scanned.modifiedAt,
                fingerprint: scanned.fingerprint,
                availabilityStatus: 'AVAILABLE',
              })
              .run()

            if (scanned.isLesson) {
              tx.insert(lessons)
                .values({
                  id: randomUUID(),
                  courseId,
                  sectionId: secId,
                  fileId: newFileId,
                  title: scanned.lessonTitle || scanned.fileName,
                  durationSeconds: scanned.lessonDuration || 0,
                  sortOrder: scanned.sortOrder || 1,
                  isPlayable: scanned.isPlayable ?? true,
                })
                .run()
            }
            filesUpdated++
          }
        }
      }

      // Update course metadata
      tx.update(courses)
        .set({
          totalDurationSeconds: scanResult.totalDurationSeconds,
          totalLessons: scanResult.totalLessons,
          lastScannedAt: new Date().toISOString(),
          status: 'READY',
        })
        .where(eq(courses.id, courseId))
        .run()

      // Record job
      tx.insert(importJobs)
        .values({
          id: randomUUID(),
          courseId,
          status: 'COMPLETED',
          filesIndexed: scanResult.files.length,
          filesUpdated,
          filesRemoved,
          completedAt: new Date().toISOString(),
        })
        .run()
    })

    logger.info({ courseId, filesUpdated, filesRemoved }, 'Course rescan complete')
    return this.courseRepo.findById(courseId)!
  }

  async relocateCourse(
    courseId: string,
    newFolderPath: string,
    onProgress?: (indexedCount: number, currentFile: string) => void
  ): Promise<Course> {
    const existing = this.courseRepo.findById(courseId)
    if (!existing) {
      throw new Error(`Course not found: ${courseId}`)
    }

    const canonical = canonicalizePath(newFolderPath)

    // 1. Verifies new root directory exists on disk
    const validation = validateDirectoryPath(canonical)
    if (!validation.valid) {
      throw new Error(validation.error || `New course folder path does not exist: ${canonical}`)
    }

    // 2. Checks for duplicate / overlapping root paths (excluding this course itself)
    const allCourses = this.courseRepo.listAll()
    const otherPaths = allCourses.filter((c) => c.id !== courseId).map((c) => c.rootPath)
    const overlapCheck = checkPathOverlap(canonical, otherPaths)
    if (overlapCheck.isOverlap) {
      if (overlapCheck.type === 'EXACT') {
        throw new Error(`Another course is already registered at path: ${overlapCheck.overlappingPath}`)
      } else if (overlapCheck.type === 'SUBDIRECTORY') {
        throw new Error(`Cannot relocate folder into existing course root: ${overlapCheck.overlappingPath}`)
      } else {
        throw new Error(`Cannot relocate folder containing existing course: ${overlapCheck.overlappingPath}`)
      }
    }

    logger.info({ courseId, oldPath: existing.rootPath, newPath: canonical }, 'Relocating course folder')

    // 3. Scan new directory
    const scanResult = await scanCourseDirectory(canonical, onProgress)

    // 4. Fetch existing files and match
    const currentFiles = this.fileRepo.findByCourseId(courseId)
    const fileByPath = new Map(currentFiles.map((f) => [f.relativePath, f]))
    const fileByFingerprint = new Map(
      currentFiles.filter((f) => f.fingerprint).map((f) => [f.fingerprint!, f])
    )
    const scannedPathSet = new Set(scanResult.files.map((f) => f.relativePath))

    let filesUpdated = 0
    let filesRemoved = 0

    this.db.transaction((tx) => {
      // a. Update root path
      tx.update(courses)
        .set({
          rootPath: canonical,
          totalDurationSeconds: scanResult.totalDurationSeconds,
          totalLessons: scanResult.totalLessons,
          lastScannedAt: new Date().toISOString(),
          status: 'READY',
          updatedAt: new Date().toISOString(),
        })
        .where(eq(courses.id, courseId))
        .run()

      // b. Re-sync sections
      tx.delete(courseSections).where(eq(courseSections.courseId, courseId)).run()

      const sectionIdMap = new Map<string, string>()
      for (const sec of scanResult.sections) {
        sectionIdMap.set(sec.relativePath, sec.id)
      }

      for (const sec of scanResult.sections) {
        const parentId = sec.parentRelativePath ? sectionIdMap.get(sec.parentRelativePath) : null
        tx.insert(courseSections)
          .values({
            id: sec.id,
            courseId,
            parentSectionId: parentId ?? null,
            name: sec.name,
            relativePath: sec.relativePath,
            sortOrder: sec.sortOrder,
          })
          .run()
      }

      // c. Check existing files that are not in scanned path
      for (const existingFile of currentFiles) {
        if (!scannedPathSet.has(existingFile.relativePath)) {
          const matchingScanned = scanResult.files.find(
            (f) => f.fingerprint && f.fingerprint === existingFile.fingerprint
          )

          if (matchingScanned) {
            tx.update(courseFiles)
              .set({
                relativePath: matchingScanned.relativePath,
                fileName: matchingScanned.fileName,
                sectionId: matchingScanned.sectionRelativePath
                  ? sectionIdMap.get(matchingScanned.sectionRelativePath) ?? null
                  : null,
                availabilityStatus: 'AVAILABLE',
              })
              .where(eq(courseFiles.id, existingFile.id))
              .run()
            filesUpdated++
          } else {
            tx.update(courseFiles)
              .set({ availabilityStatus: 'MISSING' })
              .where(eq(courseFiles.id, existingFile.id))
              .run()
            filesRemoved++
          }
        }
      }

      // d. Process scanned files: update existing or insert new
      for (const scanned of scanResult.files) {
        const existingFile = fileByPath.get(scanned.relativePath)
        const secId = scanned.sectionRelativePath
          ? sectionIdMap.get(scanned.sectionRelativePath) ?? null
          : null

        if (existingFile) {
          tx.update(courseFiles)
            .set({
              fileSize: scanned.fileSize,
              modifiedAt: scanned.modifiedAt,
              fingerprint: scanned.fingerprint,
              availabilityStatus: 'AVAILABLE',
              sectionId: secId,
            })
            .where(eq(courseFiles.id, existingFile.id))
            .run()

          if (scanned.isLesson) {
            tx.update(lessons)
              .set({
                sectionId: secId,
                ...(scanned.lessonDuration ? { durationSeconds: scanned.lessonDuration } : {}),
              })
              .where(eq(lessons.fileId, existingFile.id))
              .run()
          }
          filesUpdated++
        } else {
          const moved = scanned.fingerprint ? fileByFingerprint.get(scanned.fingerprint) : null
          if (!moved) {
            const newFileId = scanned.id
            tx.insert(courseFiles)
              .values({
                id: newFileId,
                courseId,
                sectionId: secId,
                relativePath: scanned.relativePath,
                fileName: scanned.fileName,
                fileType: scanned.fileType,
                fileSize: scanned.fileSize,
                modifiedAt: scanned.modifiedAt,
                fingerprint: scanned.fingerprint,
                availabilityStatus: 'AVAILABLE',
              })
              .run()

            if (scanned.isLesson) {
              tx.insert(lessons)
                .values({
                  id: randomUUID(),
                  courseId,
                  sectionId: secId,
                  fileId: newFileId,
                  title: scanned.lessonTitle || scanned.fileName,
                  durationSeconds: scanned.lessonDuration || 0,
                  sortOrder: scanned.sortOrder || 1,
                  isPlayable: scanned.isPlayable ?? true,
                })
                .run()
            }
            filesUpdated++
          }
        }
      }

      // e. Record import job
      tx.insert(importJobs)
        .values({
          id: randomUUID(),
          courseId,
          status: 'COMPLETED',
          filesIndexed: scanResult.files.length,
          filesUpdated,
          filesRemoved,
          completedAt: new Date().toISOString(),
        })
        .run()
    })

    logger.info({ courseId, newRootPath: canonical, filesUpdated, filesRemoved }, 'Course relocation complete')
    return this.courseRepo.findById(courseId)!
  }
}
