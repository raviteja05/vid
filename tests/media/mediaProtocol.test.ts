import { describe, it, expect } from 'vitest'
import { parseRange, isPathAuthorized } from '../../src/main/media/mediaProtocol'
import { buildMediaUrl } from '../../src/shared/contracts'
import { join } from 'path'

describe('Media Protocol Utilities', () => {
  describe('parseRange', () => {
    it('parses valid byte range header', () => {
      const range = parseRange('bytes=0-1048575', 5000000)
      expect(range).toEqual({ start: 0, end: 1048575 })
    })

    it('bounds end offset to total file size', () => {
      const range = parseRange('bytes=1000-9999999', 5000)
      expect(range).toEqual({ start: 1000, end: 4999 })
    })

    it('handles open-ended range headers', () => {
      const range = parseRange('bytes=1000-', 5000)
      expect(range).toEqual({ start: 1000, end: 4999 })
    })

    it('returns null for missing or invalid range headers', () => {
      expect(parseRange(null, 5000)).toBeNull()
      expect(parseRange('invalid-range', 5000)).toBeNull()
      expect(parseRange('bytes=5000-100', 5000)).toBeNull() // start > end
    })
  })

  describe('isPathAuthorized (Path Traversal Guard)', () => {
    const courseRoot = 'C:\\Courses\\PythonCourse'

    it('authorizes valid nested paths within course root', () => {
      const res = isPathAuthorized(courseRoot, '01-intro/lesson1.mp4')
      expect(res.authorized).toBe(true)
      expect(res.resolvedPath).toBeDefined()
    })

    it('blocks path traversal attempts attempting to escape course root', () => {
      const res = isPathAuthorized(courseRoot, '../../Windows/System32/calc.exe')
      expect(res.authorized).toBe(false)
    })

    it('blocks absolute paths pointing outside course root', () => {
      const res = isPathAuthorized(courseRoot, 'D:\\SecretFiles\\data.txt')
      expect(res.authorized).toBe(false)
    })

    it('authorizes direct file access when course root is a single PDF file', () => {
      // Use existing file in temp
      const { tmpdir } = require('os')
      const { writeFileSync, unlinkSync } = require('fs')
      const bookFile = join(tmpdir(), `auth-test-${Date.now()}.pdf`)
      writeFileSync(bookFile, '%PDF-1.4 test', 'utf8')

      try {
        const res1 = isPathAuthorized(bookFile, '')
        expect(res1.authorized).toBe(true)

        const res2 = isPathAuthorized(bookFile, require('path').basename(bookFile))
        expect(res2.authorized).toBe(true)

        const res3 = isPathAuthorized(bookFile, '../other-file.txt')
        expect(res3.authorized).toBe(false)
      } finally {
        unlinkSync(bookFile)
      }
    })
  })

  describe('buildMediaUrl', () => {
    it('constructs encoded custom protocol URL', () => {
      const url = buildMediaUrl('course-uuid-1', '01 - Intro/welcome video.mp4')
      expect(url.startsWith('plh-media://course/course-uuid-1/')).toBe(true)
      expect(url).toContain('01%20-%20Intro%2Fwelcome%20video.mp4')
    })
  })
})
