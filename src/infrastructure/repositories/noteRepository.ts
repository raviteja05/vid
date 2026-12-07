import { eq, desc } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { notes, lessons } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { Note, NoteWithLesson } from '../../shared/types'

export class NoteRepository {
  constructor(private readonly db: AppDatabase) {}

  create(input: {
    id?: string
    lessonId: string
    timestampSeconds?: number | null
    content: string
  }): Note {
    const id = input.id || randomUUID()
    const now = new Date().toISOString()

    this.db
      .insert(notes)
      .values({
        id,
        lessonId: input.lessonId,
        timestampSeconds: input.timestampSeconds ?? null,
        content: input.content,
        createdAt: now,
        updatedAt: now,
      })
      .run()

    return {
      id,
      lessonId: input.lessonId,
      timestampSeconds: input.timestampSeconds ?? null,
      content: input.content,
      createdAt: now,
      updatedAt: now,
    }
  }

  listByCourse(courseId: string): NoteWithLesson[] {
    const rows = this.db
      .select({
        id: notes.id,
        lessonId: notes.lessonId,
        timestampSeconds: notes.timestampSeconds,
        content: notes.content,
        createdAt: notes.createdAt,
        updatedAt: notes.updatedAt,
        lessonTitle: lessons.title,
        startPage: lessons.startPage,
      })
      .from(notes)
      .innerJoin(lessons, eq(notes.lessonId, lessons.id))
      .where(eq(lessons.courseId, courseId))
      .orderBy(desc(notes.createdAt))
      .all()

    return rows.map((r) => ({
      id: r.id,
      lessonId: r.lessonId,
      timestampSeconds: r.timestampSeconds,
      content: r.content,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      lessonTitle: r.lessonTitle,
      pageNumber: r.timestampSeconds !== null && r.timestampSeconds !== undefined ? Math.round(r.timestampSeconds) : r.startPage,
    }))
  }

  listByLesson(lessonId: string): Note[] {
    const rows = this.db
      .select()
      .from(notes)
      .where(eq(notes.lessonId, lessonId))
      .orderBy(desc(notes.createdAt))
      .all()

    return rows.map((r) => ({
      id: r.id,
      lessonId: r.lessonId,
      timestampSeconds: r.timestampSeconds,
      content: r.content,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }))
  }

  findById(id: string): Note | null {
    const row = this.db.select().from(notes).where(eq(notes.id, id)).get()
    if (!row) return null

    return {
      id: row.id,
      lessonId: row.lessonId,
      timestampSeconds: row.timestampSeconds,
      content: row.content,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  update(id: string, content: string): Note | null {
    const existing = this.findById(id)
    if (!existing) return null

    const now = new Date().toISOString()
    this.db
      .update(notes)
      .set({
        content,
        updatedAt: now,
      })
      .where(eq(notes.id, id))
      .run()

    return {
      ...existing,
      content,
      updatedAt: now,
    }
  }

  delete(id: string): boolean {
    const res = this.db.delete(notes).where(eq(notes.id, id)).run()
    return (res.changes ?? 0) > 0
  }
}
