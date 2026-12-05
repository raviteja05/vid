import { eq, desc, asc } from 'drizzle-orm'
import { courses, courseSections, courseFiles, lessons, lessonProgress } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { Course, CourseStatus, CourseDetails, CourseSectionDetail, CourseFile, Lesson } from '../../shared/types'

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

  getCourseDetails(courseId: string): CourseDetails | null {
    const course = this.findById(courseId)
    if (!course) return null

    // Fetch sections, files, lessons, and progress in fast single queries
    const sectionRows = this.db
      .select()
      .from(courseSections)
      .where(eq(courseSections.courseId, courseId))
      .orderBy(asc(courseSections.sortOrder))
      .all()

    const fileRows = this.db
      .select()
      .from(courseFiles)
      .where(eq(courseFiles.courseId, courseId))
      .all()

    const lessonRows = this.db
      .select({
        id: lessons.id,
        courseId: lessons.courseId,
        sectionId: lessons.sectionId,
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

    const progressRows = this.db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.courseId, courseId))
      .all()

    // Map progress
    const progressMap = new Map<string, { completed: boolean; percentage: number }>()
    for (const p of progressRows) {
      progressMap.set(p.lessonId, {
        completed: Boolean(p.completed),
        percentage: p.completionPercentage,
      })
    }

    // Map files
    const allFiles: CourseFile[] = fileRows.map((f) => ({
      id: f.id,
      courseId: f.courseId,
      sectionId: f.sectionId,
      relativePath: f.relativePath,
      fileName: f.fileName,
      fileType: f.fileType as CourseFile['fileType'],
      fileSize: f.fileSize,
      modifiedAt: f.modifiedAt,
      fingerprint: f.fingerprint ?? undefined,
      availabilityStatus: f.availabilityStatus as 'AVAILABLE' | 'MISSING',
    }))

    const rootFiles = allFiles.filter((f) => !f.sectionId)
    const filesBySection = new Map<string, CourseFile[]>()
    for (const f of allFiles) {
      if (f.sectionId) {
        const list = filesBySection.get(f.sectionId) || []
        list.push(f)
        filesBySection.set(f.sectionId, list)
      }
    }

    // Map lessons with progress
    const lessonsBySection = new Map<
      string,
      Array<Lesson & { completed?: boolean; progressPercentage?: number }>
    >()
    for (const l of lessonRows) {
      const p = progressMap.get(l.id)
      const mappedLesson: Lesson & { completed?: boolean; progressPercentage?: number } = {
        id: l.id,
        courseId: l.courseId,
        fileId: l.fileId,
        title: l.title,
        durationSeconds: l.durationSeconds,
        sortOrder: l.sortOrder,
        isPlayable: Boolean(l.isPlayable),
        relativePath: l.relativePath,
        completed: p ? p.completed : false,
        progressPercentage: p ? p.percentage : 0,
      }

      if (l.sectionId) {
        const list = lessonsBySection.get(l.sectionId) || []
        list.push(mappedLesson)
        lessonsBySection.set(l.sectionId, list)
      }
    }

    // Initialize all section details
    const detailMap = new Map<string, CourseSectionDetail>()
    for (const s of sectionRows) {
      const sectionLessons = lessonsBySection.get(s.id) || []
      const sectionFiles = filesBySection.get(s.id) || []
      const totalDuration = sectionLessons.reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0)

      detailMap.set(s.id, {
        id: s.id,
        courseId: s.courseId,
        parentSectionId: s.parentSectionId,
        name: s.name,
        relativePath: s.relativePath,
        sortOrder: s.sortOrder,
        lessons: sectionLessons,
        files: sectionFiles,
        subsections: [],
        totalDurationSeconds: Math.round(totalDuration),
      })
    }

    // Build hierarchy tree
    const rootSections: CourseSectionDetail[] = []
    for (const s of sectionRows) {
      const detail = detailMap.get(s.id)!
      if (s.parentSectionId && detailMap.has(s.parentSectionId)) {
        detailMap.get(s.parentSectionId)!.subsections.push(detail)
      } else {
        rootSections.push(detail)
      }
    }

    // Calculate progress summary
    const totalLessons = lessonRows.length
    const completedLessons = progressRows.filter((p) => p.completed).length
    const completionPercentage =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

    return {
      course: {
        ...course,
        totalLessons,
        completedLessons,
      },
      sections: rootSections,
      rootFiles,
      progressSummary: {
        totalLessons,
        completedLessons,
        completionPercentage,
      },
    }
  }
}
