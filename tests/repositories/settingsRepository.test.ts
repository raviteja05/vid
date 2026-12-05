import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { SettingsRepository } from '../../src/infrastructure/repositories'

describe('SettingsRepository', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let settingsRepo: SettingsRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    settingsRepo = new SettingsRepository(db)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('returns default settings when none stored', () => {
    const settings = settingsRepo.getSettings()
    expect(settings.theme).toBe('dark')
    expect(settings.defaultPlaybackSpeed).toBe(1.0)
    expect(settings.completionThresholdPercentage).toBe(90)
    expect(settings.dailyGoalMinutes).toBe(60)
  })

  it('updates and persists settings changes', () => {
    const updated = settingsRepo.updateSettings({
      defaultPlaybackSpeed: 1.5,
      completionThresholdPercentage: 85,
      dailyGoalMinutes: 90,
    })

    expect(updated.defaultPlaybackSpeed).toBe(1.5)
    expect(updated.completionThresholdPercentage).toBe(85)
    expect(updated.dailyGoalMinutes).toBe(90)

    // Re-query from database
    const fetched = settingsRepo.getSettings()
    expect(fetched.defaultPlaybackSpeed).toBe(1.5)
    expect(fetched.completionThresholdPercentage).toBe(85)
    expect(fetched.dailyGoalMinutes).toBe(90)
    expect(fetched.theme).toBe('dark') // Preserves unedited fields
  })
})
