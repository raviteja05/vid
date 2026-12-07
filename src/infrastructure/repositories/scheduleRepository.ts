import { eq, desc, and } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import {
  courses,
  learningPlans,
  lessons,
  lessonProgress,
  scheduleEntries,
} from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type {
  CourseType,
  LearningPlan,
  ScheduleEntry,
  SchedulePlanStatus,
  ScheduleEntryType,
  ScheduleEntryStatus,
} from '../../shared/types'
import { calculateScheduleStatus } from '../../domain/scheduling/scheduler'

export interface SavePlanInput {
  id?: string
  title: string
  startDate: string
  targetDate?: string | null
  status?: 'ACTIVE' | 'COMPLETED' | 'PAUSED'
}

export interface SaveScheduleEntryInput {
  id?: string
  courseId: string
  courseTitle?: string
  courseType?: CourseType
  lessonId?: string | null
  lessonTitle?: string | null
  startPage?: number | null
  endPage?: number | null
  pageCount?: number | null
  taskId?: string | null
  entryType: ScheduleEntryType
  scheduledStart: string
  scheduledEnd: string
  estimatedMinutes: number
  actualMinutes?: number
  status?: ScheduleEntryStatus
}

export class ScheduleRepository {
  constructor(private readonly db: AppDatabase) {}

  /**
   * Retrieves the current active learning plan.
   * If courseId is supplied, retrieves the active plan for that course.
   */
  getActivePlan(courseId?: string): LearningPlan | null {
    if (courseId) {
      const row = this.db
        .select({
          plan: learningPlans,
          courseId: scheduleEntries.courseId,
          courseTitle: courses.title,
          courseType: courses.courseType,
        })
        .from(learningPlans)
        .innerJoin(scheduleEntries, eq(scheduleEntries.planId, learningPlans.id))
        .innerJoin(courses, eq(scheduleEntries.courseId, courses.id))
        .where(
          and(
            eq(learningPlans.status, 'ACTIVE'),
            eq(scheduleEntries.courseId, courseId)
          )
        )
        .orderBy(desc(learningPlans.createdAt))
        .limit(1)
        .get()

      if (!row) return null

      return {
        id: row.plan.id,
        title: row.plan.title,
        startDate: row.plan.startDate,
        targetDate: row.plan.targetDate,
        status: row.plan.status as 'ACTIVE' | 'COMPLETED' | 'PAUSED',
        createdAt: row.plan.createdAt,
        courseId: row.courseId,
        courseTitle: row.courseTitle,
        courseType: (row.courseType as CourseType) ?? undefined,
      }
    }

    const row = this.db
      .select({
        plan: learningPlans,
        courseId: scheduleEntries.courseId,
        courseTitle: courses.title,
        courseType: courses.courseType,
      })
      .from(learningPlans)
      .leftJoin(scheduleEntries, eq(scheduleEntries.planId, learningPlans.id))
      .leftJoin(courses, eq(scheduleEntries.courseId, courses.id))
      .where(eq(learningPlans.status, 'ACTIVE'))
      .orderBy(desc(learningPlans.createdAt))
      .limit(1)
      .get()

    if (!row) return null

    return {
      id: row.plan.id,
      title: row.plan.title,
      startDate: row.plan.startDate,
      targetDate: row.plan.targetDate,
      status: row.plan.status as 'ACTIVE' | 'COMPLETED' | 'PAUSED',
      createdAt: row.plan.createdAt,
      courseId: row.courseId ?? undefined,
      courseTitle: row.courseTitle ?? undefined,
      courseType: (row.courseType as CourseType) ?? undefined,
    }
  }

