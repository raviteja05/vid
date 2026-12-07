import { eq, gte, lte, and } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import {
  availabilityRules,
  courses,
  lessonProgress,
  lessons,
  scheduleEntries,
} from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type {
  AvailabilityRule,
  CalendarScheduleData,
  CourseType,
  ScheduleEntry,
  ScheduleEntryType,
  ScheduleEntryStatus,
} from '../../shared/types'
import type { AvailabilityRuleInput } from '../../shared/schemas'
import {
  calculateWeeklyCapacityHours,
  calculateWeeklyCapacityMinutes,
  getDefaultAvailabilityRules,
  sortRulesMondayFirst,
} from '../../domain/scheduling/availability'
import { ScheduleRepository } from './scheduleRepository'

export class AvailabilityRepository {
  constructor(private readonly db: AppDatabase) {}

  /**
   * Retrieves all weekly availability rules.
   * Auto-seeds the default rules (Mon 60m, Tue 90m, Wed 60m, Thu 90m, Fri 60m, Sat 180m, Sun 120m)
   * if the table is currently empty.
   */
  getAvailability(): AvailabilityRule[] {
    const rows = this.db.select().from(availabilityRules).all()

    if (rows.length === 0) {
      const defaults = getDefaultAvailabilityRules()
      for (const rule of defaults) {
        this.db
          .insert(availabilityRules)
          .values({
            id: randomUUID(),
            dayOfWeek: rule.dayOfWeek,
            availableMinutes: rule.availableMinutes,
            isRestDay: rule.isRestDay,
          })
          .run()
      }

      const seeded = this.db.select().from(availabilityRules).all()
      return sortRulesMondayFirst(
        seeded.map((r) => ({
          id: r.id,
          dayOfWeek: r.dayOfWeek,
          availableMinutes: r.availableMinutes,
          isRestDay: Boolean(r.isRestDay),
        }))
      )
    }

    return sortRulesMondayFirst(
      rows.map((r) => ({
        id: r.id,
        dayOfWeek: r.dayOfWeek,
        availableMinutes: r.availableMinutes,
        isRestDay: Boolean(r.isRestDay),
      }))
    )
  }

  /**
   * Sets or updates availability rules for one or more weekdays.
   * Upserts rules by dayOfWeek.
   */
  setAvailability(rules: AvailabilityRuleInput[]): AvailabilityRule[] {
    // Ensure table has base rules populated first
    this.getAvailability()

    for (const rule of rules) {
      const existing = this.db
        .select()
        .from(availabilityRules)
        .where(eq(availabilityRules.dayOfWeek, rule.dayOfWeek))
        .get()

      if (existing) {
        this.db
          .update(availabilityRules)
          .set({
            availableMinutes: rule.availableMinutes,
            isRestDay: rule.isRestDay,
          })
          .where(eq(availabilityRules.dayOfWeek, rule.dayOfWeek))
          .run()
      } else {
        this.db
          .insert(availabilityRules)
          .values({
            id: rule.id || randomUUID(),
            dayOfWeek: rule.dayOfWeek,
            availableMinutes: rule.availableMinutes,
            isRestDay: rule.isRestDay,
          })
          .run()
      }
    }

    return this.getAvailability()
  }

  /**
   * Retrieves schedule entries within an optional start and end date range.
   */
  getScheduleEntries(startDate?: string, endDate?: string): ScheduleEntry[] {
    const baseQuery = this.db
      .select({
        id: scheduleEntries.id,
        planId: scheduleEntries.planId,
        courseId: scheduleEntries.courseId,
        courseTitle: courses.title,
        courseType: courses.courseType,
        lessonId: scheduleEntries.lessonId,
        lessonTitle: lessons.title,
        startPage: lessons.startPage,
        endPage: lessons.endPage,
        pageCount: lessons.pageCount,
        taskId: scheduleEntries.taskId,
        entryType: scheduleEntries.entryType,
        scheduledStart: scheduleEntries.scheduledStart,
        scheduledEnd: scheduleEntries.scheduledEnd,
        estimatedMinutes: scheduleEntries.estimatedMinutes,
        actualMinutes: scheduleEntries.actualMinutes,
        status: scheduleEntries.status,
        lessonCompleted: lessonProgress.completed,
        lessonCompletedAt: lessonProgress.completedAt,
      })
      .from(scheduleEntries)
      .leftJoin(courses, eq(scheduleEntries.courseId, courses.id))
      .leftJoin(lessons, eq(scheduleEntries.lessonId, lessons.id))
      .leftJoin(lessonProgress, eq(scheduleEntries.lessonId, lessonProgress.lessonId))

    let rows
    if (startDate && endDate) {
      rows = baseQuery
        .where(
          and(
            gte(scheduleEntries.scheduledStart, startDate),
            lte(scheduleEntries.scheduledStart, endDate)
          )
        )
        .all()
    } else if (startDate) {
      rows = baseQuery.where(gte(scheduleEntries.scheduledStart, startDate)).all()
    } else if (endDate) {
      rows = baseQuery.where(lte(scheduleEntries.scheduledStart, endDate)).all()
    } else {
      rows = baseQuery.all()
    }

    const now = new Date()
    const localNow = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`

    return rows.map((r) => {
      let status = r.status as ScheduleEntryStatus
      if (r.lessonCompleted || r.lessonCompletedAt) {
        status = 'COMPLETED'
      } else if (status === 'PLANNED' && r.scheduledEnd <= localNow) {
        status = 'MISSED'
      }

      return {
        id: r.id,
        planId: r.planId,
        courseId: r.courseId,
        courseTitle: r.courseTitle ?? undefined,
        courseType: (r.courseType as CourseType) ?? undefined,
        lessonId: r.lessonId,
        lessonTitle: r.lessonTitle ?? undefined,
        startPage: r.startPage ?? null,
        endPage: r.endPage ?? null,
        pageCount: r.pageCount ?? null,
        taskId: r.taskId,
        entryType: r.entryType as ScheduleEntryType,
        scheduledStart: r.scheduledStart,
        scheduledEnd: r.scheduledEnd,
        estimatedMinutes: r.estimatedMinutes,
        actualMinutes: r.actualMinutes,
        status,
      }
    })
  }

  /**
   * Returns comprehensive calendar schedule data including rules, entries, and capacity metrics.
   */
  getCalendarSchedule(range?: { startDate?: string; endDate?: string }): CalendarScheduleData {
    const rules = this.getAvailability()
    const entries = this.getScheduleEntries(range?.startDate, range?.endDate)
    const weeklyCapacityMinutes = calculateWeeklyCapacityMinutes(rules)
    const weeklyCapacityHours = calculateWeeklyCapacityHours(rules)
    const scheduleRepo = new ScheduleRepository(this.db)
    const activePlan = scheduleRepo.getActivePlan()
    const planStatus = activePlan ? scheduleRepo.getPlanStatus(activePlan.id) : null

    return {
      availabilityRules: rules,
      entries,
      weeklyCapacityMinutes,
      weeklyCapacityHours,
      activePlan,
      planStatus,
    }
  }
}
