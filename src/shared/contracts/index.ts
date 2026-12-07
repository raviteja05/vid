import type {
  AchievementDefinition,
  AnalyticsSummary,
  AppSettings,
  Assignment,
  AvailabilityRule,
  BackupInfo,
  CalendarScheduleData,
  Course,
  CourseCompletionTrend,
  CourseDetails,
  DailyStudyRecord,
  DashboardOverview,
  ExportData,
  FeasibilityReport,
  GamificationProfile,
  LearningPlan,
  LessonProgress,
  LevelInfo,
  PracticeTask,
  ReschedulePreview,
  RestoreResult,
  Reward,
  ScheduleEntry,
  SchedulePlanStatus,
  SystemInfo,
  WorkloadEstimate,
} from '../types'
import type {
  AppSettingsInput,
  AvailabilityRuleInput,
  CalculateWorkloadInput,
  ClearScheduleInput,
  CreateAssignmentInput,
  CreateBackupInput,
  CreatePracticeTaskInput,
  DeleteCourseInput,
  DeleteTaskInput,
  ExportJsonInput,
  GenerateScheduleInput,
  GetPlanStatusInput,
  GetScheduleInput,
  ImportBookSchema,
  ImportCourseInput,
  ImportJsonInput,
  RelocateCourseInput,
  RescanCourseInput,
  ReschedulePlanInput,
  ResetCourseInput,
  RestoreBackupInput,
  SaveLessonProgressInput,
  SelectFileOptionsSchema,
  UpdateAssignmentInput,
  UpdateAvailabilityInput,
  UpdatePracticeTaskInput,
  CreateHighlightInput,
  DeleteHighlightInput,
  ListHighlightsInput,
  CreateNoteInput,
  UpdateNoteInput,
  DeleteNoteInput,
  ListNotesInput,
} from '../schemas'
import type { z } from 'zod'
import type { BookHighlight, Note, NoteWithLesson } from '../types'

export type ImportBookInput = z.infer<typeof ImportBookSchema>
export type SelectFileOptionsInput = z.infer<typeof SelectFileOptionsSchema>

export const IPC_CHANNELS = {
  APP: {
    GET_INFO: 'app:get-info',
    SELECT_DIRECTORY: 'app:select-directory',
    SELECT_FILE: 'app:select-file',
    OPEN_EXTERNAL: 'app:open-external',
    GET_SETTINGS: 'app:get-settings',
    UPDATE_SETTINGS: 'app:update-settings',
  },
  BOOK: {
    IMPORT: 'book:import',
  },
  COURSE: {
    IMPORT: 'course:import',
    LIST: 'course:list',
    GET_BY_ID: 'course:get-by-id',
    GET_DETAILS: 'course:get-details',
    RESCAN: 'course:rescan',
    DELETE: 'course:delete',
    RESET: 'course:reset',
    RELOCATE: 'course:relocate',
  },
  LESSON: {
    GET_PROGRESS: 'lesson:get-progress',
    SAVE_PROGRESS: 'lesson:save-progress',
  },
  STATS: {
    GET_DASHBOARD: 'stats:get-dashboard',
  },
  CALENDAR: {
    GET_AVAILABILITY: 'calendar:get-availability',
    SET_AVAILABILITY: 'calendar:set-availability',
    GET_SCHEDULE: 'calendar:get-schedule',
    GENERATE_SCHEDULE: 'calendar:generate-schedule',
    CLEAR_SCHEDULE: 'calendar:clear-schedule',
    GET_PLAN_STATUS: 'calendar:get-plan-status',
    PREVIEW_RESCHEDULE: 'calendar:preview-reschedule',
    APPLY_RESCHEDULE: 'calendar:apply-reschedule',
  },
  PRACTICE: {
    LIST_TASKS: 'practice:list-tasks',
    CREATE_TASK: 'practice:create-task',
    UPDATE_TASK: 'practice:update-task',
    DELETE_TASK: 'practice:delete-task',
    LIST_ASSIGNMENTS: 'practice:list-assignments',
    CREATE_ASSIGNMENT: 'practice:create-assignment',
    UPDATE_ASSIGNMENT: 'practice:update-assignment',
    DELETE_ASSIGNMENT: 'practice:delete-assignment',
    CALCULATE_WORKLOAD: 'practice:calculate-workload',
  },
  MEDIA: {
    GET_RESOLVED_PATH: 'media:get-resolved-path',
  },
  REWARDS: {
    GET_PROFILE: 'rewards:get-profile',
    CLAIM_REWARD: 'rewards:claim-reward',
    RECORD_ACTIVITY: 'rewards:record-activity',
  },
  ANALYTICS: {
    GET_SUMMARY: 'analytics:get-summary',
    GET_TIME_SERIES: 'analytics:get-time-series',
  },
  HIGHLIGHT: {
    LIST_BY_COURSE: 'highlight:list-by-course',
    CREATE: 'highlight:create',
    DELETE: 'highlight:delete',
  },
  NOTE: {
    LIST_BY_COURSE: 'note:list-by-course',
    CREATE: 'note:create',
    UPDATE: 'note:update',
    DELETE: 'note:delete',
  },
  BACKUP: {
    CREATE: 'backup:create',
    RESTORE: 'backup:restore',
    EXPORT_JSON: 'backup:export-json',
    IMPORT_JSON: 'backup:import-json',
    SELECT_BACKUP_PATH: 'backup:select-backup-path',
    SELECT_RESTORE_FILE: 'backup:select-restore-file',
  },
} as const

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
    details?: unknown
  }
}