  /**
   * Saves a learning plan and its scheduled sessions atomically in SQLite.
   * Deactivates any prior active plan for the affected course to maintain single active plan consistency.
   */
  saveSchedulePlan(
    planData: SavePlanInput,
    entries: SaveScheduleEntryInput[]
  ): { plan: LearningPlan; entries: ScheduleEntry[] } {
    const planId = planData.id ?? randomUUID()
    const primaryCourseId = entries.length > 0 ? entries[0].courseId : undefined

    return this.db.transaction((tx) => {
      // If there's an existing active plan for this course, mark it completed/archived
      if (primaryCourseId) {
        const existingPlans = tx
          .select({ id: learningPlans.id })
          .from(learningPlans)
          .innerJoin(scheduleEntries, eq(scheduleEntries.planId, learningPlans.id))
          .where(
            and(
              eq(learningPlans.status, 'ACTIVE'),
              eq(scheduleEntries.courseId, primaryCourseId)
            )
          )
          .all()

        for (const ep of existingPlans) {
          tx.update(learningPlans)
            .set({ status: 'COMPLETED' })
            .where(eq(learningPlans.id, ep.id))
            .run()
        }
      }

      // Insert new plan
      tx.insert(learningPlans)
        .values({
          id: planId,
          title: planData.title,
          startDate: planData.startDate,
          targetDate: planData.targetDate ?? null,
          status: planData.status ?? 'ACTIVE',
        })
        .run()

      // Insert entries
      const savedEntries: ScheduleEntry[] = []
      for (const entry of entries) {
        const entryId = entry.id ?? randomUUID()
        tx.insert(scheduleEntries)
          .values({
            id: entryId,
            planId,
            courseId: entry.courseId,
            lessonId: entry.lessonId ?? null,
            taskId: entry.taskId ?? null,
            entryType: entry.entryType,
            scheduledStart: entry.scheduledStart,
            scheduledEnd: entry.scheduledEnd,
            estimatedMinutes: entry.estimatedMinutes,
            actualMinutes: entry.actualMinutes ?? 0,
            status: entry.status ?? 'PLANNED',
          })
          .run()

        savedEntries.push({
          id: entryId,
          planId,
          courseId: entry.courseId,
          courseTitle: entry.courseTitle,
          courseType: entry.courseType,
          lessonId: entry.lessonId ?? null,
          lessonTitle: entry.lessonTitle,
          startPage: entry.startPage ?? null,
          endPage: entry.endPage ?? null,
          pageCount: entry.pageCount ?? null,
          taskId: entry.taskId ?? null,
          entryType: entry.entryType,
          scheduledStart: entry.scheduledStart,
          scheduledEnd: entry.scheduledEnd,
          estimatedMinutes: entry.estimatedMinutes,
          actualMinutes: entry.actualMinutes ?? 0,
          status: (entry.status ?? 'PLANNED') as ScheduleEntryStatus,
        })
      }

      const planRow = tx
        .select()
        .from(learningPlans)
        .where(eq(learningPlans.id, planId))
        .get()

      const resultPlan: LearningPlan = {
        id: planId,
        title: planRow?.title ?? planData.title,
        startDate: planRow?.startDate ?? planData.startDate,
        targetDate: planRow?.targetDate ?? planData.targetDate ?? null,
        status: (planRow?.status ?? 'ACTIVE') as 'ACTIVE' | 'COMPLETED' | 'PAUSED',
        createdAt: planRow?.createdAt ?? new Date().toISOString(),
        courseId: primaryCourseId,
        courseTitle: entries[0]?.courseTitle,
        courseType: entries[0]?.courseType,
        totalEntries: savedEntries.length,
      }

      return {
        plan: resultPlan,
        entries: savedEntries,
      }
    })
  }

  /**
   * Clears a plan and cascades deletion of its schedule entries.
   */
  clearPlan(planId: string): boolean {
    return this.db.transaction((tx) => {
      tx.delete(scheduleEntries)
        .where(eq(scheduleEntries.planId, planId))
        .run()

      tx.delete(learningPlans)
        .where(eq(learningPlans.id, planId))
        .run()

      return true
    })
  }

