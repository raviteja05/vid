import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { setupSecurityPolicies } from '../security'

export function createMainWindow(): BrowserWindow {
  const isDev = !app.isPackaged

  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: 'Personal Learning Hub',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })

  setupSecurityPolicies(mainWindow)

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  // Open external links outside renderer
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on ELECTRON_RENDERER_URL in dev
  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}
