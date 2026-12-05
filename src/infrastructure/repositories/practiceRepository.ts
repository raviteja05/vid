import { eq, desc, and } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import type { AppDatabase } from '../../main/database/connection'
import {
  assignments,
  assignmentProgress,
  practiceTasks,
  courses,
} from './schema'
import type { Assignment, PracticeTask, WorkloadEstimate } from '../../shared/types'
import type {
  CreateAssignmentInput,
  UpdateAssignmentInput,
  CreatePracticeTaskInput,
  UpdatePracticeTaskInput,
  CalculateWorkloadInput,
} from '../../shared/schemas'
import { calculateWorkload, resolveAssignmentStatus } from '../../domain/practice/workload'

export class PracticeRepository {
  constructor(private db: AppDatabase) {}

  // ==========================================
  // Practice Tasks CRUD
  // ==========================================

  listPracticeTasks(courseId?: string): PracticeTask[] {
    const query = this.db
      .select({
        id: practiceTasks.id,
        courseId: practiceTasks.courseId,
        courseTitle: courses.title,
        sectionId: practiceTasks.sectionId,
        title: practiceTasks.title,
        description: practiceTasks.description,
        estimatedMinutes: practiceTasks.estimatedMinutes,
        status: practiceTasks.status,
        createdAt: practiceTasks.createdAt,
      })
      .from(practiceTasks)
      .leftJoin(courses, eq(practiceTasks.courseId, courses.id))

    const rows = courseId
      ? query.where(eq(practiceTasks.courseId, courseId)).all()
      : query.all()

    return rows.map((r) => ({
      id: r.id,
      courseId: r.courseId,
      courseTitle: r.courseTitle ?? undefined,
      sectionId: r.sectionId,
      title: r.title,
      description: r.description,
      estimatedMinutes: r.estimatedMinutes,
      status: r.status as PracticeTask['status'],
      createdAt: r.createdAt,
    }))
  }

  createPracticeTask(input: CreatePracticeTaskInput): PracticeTask {
    const id = randomUUID()
    const now = new Date().toISOString()

    this.db
      .insert(practiceTasks)
      .values({
        id,
        courseId: input.courseId,
        sectionId: input.sectionId ?? null,
        title: input.title,
        description: input.description ?? null,
        estimatedMinutes: input.estimatedMinutes ?? 30,
        status: 'PENDING',
        createdAt: now,
      })
      .run()

    // Fetch joined course title
    const created = this.listPracticeTasks().find((t) => t.id === id)
    if (!created) {
      throw new Error(`Failed to retrieve newly created task: ${id}`)
    }
    return created
  }

  updatePracticeTask(input: UpdatePracticeTaskInput): PracticeTask {
    const updates: Partial<{
      title: string
      description: string | null
      estimatedMinutes: number
      status: string
    }> = {}

    if (input.title !== undefined) updates.title = input.title
    if (input.description !== undefined) updates.description = input.description
    if (input.estimatedMinutes !== undefined) updates.estimatedMinutes = input.estimatedMinutes
    if (input.status !== undefined) updates.status = input.status

    if (Object.keys(updates).length > 0) {
      this.db
        .update(practiceTasks)
        .set(updates)
        .where(eq(practiceTasks.id, input.id))
        .run()
    }

    const updated = this.listPracticeTasks().find((t) => t.id === input.id)
    if (!updated) {
      throw new Error(`Practice task not found: ${input.id}`)
    }
    return updated
  }

  deletePracticeTask(id: string): boolean {
    const res = this.db.delete(practiceTasks).where(eq(practiceTasks.id, id)).run()
    return res.changes > 0
  }

  // ==========================================
  // Assignments CRUD
  // ==========================================

