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

export const ResetCourseSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
})

export type ResetCourseInput = z.infer<typeof ResetCourseSchema>

export const DeleteCourseSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
})

export type DeleteCourseInput = z.infer<typeof DeleteCourseSchema>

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

// ==========================================
// Phase 9: Practice & Assignment Schemas
// ==========================================

export const CreateAssignmentSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
  title: z.string().min(1, 'Assignment title is required').max(200),
  description: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  estimatedMinutes: z.number().int().min(1).max(1440).default(60),
})

export type CreateAssignmentInput = z.infer<typeof CreateAssignmentSchema>

export const UpdateAssignmentSchema = z.object({
  id: z.string().uuid('Invalid assignment ID format'),
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  estimatedMinutes: z.number().int().min(1).max(1440).optional(),
  status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE']).optional(),
  spentMinutes: z.number().int().min(0).optional(),
  notes: z.string().optional().nullable(),
})

export type UpdateAssignmentInput = z.infer<typeof UpdateAssignmentSchema>

export const DeleteTaskSchema = z.object({
  id: z.string().uuid('Invalid ID format'),
})

export type DeleteTaskInput = z.infer<typeof DeleteTaskSchema>

export const CreatePracticeTaskSchema = z.object({
  courseId: z.string().uuid('Invalid course ID format'),
  sectionId: z.string().uuid('Invalid section ID format').optional().nullable(),
  title: z.string().min(1, 'Practice task title is required').max(200),
  description: z.string().optional().nullable(),
  estimatedMinutes: z.number().int().min(1).max(1440).default(30),
})

export type CreatePracticeTaskInput = z.infer<typeof CreatePracticeTaskSchema>

export const UpdatePracticeTaskSchema = z.object({
  id: z.string().uuid('Invalid task ID format'),
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  estimatedMinutes: z.number().int().min(1).max(1440).optional(),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']).optional(),
})

export type UpdatePracticeTaskInput = z.infer<typeof UpdatePracticeTaskSchema>

export const CalculateWorkloadSchema = z.object({
  videoMinutes: z.number().min(0),
  playbackSpeed: z.number().min(0.25).max(4.0).default(1.0),
  notesMinutes: z.number().min(0).default(0),
  revisionMinutes: z.number().min(0).default(0),
  practiceMinutes: z.number().min(0).default(0),
})

export type CalculateWorkloadInput = z.infer<typeof CalculateWorkloadSchema>

// ==========================================
// Phase 10: Rescheduling Schemas
// ==========================================

export const ReschedulePlanSchema = z.object({
  planId: z.string().uuid('Invalid plan ID format'),
  strategy: z.enum(['AUTO_REALLOCATE', 'EXTEND_DEADLINE', 'INCREASE_CAPACITY']),
  newTargetDate: z.string().optional().nullable(),
  additionalDailyMinutes: z.number().int().min(0).max(720).optional(),
})

export type ReschedulePlanInput = z.infer<typeof ReschedulePlanSchema>

// ==========================================
// Phase 13: Backup & Restore Schemas
// ==========================================

export const CreateBackupSchema = z.object({
  destinationFilePath: z.string().optional(),
})

export type CreateBackupInput = z.infer<typeof CreateBackupSchema>

export const RestoreBackupSchema = z.object({
  backupFilePath: z.string().min(1, 'Backup file path is required'),
})

export type RestoreBackupInput = z.infer<typeof RestoreBackupSchema>

export const ExportJsonSchema = z.object({
  destinationFilePath: z.string().optional(),
})

export type ExportJsonInput = z.infer<typeof ExportJsonSchema>

export const ImportJsonSchema = z.object({
  jsonFilePath: z.string().min(1, 'JSON file path is required'),
})

export type ImportJsonInput = z.infer<typeof ImportJsonSchema>

