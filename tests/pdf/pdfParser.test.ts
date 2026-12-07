import { describe, it, expect } from 'vitest'
import { join } from 'path'
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import {
  decodePdfString,
  formatPdfTitle,
  generateFallbackChapters,
  parsePdfDocument,
  SECONDS_PER_PAGE,
} from '../../src/main/pdf/pdfParser'

describe('PDF Parser Unit Tests', () => {
  it('correctly decodes PDF literal and hex strings', () => {
    // Literal string with escapes
    expect(decodePdfString('(Clean Code: A Handbook)')).toBe('Clean Code: A Handbook')
    expect(decodePdfString('(Chapter \\(One\\))')).toBe('Chapter (One)')
    expect(decodePdfString('(Line 1\\nLine 2)')).toBe('Line 1\nLine 2')

    // Hex string (ASCII)
    // 43 = 'C', 6c = 'l', 65 = 'e', 61 = 'a', 6e = 'n'
    expect(decodePdfString('<436c65616e>')).toBe('Clean')

    // UTF-16BE hex string (starts with FEFF)
    // FEFF 0041 0042 = 'AB'
    expect(decodePdfString('<FEFF00410042>')).toBe('AB')
  })

  it('formats clean book titles from file names', () => {
    expect(formatPdfTitle('design-patterns-elements.pdf')).toBe('design patterns elements')
    expect(formatPdfTitle('Clean_Code_2024.PDF')).toBe('Clean Code 2024')
    expect(formatPdfTitle('untitled.pdf')).toBe('untitled')
  })

  it('generates logical fallback chapters for unindexed PDFs', () => {
    // 15 pages -> 1 chapter
    const small = generateFallbackChapters(15)
    expect(small).toHaveLength(1)
    expect(small[0].startPage).toBe(1)
    expect(small[0].endPage).toBe(15)
    expect(small[0].pageCount).toBe(15)
    expect(small[0].durationSeconds).toBe(15 * SECONDS_PER_PAGE)

    // 55 pages -> 3 chapters (1-20, 21-40, 41-55)
    const larger = generateFallbackChapters(55)
    expect(larger).toHaveLength(3)
    expect(larger[0].startPage).toBe(1)
    expect(larger[0].endPage).toBe(20)
    expect(larger[1].startPage).toBe(21)
    expect(larger[1].endPage).toBe(40)
    expect(larger[2].startPage).toBe(41)
    expect(larger[2].endPage).toBe(55)
    expect(larger[2].pageCount).toBe(15)
    expect(larger[2].durationSeconds).toBe(15 * SECONDS_PER_PAGE)
  })

  it('parses a synthetic PDF with outline bookmarks into chapters', async () => {
    const testDir = join(tmpdir(), `plh-pdf-test-${Date.now()}`)
    mkdirSync(testDir, { recursive: true })
    const pdfPath = join(testDir, 'sample-book.pdf')

    // Construct a valid minimal PDF with 3 pages and 2 outline chapters
    const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R /Outlines 6 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [ 3 0 R 4 0 R 5 0 R ] /Count 3 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
4 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
5 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
6 0 obj
<< /Type /Outlines /First 7 0 R /Last 8 0 R >>
endobj
7 0 obj
<< /Title (Chapter 1: Introduction) /Parent 6 0 R /Next 8 0 R /Dest [ 3 0 R /XYZ null null null ] >>
endobj
8 0 obj
<< /Title (Chapter 2: Core Concepts) /Parent 6 0 R /Dest [ 4 0 R /XYZ null null null ] >>
endobj
trailer
<< /Root 1 0 R /Info 9 0 R >>
9 0 obj
<< /Title (The Pragmatic Learner) >>
endobj
%%EOF`

    writeFileSync(pdfPath, pdfContent, 'latin1')

    try {
      const result = await parsePdfDocument(pdfPath)
      expect(result.title).toBe('The Pragmatic Learner')
      expect(result.pageCount).toBe(3)
      expect(result.hasParsedChapters).toBe(true)
      expect(result.chapters).toHaveLength(2)

      // Chapter 1: Page 1 (points to obj 3, which is page 1)
      expect(result.chapters[0].title).toBe('Chapter 1: Introduction')
      expect(result.chapters[0].startPage).toBe(1)
      expect(result.chapters[0].endPage).toBe(1)
      expect(result.chapters[0].pageCount).toBe(1)
      expect(result.chapters[0].durationSeconds).toBe(120)

      // Chapter 2: Pages 2 - 3 (points to obj 4, which is page 2, ending at page 3)
      expect(result.chapters[1].title).toBe('Chapter 2: Core Concepts')
      expect(result.chapters[1].startPage).toBe(2)
      expect(result.chapters[1].endPage).toBe(3)
      expect(result.chapters[1].pageCount).toBe(2)
      expect(result.chapters[1].durationSeconds).toBe(240)
    } finally {
      if (existsSync(pdfPath)) unlinkSync(pdfPath)
    }
  })

  it('gracefully falls back when PDF has no outline', async () => {
    const testDir = join(tmpdir(), `plh-pdf-test-fallback-${Date.now()}`)
    mkdirSync(testDir, { recursive: true })
    const pdfPath = join(testDir, 'raw-notes.pdf')

    // PDF with 2 pages and NO outlines
    const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [ 3 0 R 4 0 R ] /Count 2 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
4 0 obj
<< /Type /Page /Parent 2 0 R >>
endobj
trailer
<< /Root 1 0 R >>
%%EOF`

    writeFileSync(pdfPath, pdfContent, 'latin1')

    try {
      const result = await parsePdfDocument(pdfPath)
      expect(result.title).toBe('raw notes')
      expect(result.pageCount).toBe(2)
      expect(result.hasParsedChapters).toBe(false)
      expect(result.chapters).toHaveLength(1)
      expect(result.chapters[0].startPage).toBe(1)
      expect(result.chapters[0].endPage).toBe(2)
      expect(result.chapters[0].pageCount).toBe(2)
      expect(result.chapters[0].durationSeconds).toBe(240)
    } finally {
      if (existsSync(pdfPath)) unlinkSync(pdfPath)
    }
  })

  it('rejects invalid or non-existent PDF files', async () => {
    await expect(parsePdfDocument('non-existent-book.pdf')).rejects.toThrow('Unable to read PDF file')

    const testDir = join(tmpdir(), `plh-pdf-test-invalid-${Date.now()}`)
    mkdirSync(testDir, { recursive: true })
    const textFilePath = join(testDir, 'not-a-pdf.pdf')
    writeFileSync(textFilePath, 'This is just plain text content', 'utf8')

    try {
      await expect(parsePdfDocument(textFilePath)).rejects.toThrow('Selected file is not a valid PDF document.')
    } finally {
      if (existsSync(textFilePath)) unlinkSync(textFilePath)
    }
  })
})
