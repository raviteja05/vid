import { readdir, stat } from 'fs/promises'
import { join, relative, basename, dirname } from 'path'
import { randomUUID } from 'crypto'
import { canonicalizePath } from './pathUtils'
import { getFileCategory, isPlayableVideo, isVideoFile } from './fileCategorizer'
import { computeFingerprint, extractMp4Duration } from './fingerprint'
import { logger } from '../services/logger'
import type { FileCategory } from '../../shared/types'

const IGNORED_NAMES = new Set([
  '.git',
  'node_modules',
  '$recycle.bin',
  'system volume information',
  '.ds_store',
  'thumbs.db',
  '.svn',
  '.hg',
  '.idea',
  '.vscode',
])

export interface ScannedSection {
  id: string
  name: string
  relativePath: string
  parentRelativePath: string | null
  sortOrder: number
}

export interface ScannedFile {
  id: string
  relativePath: string
  fileName: string
  fileType: FileCategory
  fileSize: number
  modifiedAt: string
  fingerprint: string
  sectionRelativePath: string | null
  // Lesson specific properties if video
  isLesson: boolean
  lessonTitle?: string
  lessonDuration?: number
  isPlayable?: boolean
  sortOrder?: number
}

export interface ScanResult {
  courseTitle: string
  rootPath: string
  sections: ScannedSection[]
  files: ScannedFile[]
  totalDurationSeconds: number
  totalLessons: number
}

/**
 * Natural comparison function that sorts "2" before "10".
 */
export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

/**
 * Cleans a filename to produce a friendly lesson or section title.
 */
export function formatTitle(name: string): string {
  // Remove extension
  const withoutExt = name.replace(/\.[^/.]+$/, '')
  // Replace underscores and hyphens with spaces, then collapse multiple spaces
  return withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Recursively scans a course folder, producing a hierarchy of sections,
 * categorized files, and playable lessons.
 */
export async function scanCourseDirectory(
  rootPath: string,
  onProgress?: (indexedCount: number, currentFile: string) => void
): Promise<ScanResult> {
  const canonicalRoot = canonicalizePath(rootPath)
  const courseTitle = basename(canonicalRoot) || 'Untitled Course'

  const sectionsMap = new Map<string, ScannedSection>()
  const files: ScannedFile[] = []

  let indexedCount = 0

  // Recursive directory explorer
  async function exploreDir(currentDir: string, currentRelative: string): Promise<void> {
    let entries
    try {
      entries = await readdir(currentDir, { withFileTypes: true })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      logger.warn({ currentDir, error: msg }, 'Skipping unreadable directory')
      return
    }

    // Sort entries naturally so sections and lessons maintain order
    const sortedEntries = entries.sort((a, b) => naturalCompare(a.name, b.name))

    const subdirs: typeof entries = []
    const dirFiles: typeof entries = []

    for (const entry of sortedEntries) {
      if (IGNORED_NAMES.has(entry.name.toLowerCase())) {
        continue
      }
      if (entry.isDirectory()) {
        // Do not follow symlinks
        if (!entry.isSymbolicLink()) {
          subdirs.push(entry)
        }
      } else if (entry.isFile()) {
        dirFiles.push(entry)
      }
    }

    // Register section if this is a subfolder of course root
    if (currentRelative !== '') {
      const parentRel = dirname(currentRelative) === '.' ? null : dirname(currentRelative).replace(/\\/g, '/')
      const normRelative = currentRelative.replace(/\\/g, '/')

      if (!sectionsMap.has(normRelative)) {
        sectionsMap.set(normRelative, {
          id: randomUUID(),
          name: formatTitle(basename(currentRelative)),
          relativePath: normRelative,
          parentRelativePath: parentRel,
          sortOrder: sectionsMap.size + 1,
        })
      }
    }

    // Process files in this folder
    for (let i = 0; i < dirFiles.length; i++) {
      const entry = dirFiles[i]
      const fullPath = join(currentDir, entry.name)
      const fileRelPath = relative(canonicalRoot, fullPath).replace(/\\/g, '/')

      try {
        const fileStat = await stat(fullPath)
        const category = getFileCategory(entry.name)
        const fingerprint = await computeFingerprint(fullPath)

        const isVideo = isVideoFile(entry.name)
        let duration = 0
        let playable = false

        if (isVideo) {
          playable = isPlayableVideo(entry.name)
          if (playable) {
            duration = await extractMp4Duration(fullPath)
          }
        }

        const scannedFile: ScannedFile = {
          id: randomUUID(),
          relativePath: fileRelPath,
          fileName: entry.name,
          fileType: category,
          fileSize: fileStat.size,
          modifiedAt: fileStat.mtime.toISOString(),
          fingerprint,
          sectionRelativePath: currentRelative === '' ? null : currentRelative.replace(/\\/g, '/'),
          isLesson: isVideo,
          lessonTitle: isVideo ? formatTitle(entry.name) : undefined,
          lessonDuration: duration,
          isPlayable: playable,
          sortOrder: i + 1,
        }

        files.push(scannedFile)
        indexedCount++

        if (onProgress) {
          onProgress(indexedCount, fileRelPath)
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        logger.warn({ fullPath, error: msg }, 'Skipping unreadable file during indexing')
      }
    }

    // Recurse into subdirectories
    for (const subdir of subdirs) {
      const nextDir = join(currentDir, subdir.name)
      const nextRel = relative(canonicalRoot, nextDir)
      await exploreDir(nextDir, nextRel)
    }
  }

  await exploreDir(canonicalRoot, '')

  // Calculate totals
  let totalDuration = 0
  let totalLessons = 0

  for (const f of files) {
    if (f.isLesson) {
      totalLessons++
      totalDuration += f.lessonDuration || 0
    }
  }

  return {
    courseTitle,
    rootPath: canonicalRoot,
    sections: Array.from(sectionsMap.values()),
    files,
    totalDurationSeconds: Math.round(totalDuration),
    totalLessons,
  }
}
