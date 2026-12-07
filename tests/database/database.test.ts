import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'

describe('Database and Migrations', () => {
  let sqlite: Database.Database

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
  })

  afterEach(() => {
    sqlite.close()
  })

  it('enforces foreign key constraints', () => {
    const fkPragma = sqlite.pragma('foreign_keys', { simple: true })
    expect(fkPragma).toBe(1)
  })

  it('runs initial migrations and creates all required tables', () => {
    runMigrations(sqlite)

    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
      .all() as { name: string }[]

    const tableNames = tables.map((t) => t.name)

    expect(tableNames).toContain('schema_migrations')
    expect(tableNames).toContain('courses')
    expect(tableNames).toContain('course_sections')
    expect(tableNames).toContain('course_files')
    expect(tableNames).toContain('lessons')
    expect(tableNames).toContain('lesson_progress')
    expect(tableNames).toContain('watch_intervals')
    expect(tableNames).toContain('learning_sessions')
    expect(tableNames).toContain('learning_plans')
    expect(tableNames).toContain('availability_rules')
    expect(tableNames).toContain('schedule_entries')
    expect(tableNames).toContain('practice_tasks')
    expect(tableNames).toContain('assignments')
    expect(tableNames).toContain('rewards')
    expect(tableNames).toContain('achievements')
    expect(tableNames).toContain('user_achievements')
    expect(tableNames).toContain('learning_streaks')
    expect(tableNames).toContain('application_settings')
    expect(tableNames).toContain('book_highlights')
  })

  it('is idempotent when running migrations multiple times', () => {
    runMigrations(sqlite)
    expect(() => runMigrations(sqlite)).not.toThrow()

    const count = sqlite
      .prepare('SELECT COUNT(*) as cnt FROM schema_migrations')
      .get() as { cnt: number }
    expect(count.cnt).toBe(2)
  })
})