  /**
   * Retrieves ahead/behind metrics, variance, and learning debt for a plan.
   */
  getPlanStatus(planId?: string, referenceDate?: string): SchedulePlanStatus | null {
    let plan = planId
      ? this.db
          .select()
          .from(learningPlans)
          .where(eq(learningPlans.id, planId))
          .get()
      : this.db
          .select()
          .from(learningPlans)
          .where(eq(learningPlans.status, 'ACTIVE'))
          .orderBy(desc(learningPlans.createdAt))
          .limit(1)
          .get()

    if (!plan) return null

    // Get entries with lesson progress joined
    const rawEntries = this.db
      .select({
        id: scheduleEntries.id,
        planId: scheduleEntries.planId,
        courseId: scheduleEntries.courseId,
        courseTitle: courses.title,
        lessonId: scheduleEntries.lessonId,
        lessonTitle: lessons.title,
        scheduledStart: scheduleEntries.scheduledStart,
        scheduledEnd: scheduleEntries.scheduledEnd,
        estimatedMinutes: scheduleEntries.estimatedMinutes,
        actualMinutes: scheduleEntries.actualMinutes,
        status: scheduleEntries.status,
        completed: lessonProgress.completed,
      })
      .from(scheduleEntries)
      .leftJoin(courses, eq(scheduleEntries.courseId, courses.id))
      .leftJoin(lessons, eq(scheduleEntries.lessonId, lessons.id))
      .leftJoin(lessonProgress, eq(scheduleEntries.lessonId, lessonProgress.lessonId))
      .where(eq(scheduleEntries.planId, plan.id))
      .orderBy(scheduleEntries.scheduledStart)
      .all()

    const completedLessonIds = new Set<string>()
    for (const r of rawEntries) {
      if (r.completed || r.status === 'COMPLETED') {
        if (r.lessonId) completedLessonIds.add(r.lessonId)
      }
    }

    const courseId = rawEntries[0]?.courseId
    const courseTitle = rawEntries[0]?.courseTitle ?? undefined

    let totalCourseLessons = 0
    let completedCourseLessons = 0
    let courseType: CourseType | undefined = undefined
    if (courseId) {
      const courseRow = this.db
        .select({
          totalLessons: courses.totalLessons,
          courseType: courses.courseType,
        })
        .from(courses)
        .where(eq(courses.id, courseId))
        .get()

      totalCourseLessons = courseRow?.totalLessons ?? rawEntries.length
      courseType = (courseRow?.courseType as CourseType) ?? undefined

      const completedCountRow = this.db
        .select()
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.courseId, courseId),
            eq(lessonProgress.completed, true)
          )
        )
        .all()

      completedCourseLessons = completedCountRow.length
    }

    return calculateScheduleStatus({
      planId: plan.id,
      planTitle: plan.title,
      courseId,
      courseTitle,
      courseType,
      startDate: plan.startDate,
      targetDate: plan.targetDate,
      entries: rawEntries.map((e) => ({
        scheduledStart: e.scheduledStart,
        estimatedMinutes: e.estimatedMinutes,
        actualMinutes: e.actualMinutes,
        status: e.status as ScheduleEntryStatus,
        lessonId: e.lessonId,
      })),
      referenceDate,
      completedLessonIds,
      totalLessons: totalCourseLessons,
      completedLessons: completedCourseLessons,
    })
  }

  /**
   * Applies rescheduling updates atomically in SQLite:
   * 1. Replaces or inserts schedule entries for the plan.
   * 2. Updates plan's targetDate if extended or modified.
   */
  applyReschedulePlan(
    planId: string,
    updatedEntries: ScheduleEntry[],
    newTargetDate?: string | null
  ): void {
    this.db.transaction((tx) => {
      // If new targetDate is provided, update learning_plans
      if (newTargetDate !== undefined) {
        tx.update(learningPlans)
          .set({ targetDate: newTargetDate })
          .where(eq(learningPlans.id, planId))
          .run()
      }

      // Delete existing entries for this plan
      tx.delete(scheduleEntries).where(eq(scheduleEntries.planId, planId)).run()

      // Re-insert updated entries
      for (const entry of updatedEntries) {
        const entryId = entry.id || randomUUID()
        tx.insert(scheduleEntries)
          .values({
            id: entryId,
            planId,
            courseId: entry.courseId,
            lessonId: entry.lessonId ?? null,
            taskId: entry.taskId ?? null,
            entryType: entry.entryType,
            scheduledStart: entry.scheduledStart,
            scheduledEnd: entry.scheduledEnd,
            estimatedMinutes: entry.estimatedMinutes,
            actualMinutes: entry.actualMinutes ?? 0,
            status: entry.status ?? 'PLANNED',
          })
          .run()
      }
    })
  }
}
