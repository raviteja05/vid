import { resolve, normalize, sep } from 'path'
import { existsSync, statSync } from 'fs'

/**
 * Normalizes and canonicalizes a filesystem path.
 * On Windows, ensures drive letters are uppercase and separators are standard.
 */
export function canonicalizePath(inputPath: string): string {
  if (!inputPath || typeof inputPath !== 'string') {
    throw new Error('Invalid path provided')
  }

  const resolved = resolve(normalize(inputPath.trim()))

  // On Windows, uppercase drive letter for consistent comparison (e.g., c:\ -> C:\)
  if (process.platform === 'win32' && /^[a-zA-Z]:/.test(resolved)) {
    return resolved.charAt(0).toUpperCase() + resolved.slice(1)
  }

  return resolved
}

/**
 * Validates that a path exists and is a directory.
 */
export function validateDirectoryPath(dirPath: string): { valid: boolean; error?: string } {
  try {
    if (!existsSync(dirPath)) {
      return { valid: false, error: `Directory does not exist: ${dirPath}` }
    }
    const stat = statSync(dirPath)
    if (!stat.isDirectory()) {
      return { valid: false, error: `Path is not a directory: ${dirPath}` }
    }
    return { valid: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { valid: false, error: `Cannot access path: ${msg}` }
  }
}

/**
 * Checks whether a candidate path overlaps with any existing course root.
 * An overlap occurs if candidate is a subfolder of an existing root,
 * or if candidate is an ancestor folder containing an existing root.
 */
export function checkPathOverlap(
  candidatePath: string,
  existingPaths: string[]
): { isOverlap: boolean; overlappingPath?: string; type?: 'EXACT' | 'SUBDIRECTORY' | 'ANCESTOR' } {
  const normCandidate = canonicalizePath(candidatePath)

  for (const existing of existingPaths) {
    const normExisting = canonicalizePath(existing)

    // Exact duplicate match
    if (normCandidate.toLowerCase() === normExisting.toLowerCase()) {
      return { isOverlap: true, overlappingPath: existing, type: 'EXACT' }
    }

    // Candidate is inside existing course root (e.g. existing: D:\Courses\Java, candidate: D:\Courses\Java\Section1)
    const existingWithSep = normExisting.endsWith(sep) ? normExisting : normExisting + sep
    if (normCandidate.toLowerCase().startsWith(existingWithSep.toLowerCase())) {
      return { isOverlap: true, overlappingPath: existing, type: 'SUBDIRECTORY' }
    }

    // Candidate is ancestor containing existing course root (e.g. existing: D:\Courses\Java, candidate: D:\Courses)
    const candidateWithSep = normCandidate.endsWith(sep) ? normCandidate : normCandidate + sep
    if (normExisting.toLowerCase().startsWith(candidateWithSep.toLowerCase())) {
      return { isOverlap: true, overlappingPath: existing, type: 'ANCESTOR' }
    }
  }

  return { isOverlap: false }
}
