import { z } from 'zod'

export const ImportCourseSchema = z.object({
  folderPath: z.string().min(1, 'Course folder path is required'),
})

export type ImportCourseInput = z.infer<typeof ImportCourseSchema>

export const RescanCourseSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
})

export type RescanCourseInput = z.infer<typeof RescanCourseSchema>

export const RelocateCourseSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
  newRootPath: z.string().min(1, 'New course root path is required'),
})

export type RelocateCourseInput = z.infer<typeof RelocateCourseSchema>

export const SaveLessonProgressSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
  lessonId: z.string().uuid('Invalid lesson ID format'),
  lastPositionSeconds: z.number().min(0, 'Position must be non-negative'),
  watchedDeltaSeconds: z.number().min(0, 'Watched delta must be non-negative'),
  interval: z
    .object({
      startSeconds: z.number().min(0),
      endSeconds: z.number().min(0),
    })
    .optional(),
  completed: z.boolean().optional(),
})

export type SaveLessonProgressInput = z.infer<typeof SaveLessonProgressSchema>

export const OpenExternalFileSchema = z.object({
  filePath: z.string().min(1, 'File path is required'),
})

export type OpenExternalFileInput = z.infer<typeof OpenExternalFileSchema>

export const AppSettingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).default('dark'),
  defaultPlaybackSpeed: z.number().min(0.25).max(3.0).default(1.0),
  completionThresholdPercentage: z.number().min(50).max(100).default(90),
  dailyGoalMinutes: z.number().min(5).max(720).default(60),
  autoRescanIntervalMinutes: z.number().min(0).max(1440).default(60),
  customMediaProtocolsEnabled: z.boolean().default(true),
})

export type AppSettingsInput = z.infer<typeof AppSettingsSchema>

export const AvailabilityRuleSchema = z.object({
  id: z.string().optional(),
  dayOfWeek: z.number().int().min(0).max(6),
  availableMinutes: z.number().int().min(0).max(1440),
  isRestDay: z.boolean(),
})

export const UpdateAvailabilitySchema = z.object({
  rules: z.array(AvailabilityRuleSchema).min(1).max(7),
})

export type AvailabilityRuleInput = z.infer<typeof AvailabilityRuleSchema>
export type UpdateAvailabilityInput = z.infer<typeof UpdateAvailabilitySchema>

export const GetScheduleSchema = z
  .object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })
  .optional()

export type GetScheduleInput = z.infer<typeof GetScheduleSchema>

export const GenerateScheduleSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
  planTitle: z.string().min(1, 'Plan title is required'),
  targetDate: z.string().optional(),
  startDate: z.string().optional(),
  maxSessionMinutes: z.number().int().min(15).max(720).optional(),
  bufferPercentage: z.number().min(0).max(100).optional(),
})

export type GenerateScheduleInput = z.infer<typeof GenerateScheduleSchema>

export const ClearScheduleSchema = z.object({
  planId: z.string().uuid('Invalid plan ID format'),
})

export type ClearScheduleInput = z.infer<typeof ClearScheduleSchema>

export const GetPlanStatusSchema = z
  .object({
    planId: z.string().uuid('Invalid plan ID format').optional(),
    courseId: z.string().uuid('Invalid course ID format').optional(),
  })
  .optional()

export type GetPlanStatusInput = z.infer<typeof GetPlanStatusSchema>

