import { protocol, net } from 'electron'
import { createReadStream, statSync, existsSync } from 'fs'
import { join, resolve, extname, sep, basename } from 'path'
import { Readable } from 'stream'
import { canonicalizePath } from '../filesystem/pathUtils'
import type { CourseRepository } from '../../infrastructure/repositories/courseRepository'
import { logger } from '../services/logger'

const MIME_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
}

/**
 * Parses an HTTP Range header (e.g. "bytes=0-1048575")
 */
export function parseRange(
  rangeHeader: string | null | undefined,
  totalSize: number
): { start: number; end: number } | null {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) {
    return null
  }

  const parts = rangeHeader.replace('bytes=', '').split('-')
  const startStr = parts[0]?.trim()
  const endStr = parts[1]?.trim()

  let start = startStr ? parseInt(startStr, 10) : 0
  let end = endStr ? parseInt(endStr, 10) : totalSize - 1

  if (isNaN(start) || start < 0) start = 0
  if (isNaN(end) || end >= totalSize) end = totalSize - 1
  if (start > end) return null

  return { start, end }
}

/**
 * Validates that a requested file path resides strictly inside the course's canonical root directory.
 * Prevents path traversal attacks (e.g. ../../Windows/System32).
 */
export function isPathAuthorized(courseRootPath: string, relativeFilePath: string): {
  authorized: boolean
  resolvedPath?: string
} {
  try {
    const canonicalRoot = canonicalizePath(courseRootPath)

    if (existsSync(canonicalRoot)) {
      const isFile = !statSync(canonicalRoot).isDirectory()
      if (isFile) {
        // If course root is a single file (like an imported PDF book)
        const cleanRel = relativeFilePath.replace(/^[\\/]+/, '')
        if (cleanRel === '' || cleanRel === basename(canonicalRoot) || cleanRel === '.') {
          return { authorized: true, resolvedPath: canonicalRoot }
        }
      }
    }

    // Resolve relative path against course root directory
    const resolvedPath = resolve(canonicalRoot, relativeFilePath)
    const canonicalTarget = canonicalizePath(resolvedPath)

    const rootWithSep = canonicalRoot.endsWith(sep) ? canonicalRoot : canonicalRoot + sep
    const isInside = canonicalTarget.toLowerCase().startsWith(rootWithSep.toLowerCase())

    if (!isInside) {
      return { authorized: false }
    }

    return { authorized: true, resolvedPath: canonicalTarget }
  } catch {
    return { authorized: false }
  }
}

export function setupMediaProtocol(courseRepo: CourseRepository): void {
  protocol.handle('plh-media', async (request) => {
    try {
      const url = new URL(request.url)
      // Format: plh-media://course/<courseId>/<relativePath...>
      // url.host = "course"
      // url.pathname = "/<courseId>/<relativePath>"
      const pathSegments = url.pathname.replace(/^\/+/, '').split('/')
      const courseId = pathSegments[0]
      const relativePath = decodeURIComponent(pathSegments.slice(1).join('/'))

      if (!courseId || !relativePath) {
        logger.warn({ url: request.url }, 'Invalid media protocol URL')
        return new Response('Bad Request', { status: 400 })
      }

      const course = courseRepo.findById(courseId)
      if (!course) {
        logger.warn({ courseId }, 'Course not found for media stream request')
        return new Response('Course Not Found', { status: 404 })
      }

      // Security Check: Path Traversal Guard
      const authCheck = isPathAuthorized(course.rootPath, relativePath)
      if (!authCheck.authorized || !authCheck.resolvedPath) {
        logger.warn(
          { rootPath: course.rootPath, relativePath },
          'Blocked unauthorized media path traversal attempt'
        )
        return new Response('Forbidden: Path Traversal Detected', { status: 403 })
      }

      const filePath = authCheck.resolvedPath

      if (!existsSync(filePath)) {
        logger.warn({ filePath }, 'Media file does not exist on disk')
        return new Response('Media File Not Found', { status: 404 })
      }

      const stats = statSync(filePath)
      const totalSize = stats.size
      const ext = extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'

      const rangeHeader = request.headers.get('range')
      const range = parseRange(rangeHeader, totalSize)

      if (range) {
        // 206 Partial Content
        const chunkSize = range.end - range.start + 1
        const stream = createReadStream(filePath, { start: range.start, end: range.end })
        const nodeStream = Readable.toWeb(stream) as unknown as ReadableStream

        return new Response(nodeStream, {
          status: 206,
          headers: {
            'Content-Range': `bytes ${range.start}-${range.end}/${totalSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(chunkSize),
            'Content-Type': contentType,
            'Cache-Control': 'no-cache',
          },
        })
      } else {
        // 200 Full Content
        const stream = createReadStream(filePath)
        const nodeStream = Readable.toWeb(stream) as unknown as ReadableStream

        return new Response(nodeStream, {
          status: 200,
          headers: {
            'Accept-Ranges': 'bytes',
            'Content-Length': String(totalSize),
            'Content-Type': contentType,
            'Cache-Control': 'no-cache',
          },
        })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      logger.error({ error: msg }, 'Error streaming media in custom protocol')
      return new Response('Internal Server Error', { status: 500 })
    }
  })

  logger.info('Registered custom media protocol: plh-media://')
}
