import { eq, asc } from 'drizzle-orm'
import { courseSections } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { CourseSection } from '../../shared/types'

export class SectionRepository {
  constructor(private readonly db: AppDatabase) {}

  findByCourseId(courseId: string): CourseSection[] {
    const rows = this.db
      .select()
      .from(courseSections)
      .where(eq(courseSections.courseId, courseId))
      .orderBy(asc(courseSections.sortOrder))
      .all()

    return rows.map((r) => ({
      id: r.id,
      courseId: r.courseId,
      parentSectionId: r.parentSectionId,
      name: r.name,
      relativePath: r.relativePath,
      sortOrder: r.sortOrder,
    }))
  }

  createBatch(
    sections: Array<{
      id: string
      courseId: string
      parentSectionId?: string | null
      name: string
      relativePath: string
      sortOrder: number
    }>
  ): void {
    if (sections.length === 0) return

    for (const sec of sections) {
      this.db
        .insert(courseSections)
        .values({
          id: sec.id,
          courseId: sec.courseId,
          parentSectionId: sec.parentSectionId ?? null,
          name: sec.name,
          relativePath: sec.relativePath,
          sortOrder: sec.sortOrder,
        })
        .run()
    }
  }

  deleteByCourseId(courseId: string): void {
    this.db.delete(courseSections).where(eq(courseSections.courseId, courseId)).run()
  }
}
