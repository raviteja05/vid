import type {
  AppSettings,
  Course,
  CourseDetails,
  DashboardOverview,
  LessonProgress,
  SystemInfo,
} from '../types'
import type {
  AppSettingsInput,
  ImportCourseInput,
  RelocateCourseInput,
  RescanCourseInput,
  SaveLessonProgressInput,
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
}

export function buildMediaUrl(courseId: string, relativePath: string): string {
  const cleanPath = relativePath.replace(/\\/g, '/')
  return `plh-media://course/${courseId}/${encodeURIComponent(cleanPath)}`
}