export const ExportDataSchema = z.object({
  version: z.number().default(1),
  exportedAt: z.string().optional(),
  courses: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        rootPath: z.string(),
        description: z.string().nullable().optional(),
        totalDurationSeconds: z.number().default(0),
        totalLessons: z.number().default(0),
      })
    )
    .default([]),
  sections: z
    .array(
      z.object({
        id: z.string(),
        courseId: z.string(),
        parentSectionId: z.string().nullable().optional(),
        name: z.string(),
        relativePath: z.string(),
        sortOrder: z.number().default(0),
      })
    )
    .default([]),
  lessons: z
    .array(
      z.object({
        id: z.string(),
        courseId: z.string(),
        sectionId: z.string().nullable().optional(),
        title: z.string(),
        durationSeconds: z.number().default(0),
        sortOrder: z.number().default(0),
      })
    )
    .optional()
    .default([]),
  notes: z
    .array(
      z.object({
        id: z.string(),
        lessonId: z.string(),
        timestampSeconds: z.number().nullable().optional(),
        content: z.string(),
        createdAt: z.string().optional(),
        updatedAt: z.string().optional(),
      })
    )
    .default([]),
  bookmarks: z
    .array(
      z.object({
        id: z.string(),
        lessonId: z.string(),
        timestampSeconds: z.number(),
        label: z.string(),
        createdAt: z.string().optional(),
      })
    )
    .default([]),
  learningPlans: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        startDate: z.string(),
        targetDate: z.string().nullable().optional(),
        status: z.string().default('ACTIVE'),
        createdAt: z.string().optional(),
      })
    )
    .default([]),
  availabilityRules: z
    .array(
      z.object({
        id: z.string().optional(),
        dayOfWeek: z.number(),
        availableMinutes: z.number(),
        isRestDay: z.boolean(),
      })
    )
    .default([]),
  settings: z.record(z.string()).default({}),
})

export const ImportBookSchema = z.object({
  filePath: z.string().min(1, 'Book file path is required'),
})

export const SelectFileOptionsSchema = z.object({
  title: z.string().optional(),
  extensions: z.array(z.string()).optional(),
})

export const HighlightColorSchema = z.enum(['yellow', 'green', 'blue', 'coral'])
export type HighlightColor = z.infer<typeof HighlightColorSchema>

export const CreateHighlightSchema = z.object({
  courseId: z.string().min(1, 'Course ID is required'),
  lessonId: z.string().nullable().optional(),
  pageNumber: z.number().int().min(1, 'Page number must be at least 1'),
  selectedText: z.string().min(1, 'Selected text is required'),
  color: HighlightColorSchema.default('yellow'),
  rectsJson: z.string().nullable().optional(),
  noteText: z.string().nullable().optional(),
})
export type CreateHighlightInput = z.infer<typeof CreateHighlightSchema>

export const DeleteHighlightSchema = z.object({
  id: z.string().min(1, 'Highlight ID is required'),
})
export type DeleteHighlightInput = z.infer<typeof DeleteHighlightSchema>

export const ListHighlightsSchema = z.object({
  courseId: z.string().min(1, 'Course ID is required'),
  pageNumber: z.number().int().min(1).optional(),
})
export type ListHighlightsInput = z.infer<typeof ListHighlightsSchema>

export const CreateNoteSchema = z.object({
  lessonId: z.string().min(1, 'Lesson ID is required'),
  timestampSeconds: z.number().nullable().optional(),
  content: z.string().min(1, 'Note content cannot be empty'),
})
export type CreateNoteInput = z.infer<typeof CreateNoteSchema>

export const UpdateNoteSchema = z.object({
  id: z.string().min(1, 'Note ID is required'),
  content: z.string().min(1, 'Note content cannot be empty'),
})
export type UpdateNoteInput = z.infer<typeof UpdateNoteSchema>

export const DeleteNoteSchema = z.object({
  id: z.string().min(1, 'Note ID is required'),
})
export type DeleteNoteInput = z.infer<typeof DeleteNoteSchema>

export const ListNotesSchema = z.object({
  courseId: z.string().min(1, 'Course ID is required'),
})
export type ListNotesInput = z.infer<typeof ListNotesSchema>






