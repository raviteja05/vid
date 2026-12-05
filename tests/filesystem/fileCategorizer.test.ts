import { describe, it, expect } from 'vitest'
import {
  getFileCategory,
  isPlayableVideo,
  isVideoFile,
} from '../../src/main/filesystem/fileCategorizer'

describe('File Categorizer', () => {
  it('correctly categorizes video formats', () => {
    expect(getFileCategory('intro.mp4')).toBe('VIDEO')
    expect(getFileCategory('video.webm')).toBe('VIDEO')
    expect(getFileCategory('lecture.mkv')).toBe('VIDEO')
    expect(getFileCategory('clip.avi')).toBe('VIDEO')
    expect(isVideoFile('intro.mp4')).toBe(true)
    expect(isVideoFile('notes.txt')).toBe(false)
  })

  it('determines native Chromium playability', () => {
    expect(isPlayableVideo('intro.mp4')).toBe(true)
    expect(isPlayableVideo('demo.webm')).toBe(true)
    expect(isPlayableVideo('archive.mkv')).toBe(false) // Requires OS fallback
  })

  it('correctly categorizes documents', () => {
    expect(getFileCategory('slides.pdf')).toBe('DOCUMENT')
    expect(getFileCategory('cheatsheet.md')).toBe('DOCUMENT')
    expect(getFileCategory('notes.txt')).toBe('DOCUMENT')
    expect(getFileCategory('handout.docx')).toBe('DOCUMENT')
  })

  it('correctly categorizes code files', () => {
    expect(getFileCategory('App.java')).toBe('CODE')
    expect(getFileCategory('script.py')).toBe('CODE')
    expect(getFileCategory('index.ts')).toBe('CODE')
    expect(getFileCategory('query.sql')).toBe('CODE')
    expect(getFileCategory('schema.json')).toBe('CODE')
  })

  it('categorizes archives and unknown extensions as OTHER', () => {
    expect(getFileCategory('resources.zip')).toBe('OTHER')
    expect(getFileCategory('bundle.rar')).toBe('OTHER')
    expect(getFileCategory('binary.dat')).toBe('OTHER')
  })
})
