import { app, dialog, ipcMain, shell } from 'electron'
import { IPC_CHANNELS, type ApiResponse } from '../../shared/contracts'
import {
  AppSettingsSchema,
  ImportCourseSchema,
  OpenExternalFileSchema,
  RelocateCourseSchema,
  RescanCourseSchema,
  SaveLessonProgressSchema,
} from '../../shared/schemas'
import type { AppSettings, Course, LessonProgress, SystemInfo } from '../../shared/types'
import { logger } from '../services/logger'

// Initial in-memory settings until SQLite persistence in Phase 2
let currentSettings: AppSettings = {
  theme: 'dark',
  defaultPlaybackSpeed: 1.0,
  completionThresholdPercentage: 90,
  dailyGoalMinutes: 60,
  autoRescanIntervalMinutes: 60,
  customMediaProtocolsEnabled: true,
}

export function registerIpcHandlers(): void {
  // APP: GET_INFO
  ipcMain.handle(IPC_CHANNELS.APP.GET_INFO, async (): Promise<ApiResponse<SystemInfo>> => {
    return {
      success: true,
      data: {
        version: app.getVersion(),
        electronVersion: process.versions.electron || '',
        nodeVersion: process.versions.node,
        platform: process.platform,
        userDataPath: app.getPath('userData'),
      },
    }
  })

  // APP: SELECT_DIRECTORY
  ipcMain.handle(IPC_CHANNELS.APP.SELECT_DIRECTORY, async (): Promise<ApiResponse<string | null>> => {
    try {
      const result = await dialog.showOpenDialog({
        title: 'Select Course Root Folder',
        properties: ['openDirectory'],
      })

      if (result.canceled || result.filePaths.length === 0) {
        return { success: true, data: null }
      }

      return { success: true, data: result.filePaths[0] }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error({ error: message }, 'Failed to open directory dialog')
      return {
        success: false,
        error: { code: 'DIALOG_ERROR', message },
      }
    }
  })

  // APP: OPEN_EXTERNAL
  ipcMain.handle(IPC_CHANNELS.APP.OPEN_EXTERNAL, async (_event, input: unknown): Promise<ApiResponse<void>> => {
    const parseResult = OpenExternalFileSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid path provided',
          details: parseResult.error.format(),
        },
      }
    }

    try {
      await shell.openPath(parseResult.data.filePath)
      return { success: true }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      return {
        success: false,
        error: { code: 'OPEN_FAILED', message },
      }
    }
  })

  // APP: GET_SETTINGS
  ipcMain.handle(IPC_CHANNELS.APP.GET_SETTINGS, async (): Promise<ApiResponse<AppSettings>> => {
    return {
      success: true,
      data: currentSettings,
    }
  })

  // APP: UPDATE_SETTINGS
  ipcMain.handle(IPC_CHANNELS.APP.UPDATE_SETTINGS, async (_event, input: unknown): Promise<ApiResponse<AppSettings>> => {
    const parseResult = AppSettingsSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid settings schema',
          details: parseResult.error.format(),
        },
      }
    }

    currentSettings = { ...currentSettings, ...parseResult.data }
    logger.info('Updated application settings')
    return {
      success: true,
      data: currentSettings,
    }
  })

  // COURSE: IMPORT (Phase 1 mock/contract verification, full indexing in Phase 3)
  ipcMain.handle(IPC_CHANNELS.COURSE.IMPORT, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = ImportCourseSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid course import path',
          details: parseResult.error.format(),
        },
      }
    }

    logger.info({ folderPath: parseResult.data.folderPath }, 'Course import requested')
    // Phase 1 response indicates shell is ready for Phase 2/3 persistence and indexing engine
    return {
      success: false,
      error: {
        code: 'NOT_IMPLEMENTED_YET',
        message: 'Course indexing engine will be activated in Phase 3.',
      },
    }
  })

  // COURSE: LIST
  ipcMain.handle(IPC_CHANNELS.COURSE.LIST, async (): Promise<ApiResponse<Course[]>> => {
    return {
      success: true,
      data: [],
    }
  })

  // COURSE: GET_BY_ID
  ipcMain.handle(IPC_CHANNELS.COURSE.GET_BY_ID, async (): Promise<ApiResponse<Course | null>> => {
    return {
      success: true,
      data: null,
    }
  })

  // COURSE: RESCAN
  ipcMain.handle(IPC_CHANNELS.COURSE.RESCAN, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = RescanCourseSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid rescan request' },
      }
    }
    return {
      success: false,
      error: { code: 'NOT_IMPLEMENTED_YET', message: 'Rescan engine scheduled for Phase 3.' },
    }
  })

  // COURSE: DELETE
  ipcMain.handle(IPC_CHANNELS.COURSE.DELETE, async (): Promise<ApiResponse<boolean>> => {
    return {
      success: false,
      error: { code: 'NOT_IMPLEMENTED_YET', message: 'Database deletion scheduled for Phase 2/3.' },
    }
  })

  // COURSE: RELOCATE
  ipcMain.handle(IPC_CHANNELS.COURSE.RELOCATE, async (_event, input: unknown): Promise<ApiResponse<Course>> => {
    const parseResult = RelocateCourseSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid relocate request' },
      }
    }
    return {
      success: false,
      error: { code: 'NOT_IMPLEMENTED_YET', message: 'Relocation engine scheduled for Phase 13.' },
    }
  })

  // LESSON: GET_PROGRESS
  ipcMain.handle(IPC_CHANNELS.LESSON.GET_PROGRESS, async (): Promise<ApiResponse<LessonProgress | null>> => {
    return {
      success: true,
      data: null,
    }
  })

  // LESSON: SAVE_PROGRESS
  ipcMain.handle(IPC_CHANNELS.LESSON.SAVE_PROGRESS, async (_event, input: unknown): Promise<ApiResponse<LessonProgress>> => {
    const parseResult = SaveLessonProgressSchema.safeParse(input)
    if (!parseResult.success) {
      return {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid progress data' },
      }
    }
    return {
      success: false,
      error: { code: 'NOT_IMPLEMENTED_YET', message: 'Progress persistence active in Phase 2/5.' },
    }
  })
}
