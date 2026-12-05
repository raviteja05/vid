import type {
  AppSettings,
  AvailabilityRule,
  CalendarScheduleData,
  Course,
  CourseDetails,
  DashboardOverview,
  FeasibilityReport,
  LearningPlan,
  LessonProgress,
  ScheduleEntry,
  SchedulePlanStatus,
  SystemInfo,
} from '../types'
import type {
  AppSettingsInput,
  AvailabilityRuleInput,
  ClearScheduleInput,
  GenerateScheduleInput,
  GetPlanStatusInput,
  GetScheduleInput,
  ImportCourseInput,
  RelocateCourseInput,
  RescanCourseInput,
  SaveLessonProgressInput,
  UpdateAvailabilityInput,
} from '../schemas'

export const IPC_CHANNELS = {
  APP: {
    GET_INFO: 'app:get-info',
    SELECT_DIRECTORY: 'app:select-directory',
    OPEN_EXTERNAL: 'app:open-external',
    GET_SETTINGS: 'app:get-settings',
    UPDATE_SETTINGS: 'app:update-settings',
  },
  COURSE: {
    IMPORT: 'course:import',
    LIST: 'course:list',
    GET_BY_ID: 'course:get-by-id',
    GET_DETAILS: 'course:get-details',
    RESCAN: 'course:rescan',
    DELETE: 'course:delete',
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
  },
  MEDIA: {
    GET_RESOLVED_PATH: 'media:get-resolved-path',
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
    openExternal: (filePath: string) => Promise<ApiResponse<void>>
    getSettings: () => Promise<ApiResponse<AppSettings>>
    updateSettings: (settings: AppSettingsInput) => Promise<ApiResponse<AppSettings>>
  }
  course: {
    importCourse: (input: ImportCourseInput) => Promise<ApiResponse<Course>>
    listCourses: () => Promise<ApiResponse<Course[]>>
    getCourse: (courseId: string) => Promise<ApiResponse<Course | null>>
    getCourseDetails: (courseId: string) => Promise<ApiResponse<CourseDetails | null>>
    rescanCourse: (input: RescanCourseInput) => Promise<ApiResponse<Course>>
    deleteCourse: (courseId: string) => Promise<ApiResponse<boolean>>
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
  }
}

export function buildMediaUrl(courseId: string, relativePath: string): string {
  const cleanPath = relativePath.replace(/\\/g, '/')
  return `plh-media://course/${courseId}/${encodeURIComponent(cleanPath)}`
}
