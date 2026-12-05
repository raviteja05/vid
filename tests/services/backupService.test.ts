import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { join } from 'path'
import { tmpdir } from 'os'
import { mkdirSync, rmSync, existsSync, writeFileSync, readFileSync } from 'fs'
import { randomUUID } from 'crypto'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { BackupService } from '../../src/main/services/backupService'
import { initDatabase, closeDatabase, getRawDatabase, type AppDatabase } from '../../src/main/database/connection'

describe('BackupService', () => {
  let testDir: string
  let dbPath: string
  let rawDb: Database.Database
  let db: AppDatabase
  let backupService: BackupService

  beforeEach(() => {
    testDir = join(tmpdir(), `plh-backup-test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
    mkdirSync(testDir, { recursive: true })
    dbPath = join(testDir, 'learning_hub.db')

    const initialized = initDatabase(dbPath)
    rawDb = initialized.rawDb
    db = initialized.db
    runMigrations(rawDb)

    backupService = new BackupService(db)

    // Seed sample course and note
    rawDb
      .prepare(
        `INSERT INTO courses (id, title, root_path, total_duration_seconds, total_lessons, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run('c1', 'TypeScript Masterclass', join(testDir, 'courses', 'ts'), 3600, 10, 'READY')

    rawDb
      .prepare(
        `INSERT INTO course_sections (id, course_id, name, relative_path, sort_order)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run('s1', 'c1', 'Basics', '01-basics', 1)

    rawDb
      .prepare(
        `INSERT INTO course_files (id, course_id, section_id, relative_path, file_name, file_type, file_size, modified_at, fingerprint)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run('f1', 'c1', 's1', '01-basics/intro.mp4', 'intro.mp4', 'VIDEO', 1024, '2026-01-01', 'fp-intro')

    rawDb
      .prepare(
        `INSERT INTO lessons (id, course_id, section_id, file_id, title, duration_seconds, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run('l1', 'c1', 's1', 'f1', 'Introduction', 600, 1)

    rawDb
      .prepare(
        `INSERT INTO notes (id, lesson_id, timestamp_seconds, content)
         VALUES (?, ?, ?, ?)`
      )
      .run('n1', 'l1', 120, 'Crucial note about TypeScript generics')
  })

  afterEach(() => {
    closeDatabase()
    try {
      rmSync(testDir, { recursive: true, force: true })
    } catch {}
  })

  it('creates a consistent SQLite snapshot file with valid metadata', async () => {
    const backupFile = join(testDir, 'manual_backup.db')
    const result = await backupService.createBackup(backupFile)

    expect(result.backupPath).toBe(backupFile)
    expect(existsSync(backupFile)).toBe(true)
    expect(result.sizeBytes).toBeGreaterThan(0)
    expect(result.createdAt).toBeDefined()

    // Verify snapshot can be read independently
    const snapshotDb = new Database(backupFile, { readonly: true })
    const course = snapshotDb.prepare('SELECT * FROM courses WHERE id = ?').get('c1') as { title: string }
    expect(course).toBeDefined()
    expect(course.title).toBe('TypeScript Masterclass')
    snapshotDb.close()
  })

  it('rejects corrupt backup file in pre-flight integrity check before modifying live DB', async () => {
    const corruptFile = join(testDir, 'corrupt_backup.db')
    writeFileSync(corruptFile, 'THIS IS NOT A VALID SQLITE DATABASE FILE')

    await expect(backupService.restoreBackup(corruptFile)).rejects.toThrow(
      /Pre-flight integrity verification failed/
    )

    // Verify live DB was untouched
    const liveRawDb = getRawDatabase()
    const liveCourse = liveRawDb.prepare('SELECT * FROM courses WHERE id = ?').get('c1') as { title: string }
    expect(liveCourse).toBeDefined()
    expect(liveCourse.title).toBe('TypeScript Masterclass')
  })

  it('safely restores from valid backup, creating pre_restore_bak backup and maintaining consistency', async () => {
    // 1. Create backup of current state (contains 'TypeScript Masterclass')
    const backupFile = join(testDir, 'valid_snapshot.db')
    await backupService.createBackup(backupFile)

    // 2. Modify live database: update title and add new course
    rawDb.prepare('UPDATE courses SET title = ? WHERE id = ?').run('Mutated Live Title', 'c1')
    rawDb
      .prepare(
        `INSERT INTO courses (id, title, root_path, total_duration_seconds, total_lessons, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run('c2', 'Rust Systems Programming', join(testDir, 'courses', 'rust'), 7200, 20, 'READY')

    let notifiedNewDb: any = null
    const serviceWithListener = new BackupService(db, (newDb) => {
      notifiedNewDb = newDb
    })

    // 3. Restore from valid_snapshot.db
    const restoreResult = await serviceWithListener.restoreBackup(backupFile)

    expect(restoreResult.success).toBe(true)
    expect(restoreResult.preRestoreBackupPath).toBeDefined()
    expect(existsSync(restoreResult.preRestoreBackupPath!)).toBe(true)
    expect(notifiedNewDb).toBeDefined()

    // 4. Verify live database is restored to original title and c2 does not exist
    const restoredRawDb = getRawDatabase()
    const restoredCourse = restoredRawDb.prepare('SELECT * FROM courses WHERE id = ?').get('c1') as {
      title: string
    }
    expect(restoredCourse.title).toBe('TypeScript Masterclass')

    const c2 = restoredRawDb.prepare('SELECT * FROM courses WHERE id = ?').get('c2')
    expect(c2).toBeUndefined()

    // 5. Verify the safety pre-restore backup still has the mutated state
    const preRestoreDb = new Database(restoreResult.preRestoreBackupPath!, { readonly: true })
    const preRestoreCourse = preRestoreDb.prepare('SELECT * FROM courses WHERE id = ?').get('c1') as {
      title: string
    }
    expect(preRestoreCourse.title).toBe('Mutated Live Title')
    preRestoreDb.close()
  })

  it('exports database metadata to portable JSON and imports into another database', async () => {
    const exportFile = join(testDir, 'metadata_export.json')
    const exportResult = await backupService.exportJsonMetadata(exportFile)

    expect(exportResult.filePath).toBe(exportFile)
    expect(exportResult.count).toBe(1)
    expect(existsSync(exportFile)).toBe(true)

    const rawExported = JSON.parse(readFileSync(exportFile, 'utf-8'))
    expect(rawExported.version).toBe(1)
    expect(rawExported.courses.length).toBe(1)
    expect(rawExported.courses[0].title).toBe('TypeScript Masterclass')
    expect(rawExported.notes.length).toBe(1)
    expect(rawExported.notes[0].content).toBe('Crucial note about TypeScript generics')

    // Close and reset live database to clean slate
    closeDatabase()
    const newDbPath = join(testDir, 'fresh_db.db')
    const fresh = initDatabase(newDbPath)
    runMigrations(fresh.rawDb)
    const freshService = new BackupService(fresh.db)

    // Import into fresh database
    const importResult = await freshService.importJsonMetadata(exportFile)
    expect(importResult.imported).toBe(true)
    expect(importResult.courseCount).toBe(1)

    const importedCourse = fresh.rawDb.prepare('SELECT * FROM courses WHERE id = ?').get('c1') as {
      title: string
    }
    expect(importedCourse).toBeDefined()
    expect(importedCourse.title).toBe('TypeScript Masterclass')

    const importedNote = fresh.rawDb.prepare('SELECT * FROM notes WHERE id = ?').get('n1') as {
      content: string
    }
    expect(importedNote).toBeDefined()
    expect(importedNote.content).toBe('Crucial note about TypeScript generics')
  })

  it('rejects invalid JSON structure during import', async () => {
    const badJsonFile = join(testDir, 'bad_metadata.json')
    writeFileSync(badJsonFile, JSON.stringify({ version: 'INVALID_VERSION', courses: 'NOT_AN_ARRAY' }))

    await expect(backupService.importJsonMetadata(badJsonFile)).rejects.toThrow(
      /JSON does not match expected schema/
    )
  })
})
