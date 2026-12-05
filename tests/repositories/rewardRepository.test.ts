import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from '../../src/infrastructure/repositories/schema'
import { runMigrations } from '../../src/main/database/migrator'
import { RewardRepository } from '../../src/infrastructure/repositories'

describe('RewardRepository', () => {
  let sqlite: Database.Database
  let db: ReturnType<typeof drizzle<typeof schema>>
  let rewardRepo: RewardRepository

  beforeEach(() => {
    sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    runMigrations(sqlite)
    db = drizzle(sqlite, { schema })
    rewardRepo = new RewardRepository(db)
  })

  afterEach(() => {
    sqlite.close()
  })

  it('records rewards and enforces idempotency on sourceEventId', () => {
    const r1 = rewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 10,
      sourceEventId: 'event-lesson-123',
    })
    expect(r1).toBe(true)

    // Attempting same event again must return false and not crash
    const r2 = rewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 10,
      sourceEventId: 'event-lesson-123',
    })
    expect(r2).toBe(false)

    // Total XP must be exactly 10, not 20
    expect(rewardRepo.getTotalXp()).toBe(10)
  })

  it('accumulates XP across different events', () => {
    rewardRepo.recordReward({
      rewardType: 'LESSON_COMPLETE',
      points: 10,
      sourceEventId: 'evt-1',
    })
    rewardRepo.recordReward({
      rewardType: 'SECTION_COMPLETE',
      points: 50,
      sourceEventId: 'evt-2',
    })

    expect(rewardRepo.getTotalXp()).toBe(60)
  })

  it('tracks learning streaks across consecutive calendar days', () => {
    const day1 = rewardRepo.updateStreak('2026-10-01')
    expect(day1.currentStreakDays).toBe(1)
    expect(day1.longestStreakDays).toBe(1)

    // Repeating same day does not advance streak
    const sameDay = rewardRepo.updateStreak('2026-10-01')
    expect(sameDay.currentStreakDays).toBe(1)

    // Next consecutive day advances streak
    const day2 = rewardRepo.updateStreak('2026-10-02')
    expect(day2.currentStreakDays).toBe(2)
    expect(day2.longestStreakDays).toBe(2)

    // Skipping a day resets current streak to 1, preserving longest
    const day4 = rewardRepo.updateStreak('2026-10-04')
    expect(day4.currentStreakDays).toBe(1)
    expect(day4.longestStreakDays).toBe(2)
  })
})
