import { eq, and } from 'drizzle-orm'
import { courseFiles } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { CourseFile, FileCategory } from '../../shared/types'

export class FileRepository {
  constructor(private readonly db: AppDatabase) {}

  findByCourseId(courseId: string): CourseFile[] {
    const rows = this.db.select().from(courseFiles).where(eq(courseFiles.courseId, courseId)).all()

    return rows.map((r) => ({
      id: r.id,
      courseId: r.courseId,
      sectionId: r.sectionId,
      relativePath: r.relativePath,
      fileName: r.fileName,
      fileType: r.fileType as FileCategory,
      fileSize: r.fileSize,
      modifiedAt: r.modifiedAt,
      fingerprint: r.fingerprint ?? undefined,
      availabilityStatus: r.availabilityStatus as 'AVAILABLE' | 'MISSING',
    }))
  }

  findByPath(courseId: string, relativePath: string): CourseFile | null {
    const row = this.db
      .select()
      .from(courseFiles)
      .where(and(eq(courseFiles.courseId, courseId), eq(courseFiles.relativePath, relativePath)))
      .get()

    if (!row) return null

    return {
      id: row.id,
      courseId: row.courseId,
      sectionId: row.sectionId,
      relativePath: row.relativePath,
      fileName: row.fileName,
      fileType: row.fileType as FileCategory,
      fileSize: row.fileSize,
      modifiedAt: row.modifiedAt,
      fingerprint: row.fingerprint ?? undefined,
      availabilityStatus: row.availabilityStatus as 'AVAILABLE' | 'MISSING',
    }
  }

  createBatch(
    files: Array<{
      id: string
      courseId: string
      sectionId?: string | null
      relativePath: string
      fileName: string
      fileType: FileCategory
      fileSize: number
      modifiedAt: string
      fingerprint?: string
      availabilityStatus?: 'AVAILABLE' | 'MISSING'
    }>
  ): void {
    if (files.length === 0) return

    for (const f of files) {
      this.db
        .insert(courseFiles)
        .values({
          id: f.id,
          courseId: f.courseId,
          sectionId: f.sectionId ?? null,
          relativePath: f.relativePath,
          fileName: f.fileName,
          fileType: f.fileType,
          fileSize: f.fileSize,
          modifiedAt: f.modifiedAt,
          fingerprint: f.fingerprint ?? null,
          availabilityStatus: f.availabilityStatus ?? 'AVAILABLE',
        })
        .run()
    }
  }

  updateAvailability(fileId: string, status: 'AVAILABLE' | 'MISSING'): void {
    this.db
      .update(courseFiles)
      .set({ availabilityStatus: status })
      .where(eq(courseFiles.id, fileId))
      .run()
  }

  deleteByCourseId(courseId: string): void {
    this.db.delete(courseFiles).where(eq(courseFiles.courseId, courseId)).run()
  }
}
