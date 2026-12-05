import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { scanCourseDirectory, naturalCompare, formatTitle } from '../../src/main/filesystem/scanner'
import { writeFileSync, mkdirSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

describe('Directory Scanner', () => {
  const fixtureDir = join(tmpdir(), 'plh-scanner-fixture-' + Date.now())

  beforeEach(() => {
    mkdirSync(fixtureDir, { recursive: true })

    // Create nested structure:
    // CourseRoot/
    //   root-notes.txt
    //   01 - Introduction/
    //     01 - Welcome.mp4
    //     slides.pdf
    //   02 - Deep Dive/
    //     01 - Concepts.mp4
    //     02 - Advanced.mp4
    //     exercises/
    //       task.py
    mkdirSync(join(fixtureDir, '01 - Introduction'), { recursive: true })
    mkdirSync(join(fixtureDir, '02 - Deep Dive', 'exercises'), { recursive: true })

    writeFileSync(join(fixtureDir, 'root-notes.txt'), 'course readme')
    writeFileSync(join(fixtureDir, '01 - Introduction', '01 - Welcome.mp4'), 'fake mp4 bytes')
    writeFileSync(join(fixtureDir, '01 - Introduction', 'slides.pdf'), 'pdf bytes')
    writeFileSync(join(fixtureDir, '02 - Deep Dive', '01 - Concepts.mp4'), 'concepts mp4 bytes')
    writeFileSync(join(fixtureDir, '02 - Deep Dive', '02 - Advanced.mp4'), 'advanced mp4 bytes')
    writeFileSync(join(fixtureDir, '02 - Deep Dive', 'exercises', 'task.py'), 'print(1)')
  })

  afterEach(() => {
    rmSync(fixtureDir, { recursive: true, force: true })
  })

  it('correctly compares strings naturally (e.g. 2 before 10)', () => {
    const list = ['file10.mp4', 'file2.mp4', 'file1.mp4']
    list.sort(naturalCompare)
    expect(list).toEqual(['file1.mp4', 'file2.mp4', 'file10.mp4'])
  })

  it('formats titles cleanly', () => {
    expect(formatTitle('01 - Welcome_To_Course.mp4')).toBe('01 Welcome To Course')
    expect(formatTitle('deep_dive-section')).toBe('deep dive section')
  })

  it('scans nested course directories, building sections and categorizing files', async () => {
    const result = await scanCourseDirectory(fixtureDir)

    expect(result.files.length).toBe(6)
    expect(result.sections.length).toBe(3) // 01 - Introduction, 02 - Deep Dive, 02 - Deep Dive/exercises
    expect(result.totalLessons).toBe(3) // Welcome.mp4, Concepts.mp4, Advanced.mp4

    // Check nested section hierarchy
    const exerciseSection = result.sections.find((s) => s.name === 'exercises')
    expect(exerciseSection).toBeDefined()
    expect(exerciseSection?.parentRelativePath).toBe('02 - Deep Dive')

    // Check video classification
    const welcomeVideo = result.files.find((f) => f.fileName === '01 - Welcome.mp4')
    expect(welcomeVideo).toBeDefined()
    expect(welcomeVideo?.fileType).toBe('VIDEO')
    expect(welcomeVideo?.isLesson).toBe(true)
    expect(welcomeVideo?.isPlayable).toBe(true)

    // Check document classification
    const pdfDoc = result.files.find((f) => f.fileName === 'slides.pdf')
    expect(pdfDoc?.fileType).toBe('DOCUMENT')
    expect(pdfDoc?.isLesson).toBe(false)
  })
})
