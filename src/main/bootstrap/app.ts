import { app, protocol, BrowserWindow } from 'electron'
import { createMainWindow } from '../windows/mainWindow'
import { registerIpcHandlers } from '../ipc/registerIpc'
import { initDatabase, runMigrations } from '../database'
import { CourseRepository } from '../../infrastructure/repositories/courseRepository'
import { setupMediaProtocol } from '../media/mediaProtocol'
import { logger } from '../services/logger'

// Register custom protocol privileges early before ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'plh-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: false,
    },
  },
])

export async function bootstrapApp(): Promise<void> {
  const gotTheLock = app.requestSingleInstanceLock()

  if (!gotTheLock) {
    logger.warn('Another instance is already running. Quitting.')
    app.quit()
    return
  }

  app.on('second-instance', () => {
    const windows = BrowserWindow.getAllWindows()
    if (windows.length > 0) {
      const mainWindow = windows[0]
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  await app.whenReady()

  logger.info('Personal Learning Hub initializing...')

  // Initialize SQLite database and run migrations
  const { rawDb, db } = initDatabase()
  runMigrations(rawDb)

  // Register custom media streaming protocol with path traversal validation
  const courseRepo = new CourseRepository(db)
  setupMediaProtocol(courseRepo)

  // Register IPC handlers with database repositories
  registerIpcHandlers(db)

  // Test mode early exit check
  if (process.env.PLH_TEST_LAUNCH === '1' || process.argv.includes('--test-launch')) {
    logger.info('Electron main process launched successfully in test mode. Exiting.')
    app.quit()
    return
  }

  // Create main UI window
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      logger.info('All windows closed. Quitting.')
      app.quit()
    }
  })
}
