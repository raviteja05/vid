import { eq, and, asc, desc } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { bookHighlights } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { BookHighlight } from '../../shared/types'

export class BookHighlightRepository {
  constructor(private readonly db: AppDatabase) {}

  create(input: {
    id?: string
    courseId: string
    lessonId?: string | null
    pageNumber: number
    selectedText: string
    color?: string
    rectsJson?: string | null
    noteText?: string | null
  }): BookHighlight {
    const id = input.id || randomUUID()
    const color = input.color || 'yellow'
    const now = new Date().toISOString()

    this.db
      .insert(bookHighlights)
      .values({
        id,
        courseId: input.courseId,
        lessonId: input.lessonId ?? null,
        pageNumber: input.pageNumber,
        selectedText: input.selectedText,
        color,
        rectsJson: input.rectsJson ?? null,
        noteText: input.noteText ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    return {
      id,
      courseId: input.courseId,
      lessonId: input.lessonId ?? null,
      pageNumber: input.pageNumber,
      selectedText: input.selectedText,
      color,
      rectsJson: input.rectsJson ?? null,
      noteText: input.noteText ?? null,
      createdAt: now,
      updatedAt: now,
    }
  }

  listByCourse(courseId: string, pageNumber?: number): BookHighlight[] {
    const condition =
      pageNumber !== undefined
        ? and(eq(bookHighlights.courseId, courseId), eq(bookHighlights.pageNumber, pageNumber))
        : eq(bookHighlights.courseId, courseId)

    const rows = this.db
      .select()
      .from(bookHighlights)
      .where(condition)
      .orderBy(asc(bookHighlights.pageNumber), desc(bookHighlights.createdAt))
      .all()

    return rows.map((r) => ({
      id: r.id,
      courseId: r.courseId,
      lessonId: r.lessonId,
      pageNumber: r.pageNumber,
      selectedText: r.selectedText,
      color: r.color,
      rectsJson: r.rectsJson,
      noteText: r.noteText,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }))
  }

  findById(id: string): BookHighlight | null {
    const row = this.db.select().from(bookHighlights).where(eq(bookHighlights.id, id)).get()
    if (!row) return null

    return {
      id: row.id,
      courseId: row.courseId,
      lessonId: row.lessonId,
      pageNumber: row.pageNumber,
      selectedText: row.selectedText,
      color: row.color,
      rectsJson: row.rectsJson,
      noteText: row.noteText,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  update(id: string, updates: { color?: string; noteText?: string | null }): BookHighlight | null {
    const existing = this.findById(id)
    if (!existing) return null

    const now = new Date().toISOString()
    const newValues: Record<string, unknown> = { updatedAt: now }
    if (updates.color !== undefined) newValues.color = updates.color
    if (updates.noteText !== undefined) newValues.noteText = updates.noteText

    this.db.update(bookHighlights).set(newValues).where(eq(bookHighlights.id, id)).run()

    return {
      ...existing,
      ...(updates.color !== undefined ? { color: updates.color } : {}),
      ...(updates.noteText !== undefined ? { noteText: updates.noteText } : {}),
      updatedAt: now,
    }
  }

  delete(id: string): boolean {
    const res = this.db.delete(bookHighlights).where(eq(bookHighlights.id, id)).run()
    return (res.changes ?? 0) > 0
  }
}
