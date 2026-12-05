import { eq } from 'drizzle-orm'
import { applicationSettings } from './schema'
import type { AppDatabase } from '../../main/database/connection'
import type { AppSettings } from '../../shared/types'

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  defaultPlaybackSpeed: 1.0,
  completionThresholdPercentage: 90,
  dailyGoalMinutes: 60,
  autoRescanIntervalMinutes: 60,
  customMediaProtocolsEnabled: true,
}

const SETTINGS_KEY = 'global_settings'

export class SettingsRepository {
  constructor(private readonly db: AppDatabase) {}

  getSettings(): AppSettings {
    const row = this.db
      .select()
      .from(applicationSettings)
      .where(eq(applicationSettings.key, SETTINGS_KEY))
      .get()

    if (!row) {
      return DEFAULT_SETTINGS
    }

    try {
      const parsed = JSON.parse(row.value) as Partial<AppSettings>
      return { ...DEFAULT_SETTINGS, ...parsed }
    } catch {
      return DEFAULT_SETTINGS
    }
  }

  updateSettings(partial: Partial<AppSettings>): AppSettings {
    const current = this.getSettings()
    const updated: AppSettings = { ...current, ...partial }

    this.db
      .insert(applicationSettings)
      .values({
        key: SETTINGS_KEY,
        value: JSON.stringify(updated),
      })
      .onConflictDoUpdate({
        target: applicationSettings.key,
        set: { value: JSON.stringify(updated) },
      })
      .run()

    return updated
  }
}
