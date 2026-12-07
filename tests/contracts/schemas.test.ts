import { describe, it, expect } from 'vitest'
import {
  ImportCourseSchema,
  RescanCourseSchema,
  RelocateCourseSchema,
  SaveLessonProgressSchema,
  OpenExternalFileSchema,
  AppSettingsSchema,
  AvailabilityRuleSchema,
  UpdateAvailabilitySchema,
  GenerateScheduleSchema,
  ClearScheduleSchema,
  CreateAssignmentSchema,
  UpdateAssignmentSchema,
  CreatePracticeTaskSchema,
  UpdatePracticeTaskSchema,
  CalculateWorkloadSchema,
  ReschedulePlanSchema,
  ResetCourseSchema,
  DeleteCourseSchema,
  ImportBookSchema,
  SelectFileOptionsSchema,
  CreateHighlightSchema,
  HighlightColorSchema,
  DeleteHighlightSchema,
  CreateNoteSchema,
  UpdateNoteSchema,
  DeleteNoteSchema,
} from '../../src/shared/schemas'

describe('Zod Contracts & Schemas Validation', () => {
  it('validates ImportCourseSchema correctly', () => {
    expect(ImportCourseSchema.safeParse({ folderPath: '/valid/path' }).success).toBe(true)
    expect(ImportCourseSchema.safeParse({ folderPath: '' }).success).toBe(false)
    expect(ImportCourseSchema.safeParse({}).success).toBe(false)
  })

  it('validates RescanCourseSchema correctly', () => {
    expect(
      RescanCourseSchema.safeParse({ courseId: '123e4567-e89b-12d3-a456-426614174000' }).success
    ).toBe(true)
    expect(RescanCourseSchema.safeParse({ courseId: 'invalid-uuid' }).success).toBe(false)
  })

  it('validates RelocateCourseSchema correctly', () => {
    expect(
      RelocateCourseSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
        newRootPath: '/new/path',
      }).success
    ).toBe(true)
    expect(
      RelocateCourseSchema.safeParse({
        courseId: '123e4567-e89b-12d3-a456-426614174000',
        newRootPath: '',
      }).success
    ).toBe(false)
  })

  it('validates SaveLessonProgressSchema correctly', () => {
    const valid = {
      courseId: '123e4567-e89b-12d3-a456-426614174000',
      lessonId: '123e4567-e89b-12d3-a456-426614174001',
      lastPositionSeconds: 120.5,
      watchedDeltaSeconds: 10,
      interval: {
        startSeconds: 110,
        endSeconds: 120,
      },
    }
    expect(SaveLessonProgressSchema.safeParse(valid).success).toBe(true)
  })

  it('validates OpenExternalFileSchema correctly', () => {
    expect(OpenExternalFileSchema.safeParse({ filePath: '/test/notes.pdf' }).success).toBe(true)
    expect(OpenExternalFileSchema.safeParse({ filePath: '' }).success).toBe(false)
  })

  it('validates AppSettingsSchema with defaults', () => {
    const parsed = AppSettingsSchema.safeParse({})
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.theme).toBe('dark')
      expect(parsed.data.defaultPlaybackSpeed).toBe(1.0)
      expect(parsed.data.completionThresholdPercentage).toBe(90)
    }
  })

  it('validates AvailabilityRuleSchema and UpdateAvailabilitySchema', () => {
    const validRule = {
      dayOfWeek: 1,
      availableMinutes: 120,
      isRestDay: false,
    }
    expect(AvailabilityRuleSchema.safeParse(validRule).success).toBe(true)

    const invalidDay = {
      dayOfWeek: 7, // Invalid day (0-6 allowed)
      availableMinutes: 60,
      isRestDay: false,
    }
    expect(AvailabilityRuleSchema.safeParse(invalidDay).success).toBe(false)

    expect(UpdateAvailabilitySchema.safeParse({ rules: [validRule] }).success).toBe(true)
    expect(UpdateAvailabilitySchema.safeParse({ rules: [] }).success).toBe(false)
  })

  it('validates GenerateScheduleSchema correctly', () => {
    const valid = {
      courseId: '123e4567-e89b-12d3-a456-426614174000',
      planTitle: 'Mastering TypeScript',
      targetDate: '2026-12-31',
      maxSessionMinutes: 90,
      bufferPercentage: 15,
    }
    expect(GenerateScheduleSchema.safeParse(valid).success).toBe(true)

    const invalidUuid = {
      courseId: 'bad-uuid',
      planTitle: 'Test',
    }
    expect(GenerateScheduleSchema.safeParse(invalidUuid).success).toBe(false)

    const emptyTitle = {
      courseId: '123e4567-e89b-12d3-a456-426614174000',
      planTitle: '',
    }
    expect(GenerateScheduleSchema.safeParse(emptyTitle).success).toBe(false)
  })

  it('validates ClearScheduleSchema correctly', () => {
    expect(
      ClearScheduleSchema.safeParse({ planId: '123e4567-e89b-12d3-a456-426614174000' }).success
    ).toBe(true)
    expect(ClearScheduleSchema.safeParse({ planId: 'invalid-uuid' }).success).toBe(false)
  })

  it('validates CreateAssignmentSchema and UpdateAssignmentSchema', () => {
    const validAssignment = {
      courseId: '123e4567-e89b-12d3-a456-426614174000',
      title: 'Build API',
      description: 'REST endpoints',
      dueDate: '2026-12-20',
      estimatedMinutes: 90,
    }
    expect(CreateAssignmentSchema.safeParse(validAssignment).success).toBe(true)

    const validUpdate = {
      id: '123e4567-e89b-12d3-a456-426614174001',
      status: 'COMPLETED' as const,
      spentMinutes: 80,
    }
    expect(UpdateAssignmentSchema.safeParse(validUpdate).success).toBe(true)
  })

  it('validates PracticeTask schemas and CalculateWorkloadSchema', () => {
    const validTask = {
      courseId: '123e4567-e89b-12d3-a456-426614174000',
      title: 'Algorithm Drill',
      estimatedMinutes: 30,
    }
    expect(CreatePracticeTaskSchema.safeParse(validTask).success).toBe(true)

    const validWorkload = {
      videoMinutes: 120,
      playbackSpeed: 1.25,
      notesMinutes: 20,
      practiceMinutes: 40,
    }
    expect(CalculateWorkloadSchema.safeParse(validWorkload).success).toBe(true)
  })

  it('validates ReschedulePlanSchema correctly', () => {
    const valid = {
      planId: '123e4567-e89b-12d3-a456-426614174000',
      strategy: 'AUTO_REALLOCATE' as const,
    }
    expect(ReschedulePlanSchema.safeParse(valid).success).toBe(true)

    const validCapacity = {
      planId: '123e4567-e89b-12d3-a456-426614174000',
      strategy: 'INCREASE_CAPACITY' as const,
      additionalDailyMinutes: 45,
    }
    expect(ReschedulePlanSchema.safeParse(validCapacity).success).toBe(true)

    const invalidStrategy = {
      planId: '123e4567-e89b-12d3-a456-426614174000',
      strategy: 'INVALID_STRATEGY',
    }
    expect(ReschedulePlanSchema.safeParse(invalidStrategy).success).toBe(false)
  })

  it('validates ResetCourseSchema and DeleteCourseSchema correctly', () => {
    const valid = { courseId: '123e4567-e89b-12d3-a456-426614174000' }
    const invalid = { courseId: 'not-a-uuid' }
    const missing = {}

    expect(ResetCourseSchema.safeParse(valid).success).toBe(true)
    expect(ResetCourseSchema.safeParse(invalid).success).toBe(false)
    expect(ResetCourseSchema.safeParse(missing).success).toBe(false)

    expect(DeleteCourseSchema.safeParse(valid).success).toBe(true)
    expect(DeleteCourseSchema.safeParse(invalid).success).toBe(false)
    expect(DeleteCourseSchema.safeParse(missing).success).toBe(false)
  })

  it('validates ImportBookSchema and SelectFileOptionsSchema correctly', () => {
    expect(ImportBookSchema.safeParse({ filePath: 'C:\\Books\\CleanCode.pdf' }).success).toBe(true)
    expect(ImportBookSchema.safeParse({ filePath: '' }).success).toBe(false)
    expect(ImportBookSchema.safeParse({}).success).toBe(false)

    expect(SelectFileOptionsSchema.safeParse({}).success).toBe(true)
    expect(
      SelectFileOptionsSchema.safeParse({ title: 'Pick PDF', extensions: ['pdf'] }).success
    ).toBe(true)
  })

  it('validates Highlight schemas correctly', () => {
    expect(HighlightColorSchema.safeParse('yellow').success).toBe(true)
    expect(HighlightColorSchema.safeParse('coral').success).toBe(true)
    expect(HighlightColorSchema.safeParse('purple').success).toBe(false)

    expect(
      CreateHighlightSchema.safeParse({
        courseId: 'course-1',
        lessonId: 'chap-1',
        pageNumber: 5,
        selectedText: 'Important concept',
        color: 'green',
      }).success
    ).toBe(true)

    // Missing selectedText or invalid page
    expect(
      CreateHighlightSchema.safeParse({
        courseId: 'course-1',
        pageNumber: 0,
        selectedText: 'text',
      }).success
    ).toBe(false)

    expect(DeleteHighlightSchema.safeParse({ id: 'hl-1' }).success).toBe(true)
    expect(DeleteHighlightSchema.safeParse({ id: '' }).success).toBe(false)
  })

  it('validates Note schemas correctly', () => {
    expect(
      CreateNoteSchema.safeParse({
        lessonId: 'chap-1',
        timestampSeconds: 12,
        content: 'Summary note',
      }).success
    ).toBe(true)

    expect(CreateNoteSchema.safeParse({ lessonId: '', content: 'Summary' }).success).toBe(false)
    expect(CreateNoteSchema.safeParse({ lessonId: 'chap-1', content: '' }).success).toBe(false)

    expect(UpdateNoteSchema.safeParse({ id: 'n-1', content: 'Updated note' }).success).toBe(true)
    expect(UpdateNoteSchema.safeParse({ id: 'n-1', content: '' }).success).toBe(false)

    expect(DeleteNoteSchema.safeParse({ id: 'n-1' }).success).toBe(true)
  })
})
