import { eq, desc } from 'drizzle-orm'
import { courses } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { Course, CourseStatus } from '../../shared/types'

export class CourseRepository {
  constructor(private readonly db: AppDatabase) {}

  findById(id: string): Course | null {
    const result = this.db.select().from(courses).where(eq(courses.id, id)).get()
    if (!result) return null

    return {
      id: result.id,
      title: result.title,
      rootPath: result.rootPath,
      description: result.description ?? undefined,
      totalDurationSeconds: result.totalDurationSeconds,
      totalLessons: result.totalLessons,
      completedLessons: 0, // Computed from progress repository
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
      lastScannedAt: result.lastScannedAt,
      status: result.status as CourseStatus,
    }
  }

  findByRootPath(rootPath: string): Course | null {
    const result = this.db.select().from(courses).where(eq(courses.rootPath, rootPath)).get()
    if (!result) return null

    return {
      id: result.id,
      title: result.title,
      rootPath: result.rootPath,
      description: result.description ?? undefined,
      totalDurationSeconds: result.totalDurationSeconds,
      totalLessons: result.totalLessons,
      completedLessons: 0,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
      lastScannedAt: result.lastScannedAt,
      status: result.status as CourseStatus,
    }
  }

  listAll(): Course[] {
    const rows = this.db.select().from(courses).orderBy(desc(courses.createdAt)).all()

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      rootPath: r.rootPath,
      description: r.description ?? undefined,
      totalDurationSeconds: r.totalDurationSeconds,
      totalLessons: r.totalLessons,
      completedLessons: 0,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      lastScannedAt: r.lastScannedAt,
      status: r.status as CourseStatus,
    }))
  }

  createCourse(course: {
    id: string
    title: string
    rootPath: string
    description?: string
    totalDurationSeconds?: number
    totalLessons?: number
    status?: CourseStatus
  }): Course {
    this.db
      .insert(courses)
      .values({
        id: course.id,
        title: course.title,
        rootPath: course.rootPath,
        description: course.description ?? null,
        totalDurationSeconds: course.totalDurationSeconds ?? 0,
        totalLessons: course.totalLessons ?? 0,
        status: course.status ?? 'READY',
      })
      .run()

    return this.findById(course.id)!
  }

  updateCourse(
    id: string,
    data: Partial<{
      title: string
      description: string
      totalDurationSeconds: number
      totalLessons: number
      status: CourseStatus
      lastScannedAt: string
    }>
  ): Course | null {
    this.db
      .update(courses)
      .set({
        ...data,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(courses.id, id))
      .run()

    return this.findById(id)
  }

  deleteCourse(id: string): boolean {
    const result = this.db.delete(courses).where(eq(courses.id, id)).run()
    return result.changes > 0
  }

  relocateCourse(id: string, newRootPath: string): Course | null {
    this.db
      .update(courses)
      .set({
        rootPath: newRootPath,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(courses.id, id))
      .run()

    return this.findById(id)
  }
}
