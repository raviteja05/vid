import Database from 'better-sqlite3'
import { app } from 'electron'
import { existsSync, mkdirSync, statSync, copyFileSync, unlinkSync, readFileSync, writeFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { eq } from 'drizzle-orm'
import type { AppDatabase } from '../database/connection'
import { getRawDatabase, getDatabasePath, closeDatabase, initDatabase } from '../database/connection'
import { runMigrations } from '../database/migrator'
import { logger } from './logger'
import {
  courses,
  courseSections,
  lessons,
  notes,
  bookmarks,
  learningPlans,
  availabilityRules,
  applicationSettings,
} from '../../infrastructure/repositories/schema'
import type { BackupInfo, RestoreResult, ExportData } from '../../shared/types'
import { ExportDataSchema } from '../../shared/schemas'

export class BackupService {
  constructor(
    private db: AppDatabase,
    private readonly onDbReplaced?: (newDb: AppDatabase) => void
  ) {}

  public setDatabase(db: AppDatabase): void {
    this.db = db
  }

  private getDefaultBackupDirectory(): string {
    const baseDir = app?.getPath ? app.getPath('userData') : process.cwd()
    const backupDir = join(baseDir, 'backups')
    if (!existsSync(backupDir)) {
      mkdirSync(backupDir, { recursive: true })
    }
    return backupDir
  }

  /**
   * Creates a consistent point-in-time SQLite snapshot using rawDb.backup().
   */
  async createBackup(destinationFilePath?: string): Promise<BackupInfo> {
    const rawDb = getRawDatabase()
    const backupDir = this.getDefaultBackupDirectory()

    const destPath =
      destinationFilePath ||
      join(backupDir, `learning_hub_backup_${new Date().toISOString().replace(/[:.]/g, '-')}.db`)

    const destDir = dirname(destPath)
    if (!existsSync(destDir)) {
      mkdirSync(destDir, { recursive: true })
    }

    logger.info({ destPath }, 'Creating SQLite database backup snapshot')

    await rawDb.backup(destPath)

    const stats = statSync(destPath)
    const backupInfo: BackupInfo = {
      backupPath: destPath,
      sizeBytes: stats.size,
      createdAt: new Date().toISOString(),
    }

    logger.info({ backupPath: destPath, sizeBytes: stats.size }, 'Database backup created successfully')
    return backupInfo
  }

  /**
   * Verifies candidate backup integrity and safely restores the database.
   */
  async restoreBackup(backupFilePath: string): Promise<RestoreResult> {
    if (!existsSync(backupFilePath)) {
      throw new Error(`Backup file does not exist: ${backupFilePath}`)
    }

    logger.info({ backupFilePath }, 'Starting backup restoration pre-flight check')

    // 1. Pre-flight integrity verification: open candidate file in temporary DB
    let testDb: Database.Database | null = null
    try {
      testDb = new Database(backupFilePath, { readonly: true })
      const result = testDb.pragma('integrity_check') as Array<{ integrity_check: string }>
      const isIntegrityOk =
        Array.isArray(result) &&
        result.length > 0 &&
        result[0].integrity_check === 'ok'

      if (!isIntegrityOk) {
        throw new Error('Database integrity check failed: candidate file is corrupt or invalid SQLite database')
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      logger.error({ error: msg, backupFilePath }, 'Pre-flight backup verification failed')
      throw new Error(`Pre-flight integrity verification failed: ${msg}`)
    } finally {
      if (testDb) {
        try {
          testDb.close()
        } catch {
          // ignore close error
        }
      }
    }

    // 2. Back up current live database using rawDb.backup for complete consistency
    const currentDbPath = getDatabasePath()
    let preRestoreBakPath: string | undefined

    if (currentDbPath && currentDbPath !== ':memory:' && existsSync(currentDbPath)) {
      preRestoreBakPath = `${currentDbPath}.pre_restore_bak`
      try {
        const liveRawDb = getRawDatabase()
        try {
          liveRawDb.pragma('wal_checkpoint(TRUNCATE)')
        } catch {}
        await liveRawDb.backup(preRestoreBakPath)
        logger.info({ preRestoreBakPath }, 'Active database saved to safety pre-restore backup')
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        logger.error({ error: msg }, 'Failed to create safety pre-restore backup')
        throw new Error(`Failed to create pre-restore backup: ${msg}`)
      }
    }

    // 3. Safely close active DB connection
    logger.info('Closing active database connection for restore')
    closeDatabase()

    // 4. Overwrite database file on disk and clean up stale WAL / SHM files
    if (currentDbPath && currentDbPath !== ':memory:') {
      const walFile = `${currentDbPath}-wal`
      const shmFile = `${currentDbPath}-shm`
      if (existsSync(walFile)) {
        try {
          unlinkSync(walFile)
        } catch {}
      }
      if (existsSync(shmFile)) {
        try {
          unlinkSync(shmFile)
        } catch {}
      }

      copyFileSync(backupFilePath, currentDbPath)
    }

    // 5. Re-open database connection
    const { rawDb, db: newDb } = initDatabase(currentDbPath)

    // 6. Run migrations to ensure schema compatibility
    runMigrations(rawDb)

    // 7. Update internal reference and notify listeners
    this.db = newDb
    if (this.onDbReplaced) {
      this.onDbReplaced(newDb)
    }

    logger.info({ restoredFrom: backupFilePath }, 'Database successfully restored and migrated')

    return {
      success: true,
      restoredFrom: backupFilePath,
      preRestoreBackupPath: preRestoreBakPath,
      restoredAt: new Date().toISOString(),
    }
  }

  /**
   * Exports courses metadata, sections, notes, bookmarks, learning plans,
   * availability rules, and settings into portable JSON.
   */
  async exportJsonMetadata(destinationFilePath?: string): Promise<{
    filePath: string
    count: number
    data: ExportData
  }> {
    const backupDir = this.getDefaultBackupDirectory()
    const destPath =
      destinationFilePath ||
      join(backupDir, `learning_hub_metadata_${new Date().toISOString().replace(/[:.]/g, '-')}.json`)

    const destDir = dirname(destPath)
    if (!existsSync(destDir)) {
      mkdirSync(destDir, { recursive: true })
    }

    // Query data
    const courseRows = this.db.select().from(courses).all()
    const sectionRows = this.db.select().from(courseSections).all()
    const lessonRows = this.db.select().from(lessons).all()
    const noteRows = this.db.select().from(notes).all()
    const bookmarkRows = this.db.select().from(bookmarks).all()
    const planRows = this.db.select().from(learningPlans).all()
    const ruleRows = this.db.select().from(availabilityRules).all()
    const settingsRows = this.db.select().from(applicationSettings).all()

    const settingsMap: Record<string, string> = {}
    for (const row of settingsRows) {
      settingsMap[row.key] = row.value
    }

    const exportData: ExportData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      courses: courseRows.map((c) => ({
        id: c.id,
        title: c.title,
        rootPath: c.rootPath,
        description: c.description ?? null,
        totalDurationSeconds: c.totalDurationSeconds,
        totalLessons: c.totalLessons,
      })),
      sections: sectionRows.map((s) => ({
        id: s.id,
        courseId: s.courseId,
        parentSectionId: s.parentSectionId ?? null,
        name: s.name,
        relativePath: s.relativePath,
        sortOrder: s.sortOrder,
      })),
      lessons: lessonRows.map((l) => ({
        id: l.id,
        courseId: l.courseId,
        sectionId: l.sectionId ?? null,
        title: l.title,
        durationSeconds: l.durationSeconds,
        sortOrder: l.sortOrder,
      })),
      notes: noteRows.map((n) => ({
        id: n.id,
        lessonId: n.lessonId,
        timestampSeconds: n.timestampSeconds ?? null,
        content: n.content,
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
      })),
      bookmarks: bookmarkRows.map((b) => ({
        id: b.id,
        lessonId: b.lessonId,
        timestampSeconds: b.timestampSeconds,
        label: b.label,
        createdAt: b.createdAt,
      })),
      learningPlans: planRows.map((p) => ({
        id: p.id,
        title: p.title,
        startDate: p.startDate,
        targetDate: p.targetDate ?? null,
        status: p.status,
        createdAt: p.createdAt,
      })),
      availabilityRules: ruleRows.map((r) => ({
        id: r.id,
        dayOfWeek: r.dayOfWeek,
        availableMinutes: r.availableMinutes,
        isRestDay: Boolean(r.isRestDay),
      })),
      settings: settingsMap,
    }

    writeFileSync(destPath, JSON.stringify(exportData, null, 2), 'utf-8')
    logger.info({ destPath, courseCount: courseRows.length }, 'Exported metadata JSON')

    return {
      filePath: destPath,
      count: courseRows.length,
      data: exportData,
    }
  }

  /**
   * Validates and imports metadata from a portable JSON file.
   */
  async importJsonMetadata(jsonFilePath: string): Promise<{ imported: boolean; courseCount: number }> {
    if (!existsSync(jsonFilePath)) {
      throw new Error(`JSON file does not exist: ${jsonFilePath}`)
    }

    const raw = readFileSync(jsonFilePath, 'utf-8')
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new Error('Invalid JSON format: file could not be parsed')
    }

    const validation = ExportDataSchema.safeParse(parsed)
    if (!validation.success) {
      throw new Error(`JSON does not match expected schema: ${validation.error.message}`)
    }

    const data = validation.data

    const rawDb = getRawDatabase()
    rawDb.pragma('foreign_keys = OFF')

    try {
      this.db.transaction((tx) => {
        // 1. Merge courses
        for (const c of data.courses) {
          const existing = tx.select().from(courses).where(eq(courses.id, c.id)).get()
          if (existing) {
            tx.update(courses)
              .set({
                title: c.title,
                description: c.description ?? null,
                totalDurationSeconds: c.totalDurationSeconds,
                totalLessons: c.totalLessons,
              })
              .where(eq(courses.id, c.id))
              .run()
          } else {
            // Check if rootPath conflicts
            const existingPath = tx.select().from(courses).where(eq(courses.rootPath, c.rootPath)).get()
            const rootPath = existingPath ? `${c.rootPath}_imported_${c.id.substring(0, 6)}` : c.rootPath
            tx.insert(courses)
              .values({
                id: c.id,
                title: c.title,
                rootPath,
                description: c.description ?? null,
                totalDurationSeconds: c.totalDurationSeconds,
                totalLessons: c.totalLessons,
                status: 'READY',
              })
              .run()
          }
        }

        // 2. Merge sections
        for (const s of data.sections) {
          const existing = tx.select().from(courseSections).where(eq(courseSections.id, s.id)).get()
          if (!existing) {
            tx.insert(courseSections)
              .values({
                id: s.id,
                courseId: s.courseId,
                parentSectionId: s.parentSectionId ?? null,
                name: s.name,
                relativePath: s.relativePath,
                sortOrder: s.sortOrder,
              })
              .run()
          }
        }

        // 2.5 Merge lessons if available
        if (data.lessons) {
          for (const l of data.lessons) {
            const existing = tx.select().from(lessons).where(eq(lessons.id, l.id)).get()
            if (!existing) {
              tx.insert(lessons)
                .values({
                  id: l.id,
                  courseId: l.courseId,
                  sectionId: l.sectionId ?? null,
                  fileId: l.id,
                  title: l.title,
                  durationSeconds: l.durationSeconds,
                  sortOrder: l.sortOrder,
                  isPlayable: true,
                })
                .run()
            }
          }
        }

        // 3. Merge notes
        for (const n of data.notes) {
          const existing = tx.select().from(notes).where(eq(notes.id, n.id)).get()
          if (!existing) {
            tx.insert(notes)
              .values({
                id: n.id,
                lessonId: n.lessonId,
                timestampSeconds: n.timestampSeconds ?? null,
                content: n.content,
                createdAt: n.createdAt || new Date().toISOString(),
                updatedAt: n.updatedAt || new Date().toISOString(),
              })
              .run()
          }
        }

        // 4. Merge bookmarks
        for (const b of data.bookmarks) {
          const existing = tx.select().from(bookmarks).where(eq(bookmarks.id, b.id)).get()
          if (!existing) {
            tx.insert(bookmarks)
              .values({
                id: b.id,
                lessonId: b.lessonId,
                timestampSeconds: b.timestampSeconds,
                label: b.label,
                createdAt: b.createdAt || new Date().toISOString(),
              })
              .run()
          }
        }

        // 5. Merge learning plans
        for (const p of data.learningPlans) {
          const existing = tx.select().from(learningPlans).where(eq(learningPlans.id, p.id)).get()
          if (!existing) {
            tx.insert(learningPlans)
              .values({
                id: p.id,
                title: p.title,
                startDate: p.startDate,
                targetDate: p.targetDate ?? null,
                status: p.status,
                createdAt: p.createdAt || new Date().toISOString(),
              })
              .run()
          }
        }

        // 6. Merge availability rules
        for (const r of data.availabilityRules) {
          const existing = tx.select().from(availabilityRules).where(eq(availabilityRules.dayOfWeek, r.dayOfWeek)).get()
          if (existing) {
            tx.update(availabilityRules)
              .set({
                availableMinutes: r.availableMinutes,
                isRestDay: r.isRestDay,
              })
              .where(eq(availabilityRules.dayOfWeek, r.dayOfWeek))
              .run()
          } else {
            tx.insert(availabilityRules)
              .values({
                id: r.id || `rule-${r.dayOfWeek}`,
                dayOfWeek: r.dayOfWeek,
                availableMinutes: r.availableMinutes,
                isRestDay: r.isRestDay,
              })
              .run()
          }
        }

        // 7. Merge settings
        for (const [key, value] of Object.entries(data.settings)) {
          tx.insert(applicationSettings)
            .values({ key, value })
            .onConflictDoUpdate({
              target: applicationSettings.key,
              set: { value },
            })
            .run()
        }
      })
    } finally {
      rawDb.pragma('foreign_keys = ON')
    }

    logger.info({ courseCount: data.courses.length }, 'Imported metadata JSON successfully')
    return { imported: true, courseCount: data.courses.length }
  }

  /**
   * Diagnostic info for storage management in Settings.
   */
  getStorageDiagnostics(): {
    databaseSizeBytes: number
    backupCount: number
    userDataPath: string
  } {
    const currentDbPath = getDatabasePath()
    let dbSize = 0
    if (currentDbPath && existsSync(currentDbPath)) {
      try {
        dbSize = statSync(currentDbPath).size
      } catch {}
    }

    const backupDir = this.getDefaultBackupDirectory()
    let backupCount = 0
    if (existsSync(backupDir)) {
      try {
        const files = readdirSync(backupDir)
        backupCount = files.filter((f) => f.endsWith('.db') || f.endsWith('.json')).length
      } catch {}
    }

    return {
      databaseSizeBytes: dbSize,
      backupCount,
      userDataPath: app?.getPath ? app.getPath('userData') : process.cwd(),
    }
  }
}
