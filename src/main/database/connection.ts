import Database from 'better-sqlite3'
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
import * as schema from '../../infrastructure/repositories/schema'
import { logger } from '../services/logger'

export type AppDatabase = BetterSQLite3Database<typeof schema>

let sqliteInstance: Database.Database | null = null
let drizzleInstance: AppDatabase | null = null
let activeDbPath: string = ''

export function getDatabasePath(): string {
  return activeDbPath
}

export function initDatabase(customPath?: string): { rawDb: Database.Database; db: AppDatabase } {
  let dbPath = customPath

  if (!dbPath) {
    const userData = app?.getPath ? app.getPath('userData') : process.cwd()
    if (!existsSync(userData)) {
      mkdirSync(userData, { recursive: true })
    }
    dbPath = join(userData, 'learning_hub.db')
  }

  activeDbPath = dbPath

  logger.info({ dbPath }, 'Initializing SQLite database')

  const sqlite = new Database(dbPath)

  // Configure SQLite PRAGMAs for concurrency and durability
  if (dbPath !== ':memory:') {
    sqlite.pragma('journal_mode = WAL')
  }
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('busy_timeout = 5000')
  sqlite.pragma('synchronous = NORMAL')

  const db = drizzle(sqlite, { schema })

  sqliteInstance = sqlite
  drizzleInstance = db

  return { rawDb: sqlite, db }
}

export function reinitializeDatabase(customPath?: string): { rawDb: Database.Database; db: AppDatabase } {
  closeDatabase()
  return initDatabase(customPath || activeDbPath)
}

export function getDatabase(): AppDatabase {
  if (!drizzleInstance) {
    const initialized = initDatabase()
    return initialized.db
  }
  return drizzleInstance
}

export function getRawDatabase(): Database.Database {
  if (!sqliteInstance) {
    const initialized = initDatabase()
    return initialized.rawDb
  }
  return sqliteInstance
}

export function closeDatabase(): void {
  if (sqliteInstance) {
    try {
      sqliteInstance.close()
    } catch (err) {
      logger.error({ error: err }, 'Error closing SQLite database')
    }
    sqliteInstance = null
    drizzleInstance = null
  }
}
