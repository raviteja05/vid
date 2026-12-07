import { eq, asc } from 'drizzle-orm'
import { lessons, courseFiles } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { Lesson } from '../../shared/types'

export class LessonRepository {
  constructor(private readonly db: AppDatabase) {}

  findById(id: string): Lesson | null {
    const row = this.db
      .select({
        id: lessons.id,
        courseId: lessons.courseId,
        fileId: lessons.fileId,
        title: lessons.title,
        durationSeconds: lessons.durationSeconds,
        sortOrder: lessons.sortOrder,
        isPlayable: lessons.isPlayable,
        relativePath: courseFiles.relativePath,
      })
      .from(lessons)
      .innerJoin(courseFiles, eq(lessons.fileId, courseFiles.id))
      .where(eq(lessons.id, id))
      .get()

    if (!row) return null

    return {
      id: row.id,
      courseId: row.courseId,
      fileId: row.fileId,
      title: row.title,
      durationSeconds: row.durationSeconds,
      sortOrder: row.sortOrder,
      isPlayable: Boolean(row.isPlayable),
      relativePath: row.relativePath,
    }
  }

  findByCourseId(courseId: string): Lesson[] {
    const rows = this.db
      .select({
        id: lessons.id,
        courseId: lessons.courseId,
        fileId: lessons.fileId,
        title: lessons.title,
        durationSeconds: lessons.durationSeconds,
        sortOrder: lessons.sortOrder,
        isPlayable: lessons.isPlayable,
        relativePath: courseFiles.relativePath,
      })
      .from(lessons)
      .innerJoin(courseFiles, eq(lessons.fileId, courseFiles.id))
      .where(eq(lessons.courseId, courseId))
      .orderBy(asc(lessons.sortOrder))
      .all()

    return rows.map((r) => ({
      id: r.id,
      courseId: r.courseId,
      fileId: r.fileId,
      title: r.title,
      durationSeconds: r.durationSeconds,
      sortOrder: r.sortOrder,
      isPlayable: Boolean(r.isPlayable),
      relativePath: r.relativePath,
    }))
  }

  createBatch(
    newLessons: Array<{
      id: string
      courseId: string
      sectionId?: string | null
      fileId: string
      title: string
      durationSeconds?: number
      sortOrder?: number
      isPlayable?: boolean
      startPage?: number | null
      endPage?: number | null
      pageCount?: number | null
    }>
  ): void {
    if (newLessons.length === 0) return

    for (const l of newLessons) {
      this.db
        .insert(lessons)
        .values({
          id: l.id,
          courseId: l.courseId,
          sectionId: l.sectionId ?? null,
          fileId: l.fileId,
          title: l.title,
          durationSeconds: l.durationSeconds ?? 0,
          sortOrder: l.sortOrder ?? 0,
          isPlayable: l.isPlayable ?? true,
          startPage: l.startPage ?? null,
          endPage: l.endPage ?? null,
          pageCount: l.pageCount ?? null,
        })
        .run()
    }
  }
}
