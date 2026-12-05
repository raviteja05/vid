import { describe, it, expect } from 'vitest'
import {
  ImportCourseSchema,
  RescanCourseSchema,
  RelocateCourseSchema,
  SaveLessonProgressSchema,
  AppSettingsSchema,
  AvailabilityRuleSchema,
  ClearScheduleSchema,
  GenerateScheduleSchema,
  UpdateAvailabilitySchema,
} from '../../src/shared/schemas'

describe('Validation Schemas', () => {
  describe('ImportCourseSchema', () => {
    it('validates a valid folder path', () => {
      const result = ImportCourseSchema.safeParse({ folderPath: 'C:\\Courses\\WebDev' })
      expect(result.success).toBe(true)
    })

    it('rejects an empty folder path', () => {
      const result = ImportCourseSchema.safeParse({ folderPath: '' })
      expect(result.success).toBe(false)
    })
  })

  describe('RescanCourseSchema', () => {
    it('validates a valid UUID courseId', () => {
      const result = RescanCourseSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
      })
      expect(result.success).toBe(true)
    })

    it('rejects non-uuid courseId', () => {
      const result = RescanCourseSchema.safeParse({ courseId: 'not-a-uuid' })
      expect(result.success).toBe(false)
    })
  })

  describe('SaveLessonProgressSchema', () => {
    it('validates correct progress data', () => {
      const result = SaveLessonProgressSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
        lessonId: '123e4567-e89b-12d3-a456-426614174001',
        lastPositionSeconds: 120.5,
        watchedDeltaSeconds: 5,
        completed: false,
      })
      expect(result.success).toBe(true)
    })

    it('rejects negative positions', () => {
      const result = SaveLessonProgressSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
        lessonId: '123e4567-e89b-12d3-a456-426614174001',
        lastPositionSeconds: -10,
        watchedDeltaSeconds: 5,
      })
      expect(result.success).toBe(false)
    })
  })

  describe('AppSettingsSchema', () => {
    it('applies default settings properly', () => {
      const result = AppSettingsSchema.safeParse({})
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.theme).toBe('dark')
        expect(result.data.defaultPlaybackSpeed).toBe(1.0)
        expect(result.data.completionThresholdPercentage).toBe(90)
        expect(result.data.dailyGoalMinutes).toBe(60)
      }
    })

    it('rejects out of range playback speeds', () => {
      const result = AppSettingsSchema.safeParse({ defaultPlaybackSpeed: 10.0 })
      expect(result.success).toBe(false)
    })
  })

  describe('UpdateAvailabilitySchema', () => {
    it('validates a valid set of weekday rules', () => {
      const result = UpdateAvailabilitySchema.safeParse({
        rules: [
          { dayOfWeek: 1, availableMinutes: 60, isRestDay: false },
          { dayOfWeek: 2, availableMinutes: 90, isRestDay: false },
          { dayOfWeek: 0, availableMinutes: 0, isRestDay: true },
        ],
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid weekday out of 0-6 range', () => {
      const result = UpdateAvailabilitySchema.safeParse({
        rules: [{ dayOfWeek: 7, availableMinutes: 60, isRestDay: false }],
      })
      expect(result.success).toBe(false)
    })

    it('rejects minutes exceeding 1440 (24 hours)', () => {
      const result = UpdateAvailabilitySchema.safeParse({
        rules: [{ dayOfWeek: 1, availableMinutes: 1500, isRestDay: false }],
      })
      expect(result.success).toBe(false)
    })

    it('rejects negative minutes', () => {
      const result = UpdateAvailabilitySchema.safeParse({
        rules: [{ dayOfWeek: 1, availableMinutes: -10, isRestDay: false }],
      })
      expect(result.success).toBe(false)
    })
  })

  describe('GenerateScheduleSchema', () => {
    it('validates valid generation parameters', () => {
      const result = GenerateScheduleSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
        planTitle: 'React Mastery Plan',
        targetDate: '2026-12-25',
        maxSessionMinutes: 60,
      })
      expect(result.success).toBe(true)
    })

    it('rejects missing plan title', () => {
      const result = GenerateScheduleSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
        planTitle: '',
      })
      expect(result.success).toBe(false)
    })

    it('rejects invalid courseId format', () => {
      const result = GenerateScheduleSchema.safeParse({
        courseId: 'not-a-valid-uuid',
        planTitle: 'Test Plan',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('ClearScheduleSchema', () => {
    it('validates valid planId', () => {
      const result = ClearScheduleSchema.safeParse({
        planId: '123e4567-e89b-12d3-a456-426614174000',
      })
      expect(result.success).toBe(true)
    })

    it('rejects invalid planId format', () => {
      const result = ClearScheduleSchema.safeParse({
        planId: 'bad-id',
      })
      expect(result.success).toBe(false)
    })
  })
})
