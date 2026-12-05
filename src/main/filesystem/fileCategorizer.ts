import { extname } from 'path'
import type { FileCategory } from '../../shared/types'

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.m4v', '.mov', '.mkv', '.avi'])
const NATIVELY_PLAYABLE_EXTENSIONS = new Set(['.mp4', '.webm', '.m4v'])

const DOCUMENT_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.docx', '.pptx', '.rtf'])

const CODE_EXTENSIONS = new Set([
  '.java',
  '.py',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.json',
  '.xml',
  '.yaml',
  '.yml',
  '.sql',
  '.html',
  '.css',
  '.c',
  '.cpp',
  '.h',
  '.cs',
  '.go',
  '.rs',
  '.sh',
  '.bat',
  '.ps1',
])

export function getFileCategory(filePath: string): FileCategory {
  const ext = extname(filePath).toLowerCase()

  if (VIDEO_EXTENSIONS.has(ext)) {
    return 'VIDEO'
  }
  if (DOCUMENT_EXTENSIONS.has(ext)) {
    return 'DOCUMENT'
  }
  if (CODE_EXTENSIONS.has(ext)) {
    return 'CODE'
  }

  return 'OTHER'
}

export function isPlayableVideo(filePath: string): boolean {
  const ext = extname(filePath).toLowerCase()
  return NATIVELY_PLAYABLE_EXTENSIONS.has(ext)
}

export function isVideoFile(filePath: string): boolean {
  const ext = extname(filePath).toLowerCase()
  return VIDEO_EXTENSIONS.has(ext)
}
