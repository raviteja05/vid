import { describe, it, expect } from 'vitest'
import { canonicalizePath, validateDirectoryPath, checkPathOverlap } from '../../src/main/filesystem/pathUtils'
import { join } from 'path'

describe('Path Utilities', () => {
  describe('canonicalizePath', () => {
    it('normalizes slashes and resolves relative paths', () => {
      const canonical = canonicalizePath('./src/main')
      expect(canonical).not.toContain('/./')
      expect(canonical).not.toContain('\\.\\')
    })

    it('uppercases Windows drive letter', () => {
      if (process.platform === 'win32') {
        const canonical = canonicalizePath('c:\\courses\\test')
        expect(canonical.startsWith('C:\\')).toBe(true)
      }
    })
  })

  describe('validateDirectoryPath', () => {
    it('returns valid for existing current directory', () => {
      const result = validateDirectoryPath(process.cwd())
      expect(result.valid).toBe(true)
    })

    it('returns error for nonexistent directory', () => {
      const result = validateDirectoryPath(join(process.cwd(), 'nonexistent-directory-xyz-123'))
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('returns error when path is a file, not a directory', () => {
      const result = validateDirectoryPath(join(process.cwd(), 'package.json'))
      expect(result.valid).toBe(false)
      expect(result.error).toContain('not a directory')
    })
  })

  describe('checkPathOverlap', () => {
    const existing = ['C:\\Courses\\Python', 'C:\\Courses\\JavaScript\\Node']

    it('detects exact duplicate path', () => {
      const res = checkPathOverlap('C:\\Courses\\Python', existing)
      expect(res.isOverlap).toBe(true)
      expect(res.type).toBe('EXACT')
    })

    it('detects subdirectory overlap (inside existing course)', () => {
      const res = checkPathOverlap('C:\\Courses\\Python\\01-Basics', existing)
      expect(res.isOverlap).toBe(true)
      expect(res.type).toBe('SUBDIRECTORY')
      expect(res.overlappingPath).toBe('C:\\Courses\\Python')
    })

    it('detects ancestor overlap (folder contains existing course)', () => {
      const res = checkPathOverlap('C:\\Courses', existing)
      expect(res.isOverlap).toBe(true)
      expect(res.type).toBe('ANCESTOR')
    })

    it('allows non-overlapping sibling directory', () => {
      const res = checkPathOverlap('C:\\Courses\\Rust', existing)
      expect(res.isOverlap).toBe(false)
    })
  })
})