export interface WindowApi {
  app: {
    getInfo: () => Promise<ApiResponse<SystemInfo>>
    selectDirectory: () => Promise<ApiResponse<string | null>>
    selectFile: (options?: SelectFileOptionsInput) => Promise<ApiResponse<string | null>>
    openExternal: (filePath: string) => Promise<ApiResponse<void>>
    getSettings: () => Promise<ApiResponse<AppSettings>>
    updateSettings: (settings: AppSettingsInput) => Promise<ApiResponse<AppSettings>>
  }
  book: {
    importBook: (input: ImportBookInput) => Promise<ApiResponse<Course>>
  }
  course: {
    importCourse: (input: ImportCourseInput) => Promise<ApiResponse<Course>>
    listCourses: () => Promise<ApiResponse<Course[]>>
    getCourse: (courseId: string) => Promise<ApiResponse<Course | null>>
    getCourseDetails: (courseId: string) => Promise<ApiResponse<CourseDetails | null>>
    rescanCourse: (input: RescanCourseInput) => Promise<ApiResponse<Course>>
    deleteCourse: (courseId: string | DeleteCourseInput) => Promise<ApiResponse<boolean>>
    resetCourse: (input: ResetCourseInput | { courseId: string }) => Promise<ApiResponse<boolean>>
    relocateCourse: (input: RelocateCourseInput) => Promise<ApiResponse<Course>>
  }
  lesson: {
    getProgress: (lessonId: string) => Promise<ApiResponse<LessonProgress | null>>
    saveProgress: (input: SaveLessonProgressInput) => Promise<ApiResponse<LessonProgress>>
  }
  stats: {
    getDashboard: () => Promise<ApiResponse<DashboardOverview>>
  }
  calendar: {
    getAvailability: () => Promise<ApiResponse<AvailabilityRule[]>>
    setAvailability: (
      input: UpdateAvailabilityInput | AvailabilityRuleInput[]
    ) => Promise<ApiResponse<AvailabilityRule[]>>
    getSchedule: (range?: GetScheduleInput) => Promise<ApiResponse<CalendarScheduleData>>
    generateSchedule: (
      input: GenerateScheduleInput
    ) => Promise<
      ApiResponse<{
        plan: LearningPlan
        entries: ScheduleEntry[]
        feasibility: FeasibilityReport
      }>
    >
    clearSchedule: (planId: string) => Promise<ApiResponse<boolean>>
    getPlanStatus: (planId?: string) => Promise<ApiResponse<SchedulePlanStatus | null>>
    previewReschedule: (input: ReschedulePlanInput) => Promise<ApiResponse<ReschedulePreview>>
    applyReschedule: (input: ReschedulePlanInput) => Promise<ApiResponse<ReschedulePreview>>
  }
  practice: {
    listTasks: (courseId?: string) => Promise<ApiResponse<PracticeTask[]>>
    createTask: (input: CreatePracticeTaskInput) => Promise<ApiResponse<PracticeTask>>
    updateTask: (input: UpdatePracticeTaskInput) => Promise<ApiResponse<PracticeTask>>
    deleteTask: (taskId: string) => Promise<ApiResponse<boolean>>
    listAssignments: (courseId?: string) => Promise<ApiResponse<Assignment[]>>
    createAssignment: (input: CreateAssignmentInput) => Promise<ApiResponse<Assignment>>
    updateAssignment: (input: UpdateAssignmentInput) => Promise<ApiResponse<Assignment>>
    deleteAssignment: (assignmentId: string) => Promise<ApiResponse<boolean>>
    calculateWorkload: (input: CalculateWorkloadInput) => Promise<ApiResponse<WorkloadEstimate>>
  }
  rewards: {
    getProfile: () => Promise<ApiResponse<GamificationProfile>>
    claimReward: (input: { rewardType: string; points: number; sourceEventId: string }) => Promise<ApiResponse<boolean>>
    recordActivity: (date?: string) => Promise<ApiResponse<GamificationProfile>>
  }
  analytics: {
    getSummary: (days?: number) => Promise<ApiResponse<AnalyticsSummary>>
    getTimeSeries: (days?: number) => Promise<ApiResponse<DailyStudyRecord[]>>
  }
  highlight: {
    listByCourse: (
      input: ListHighlightsInput | { courseId: string; pageNumber?: number }
    ) => Promise<ApiResponse<BookHighlight[]>>
    createHighlight: (input: CreateHighlightInput) => Promise<ApiResponse<BookHighlight>>
    deleteHighlight: (
      input: DeleteHighlightInput | { id: string }
    ) => Promise<ApiResponse<boolean>>
  }
  note: {
    listByCourse: (
      input: ListNotesInput | { courseId: string }
    ) => Promise<ApiResponse<NoteWithLesson[]>>
    createNote: (input: CreateNoteInput) => Promise<ApiResponse<Note>>
    updateNote: (input: UpdateNoteInput) => Promise<ApiResponse<Note>>
    deleteNote: (input: DeleteNoteInput | { id: string }) => Promise<ApiResponse<boolean>>
  }
  backup: {
    createBackup: (input?: CreateBackupInput) => Promise<ApiResponse<BackupInfo>>
    restoreBackup: (input: RestoreBackupInput) => Promise<ApiResponse<RestoreResult>>
    exportJson: (input?: ExportJsonInput) => Promise<ApiResponse<{ filePath: string; count: number }>>
    importJson: (input: ImportJsonInput) => Promise<ApiResponse<{ imported: boolean; courseCount: number }>>
    selectBackupPath: () => Promise<ApiResponse<string | null>>
    selectRestoreFile: () => Promise<ApiResponse<string | null>>
  }
}

export function buildMediaUrl(courseId: string, relativePath: string): string {
  const cleanPath = relativePath.replace(/\\/g, '/')
  return `plh-media://course/${courseId}/${encodeURIComponent(cleanPath)}`
}
