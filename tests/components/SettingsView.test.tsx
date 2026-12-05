// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SettingsView } from '../../src/renderer/src/features/settings/SettingsView'
import type { AppSettings, Course, SystemInfo, BackupInfo } from '../../src/shared/types'

const mockSettings: AppSettings = {
  theme: 'dark',
  defaultPlaybackSpeed: 1.25,
  completionThresholdPercentage: 85,
  dailyGoalMinutes: 45,
  autoRescanIntervalMinutes: 60,
  customMediaProtocolsEnabled: true,
}

const mockSysInfo: SystemInfo = {
  version: '1.0.0',
  electronVersion: '28.0.0',
  nodeVersion: '18.18.2',
  platform: 'win32',
  userDataPath: 'C:\\Users\\User\\AppData\\Roaming\\PersonalLearningHub',
}

const mockCourses: Course[] = [
  {
    id: 'c-1',
    title: 'TypeScript Architecture',
    rootPath: 'D:\\Tutorials\\TypeScript',
    totalDurationSeconds: 3600,
    totalLessons: 10,
    completedLessons: 2,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    lastScannedAt: '2026-01-01',
    status: 'READY',
  },
]

describe('SettingsView Component', () => {
  let updateSettingsMock: ReturnType<typeof vi.fn>
  let createBackupMock: ReturnType<typeof vi.fn>
  let relocateCourseMock: ReturnType<typeof vi.fn>
  let selectDirectoryMock: ReturnType<typeof vi.fn>
  let selectBackupPathMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    document.documentElement.classList.remove('dark', 'light')
    document.documentElement.style.colorScheme = ''

    updateSettingsMock = vi.fn().mockResolvedValue({
      success: true,
      data: { ...mockSettings, completionThresholdPercentage: 95 },
    })

    createBackupMock = vi.fn().mockResolvedValue({
      success: true,
      data: {
        backupPath: 'C:\\Backups\\backup.db',
        sizeBytes: 102400,
        createdAt: '2026-01-01T00:00:00Z',
      },
    })

    selectBackupPathMock = vi.fn().mockResolvedValue({
      success: true,
      data: 'C:\\Backups\\backup.db',
    })

    selectDirectoryMock = vi.fn().mockResolvedValue({
      success: true,
      data: 'E:\\MovedCourses\\TypeScript',
    })

    relocateCourseMock = vi.fn().mockResolvedValue({
      success: true,
      data: { ...mockCourses[0], rootPath: 'E:\\MovedCourses\\TypeScript' },
    })

    window.api = {
      app: {
        getSettings: vi.fn().mockResolvedValue({ success: true, data: mockSettings }),
        updateSettings: updateSettingsMock,
        getInfo: vi.fn().mockResolvedValue({ success: true, data: mockSysInfo }),
        selectDirectory: selectDirectoryMock,
        openExternal: vi.fn().mockResolvedValue({ success: true }),
      },
      course: {
        listCourses: vi.fn().mockResolvedValue({ success: true, data: mockCourses }),
        relocateCourse: relocateCourseMock,
      },
      backup: {
        createBackup: createBackupMock,
        restoreBackup: vi.fn().mockResolvedValue({ success: true, data: { success: true, restoredFrom: 'bak.db', restoredAt: 'now' } }),
        exportJson: vi.fn().mockResolvedValue({ success: true, data: { filePath: 'export.json', count: 1 } }),
        importJson: vi.fn().mockResolvedValue({ success: true, data: { imported: true, courseCount: 1 } }),
        selectBackupPath: selectBackupPathMock,
        selectRestoreFile: vi.fn().mockResolvedValue({ success: true, data: 'C:\\test.db' }),
      },
    } as any
  })

  it('renders general preferences and responds to theme selection', async () => {
    render(<SettingsView />)

    await waitFor(() => {
      expect(screen.getByText('Application Settings')).toBeInTheDocument()
      expect(screen.getByDisplayValue('1.25x')).toBeInTheDocument()
    })

    const themeSelect = screen.getByLabelText('Theme')
    expect(themeSelect).toHaveValue('dark')

    fireEvent.change(themeSelect, { target: { value: 'light' } })
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')

    fireEvent.change(themeSelect, { target: { value: 'dark' } })
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('saves updated settings when Save Settings button is clicked', async () => {
    render(<SettingsView />)

    await waitFor(() => {
      expect(screen.getByText('Save Settings')).toBeInTheDocument()
    })

    const thresholdSlider = screen.getByLabelText('Completion Threshold')
    fireEvent.change(thresholdSlider, { target: { value: '95' } })

    const saveButton = screen.getByText('Save Settings')
    fireEvent.click(saveButton)

    await waitFor(() => {
      expect(updateSettingsMock).toHaveBeenCalled()
    })
  })

  it('triggers backup creation and displays confirmation banner', async () => {
    render(<SettingsView />)

    await waitFor(() => {
      expect(screen.getByText('Create SQLite Backup')).toBeInTheDocument()
    })

    const backupBtn = screen.getByText('Create SQLite Backup')
    fireEvent.click(backupBtn)

    await waitFor(() => {
      expect(createBackupMock).toHaveBeenCalled()
      expect(screen.getByText(/Snapshot saved successfully/)).toBeInTheDocument()
    })
  })

  it('relocates course when user selects folder and triggers relocation', async () => {
    render(<SettingsView />)

    await waitFor(() => {
      expect(screen.getByText('Course Relocation Engine')).toBeInTheDocument()
      expect(screen.getByText('Relocate Folder')).toBeInTheDocument()
    })

    const relocateBtn = screen.getByText('Relocate Folder')
    fireEvent.click(relocateBtn)

    await waitFor(() => {
      expect(selectDirectoryMock).toHaveBeenCalled()
      expect(relocateCourseMock).toHaveBeenCalledWith({
        courseId: 'c-1',
        newRootPath: 'E:\\MovedCourses\\TypeScript',
      })
      expect(screen.getByText(/successfully relocated/)).toBeInTheDocument()
    })
  })
})
