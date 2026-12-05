import { session, shell, type BrowserWindow } from 'electron'
import { logger } from '../services/logger'

export function setupSecurityPolicies(mainWindow: BrowserWindow): void {
  // Navigation protection: do not allow navigating to external untrusted URLs inside the window
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl)
    // Only allow localhost dev server or file/custom app protocol
    if (
      process.env.NODE_ENV === 'development' &&
      parsedUrl.protocol === 'http:' &&
      (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1')
    ) {
      return
    }

    if (parsedUrl.protocol === 'file:') {
      return
    }

    event.preventDefault()
    logger.warn({ navigationUrl }, 'Blocked untrusted in-app navigation')
    shell.openExternal(navigationUrl)
  })

  // Prevent opening new windows, open safe external URLs with OS handler
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url)
      if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
        shell.openExternal(url)
      }
    } catch (e) {
      logger.error({ url, error: e }, 'Failed to parse window-open URL')
    }
    return { action: 'deny' }
  })

  // Set CSP headers
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const isDev = process.env.NODE_ENV === 'development'
    const scriptSrc = isDev ? "'self' 'unsafe-inline' 'unsafe-eval'" : "'self'"
    const styleSrc = "'self' 'unsafe-inline'"
    const imgSrc = "'self' data: blob:"
    const mediaSrc = "'self' blob: media-stream: plh-media:"
    const connectSrc = isDev ? "'self' ws://localhost:* http://localhost:*" : "'self'"

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          `default-src 'self'; script-src ${scriptSrc}; style-src ${styleSrc}; img-src ${imgSrc}; media-src ${mediaSrc}; connect-src ${connectSrc}; font-src 'self' data:;`,
        ],
      },
    })
  })

  // Disallow insecure permission requests
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })
}