  listAssignments(courseId?: string, referenceDate: Date = new Date()): Assignment[] {
    const query = this.db
      .select({
        id: assignments.id,
        courseId: assignments.courseId,
        courseTitle: courses.title,
        title: assignments.title,
        description: assignments.description,
        dueDate: assignments.dueDate,
        estimatedMinutes: assignments.estimatedMinutes,
        status: assignments.status,
        completedAt: assignments.completedAt,
        createdAt: assignments.createdAt,
        progressId: assignmentProgress.id,
        spentMinutes: assignmentProgress.spentMinutes,
        notes: assignmentProgress.notes,
        progressUpdatedAt: assignmentProgress.updatedAt,
      })
      .from(assignments)
      .leftJoin(courses, eq(assignments.courseId, courses.id))
      .leftJoin(assignmentProgress, eq(assignments.id, assignmentProgress.assignmentId))

    const rows = courseId
      ? query.where(eq(assignments.courseId, courseId)).all()
      : query.all()

    return rows.map((r) => {
      // Evaluate overdue state dynamically
      const computedStatus = resolveAssignmentStatus(
        r.status as Assignment['status'],
        r.dueDate,
        referenceDate
      )

      return {
        id: r.id,
        courseId: r.courseId,
        courseTitle: r.courseTitle ?? undefined,
        title: r.title,
        description: r.description,
        dueDate: r.dueDate,
        estimatedMinutes: r.estimatedMinutes,
        status: computedStatus,
        completedAt: r.completedAt,
        createdAt: r.createdAt,
        progress: r.progressId
          ? {
              id: r.progressId,
              assignmentId: r.id,
              spentMinutes: r.spentMinutes ?? 0,
              notes: r.notes,
              updatedAt: r.progressUpdatedAt,
            }
          : null,
      }
    })
  }

  createAssignment(input: CreateAssignmentInput): Assignment {
    const id = randomUUID()
    const now = new Date().toISOString()

    this.db.transaction(() => {
      this.db
        .insert(assignments)
        .values({
          id,
          courseId: input.courseId,
          title: input.title,
          description: input.description ?? null,
          dueDate: input.dueDate ?? null,
          estimatedMinutes: input.estimatedMinutes ?? 60,
          status: 'NOT_STARTED',
          createdAt: now,
        })
        .run()

      this.db
        .insert(assignmentProgress)
        .values({
          id: randomUUID(),
          assignmentId: id,
          spentMinutes: 0,
          notes: null,
          updatedAt: now,
        })
        .run()
    })

    const created = this.listAssignments().find((a) => a.id === id)
    if (!created) {
      throw new Error(`Failed to retrieve newly created assignment: ${id}`)
    }
    return created
  }

  updateAssignment(input: UpdateAssignmentInput, referenceDate: Date = new Date()): Assignment {
    const now = new Date().toISOString()

    this.db.transaction(() => {
      const assignmentUpdates: Partial<{
        title: string
        description: string | null
        dueDate: string | null
        estimatedMinutes: number
        status: string
        completedAt: string | null
      }> = {}

      if (input.title !== undefined) assignmentUpdates.title = input.title
      if (input.description !== undefined) assignmentUpdates.description = input.description
      if (input.dueDate !== undefined) assignmentUpdates.dueDate = input.dueDate
      if (input.estimatedMinutes !== undefined)
        assignmentUpdates.estimatedMinutes = input.estimatedMinutes

      if (input.status !== undefined) {
        assignmentUpdates.status = input.status
        if (input.status === 'COMPLETED') {
          assignmentUpdates.completedAt = now
        } else {
          assignmentUpdates.completedAt = null
        }
      }

      if (Object.keys(assignmentUpdates).length > 0) {
        this.db
          .update(assignments)
          .set(assignmentUpdates)
          .where(eq(assignments.id, input.id))
          .run()
      }

      if (input.spentMinutes !== undefined || input.notes !== undefined) {
        const existingProgress = this.db
          .select()
          .from(assignmentProgress)
          .where(eq(assignmentProgress.assignmentId, input.id))
          .get()

        if (existingProgress) {
          const progressUpdates: Partial<{
            spentMinutes: number
            notes: string | null
            updatedAt: string
          }> = { updatedAt: now }

          if (input.spentMinutes !== undefined)
            progressUpdates.spentMinutes = input.spentMinutes
          if (input.notes !== undefined) progressUpdates.notes = input.notes

          this.db
            .update(assignmentProgress)
            .set(progressUpdates)
            .where(eq(assignmentProgress.assignmentId, input.id))
            .run()
        } else {
          this.db
            .insert(assignmentProgress)
            .values({
              id: randomUUID(),
              assignmentId: input.id,
              spentMinutes: input.spentMinutes ?? 0,
              notes: input.notes ?? null,
              updatedAt: now,
            })
            .run()
        }
      }
    })

    const updated = this.listAssignments(undefined, referenceDate).find((a) => a.id === input.id)
    if (!updated) {
      throw new Error(`Assignment not found: ${input.id}`)
    }
    return updated
  }

  deleteAssignment(id: string): boolean {
    const res = this.db.delete(assignments).where(eq(assignments.id, id)).run()
    return res.changes > 0
  }

  // ==========================================
  // Workload Calculation Helper
  // ==========================================

  calculateWorkload(input: CalculateWorkloadInput): WorkloadEstimate {
    return calculateWorkload(input)
  }
}
