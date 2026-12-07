import { readFile } from 'fs/promises'
import { basename } from 'path'
import { logger } from '../services/logger'

export interface ParsedChapter {
  title: string
  startPage: number
  endPage: number
  pageCount: number
  durationSeconds: number
}

export interface ParsedPdfResult {
  title: string
  pageCount: number
  hasParsedChapters: boolean
  chapters: ParsedChapter[]
}

/**
 * Standard estimated reading speed: 2 minutes (120 seconds) per page.
 */
export const SECONDS_PER_PAGE = 120

/**
 * Decodes a PDF text string which can be:
 * - Literal string in parentheses: (Hello World)
 * - UTF-16BE hex string: <FEFF004300680061007000740065007200200031>
 * - ASCII hex string: <43686170746572>
 */
export function decodePdfString(raw: string): string {
  const trimmed = raw.trim()

  // Hexadecimal string: <...>
  if (trimmed.startsWith('<') && trimmed.endsWith('>')) {
    const hex = trimmed.slice(1, -1).replace(/\s+/g, '')
    if (hex.length >= 4 && hex.toLowerCase().startsWith('feff')) {
      // UTF-16BE
      const bytes: number[] = []
      for (let i = 4; i < hex.length; i += 4) {
        const charCode = parseInt(hex.slice(i, i + 4), 16)
        if (!isNaN(charCode)) {
          bytes.push(charCode)
        }
      }
      return String.fromCharCode(...bytes)
    }

    // Standard ASCII/Latin1 hex
    let result = ''
    for (let i = 0; i < hex.length; i += 2) {
      const code = parseInt(hex.slice(i, i + 2), 16)
      if (!isNaN(code)) {
        result += String.fromCharCode(code)
      }
    }
    return result
  }

  // Literal string: (...)
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    const inside = trimmed.slice(1, -1)
    return inside
      .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)))
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\b/g, '\b')
      .replace(/\\f/g, '\f')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
  }

  return trimmed
}

/**
 * Formats a clean title from a filename or metadata.
 */
export function formatPdfTitle(name: string): string {
  const withoutExt = name.replace(/\.pdf$/i, '')
  return withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Untitled Book'
}

/**
 * Generates fallback reading chapters if no outline is found.
 * Chunks pages into 20-page reading blocks.
 */
export function generateFallbackChapters(totalPages: number): ParsedChapter[] {
  if (totalPages <= 0) {
    return [
      {
        title: 'Full Document',
        startPage: 1,
        endPage: 1,
        pageCount: 1,
        durationSeconds: SECONDS_PER_PAGE,
      },
    ]
  }

  const CHUNK_SIZE = 20
  const chapters: ParsedChapter[] = []
  let currentPage = 1
  let chapterIndex = 1

  while (currentPage <= totalPages) {
    const end = Math.min(currentPage + CHUNK_SIZE - 1, totalPages)
    const count = end - currentPage + 1
    chapters.push({
      title:
        totalPages <= CHUNK_SIZE
          ? `Complete Book (Pages 1 - ${totalPages})`
          : `Section ${chapterIndex}: Pages ${currentPage} - ${end}`,
      startPage: currentPage,
      endPage: end,
      pageCount: count,
      durationSeconds: count * SECONDS_PER_PAGE,
    })
    currentPage = end + 1
    chapterIndex++
  }

  return chapters
}

/**
 * Parses a PDF file to extract page count, document title,
 * and table of contents outline items mapped to chapters.
 */
export async function parsePdfDocument(filePath: string): Promise<ParsedPdfResult> {
  const defaultTitle = formatPdfTitle(basename(filePath))

  let buffer: Buffer
  try {
    buffer = await readFile(filePath)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.error({ filePath, error: msg }, 'Failed to read PDF file from disk')
    throw new Error(`Unable to read PDF file: ${msg}`)
  }

  // Convert buffer to latin1 string so byte offsets and standard PDF ASCII markers are preserved
  const pdfContent = buffer.toString('latin1')

  if (!pdfContent.startsWith('%PDF-')) {
    throw new Error('Selected file is not a valid PDF document.')
  }

  // 1. Map all indirect objects by object number: <num> <gen> obj ... endobj
  const objectRegex = /(\d+)\s+(\d+)\s+obj([\s\S]*?)endobj/g
  const objects = new Map<number, string>()
  let match: RegExpExecArray | null

  while ((match = objectRegex.exec(pdfContent)) !== null) {
    const objNum = parseInt(match[1], 10)
    objects.set(objNum, match[3])
  }

  // 2. Discover page objects and total page count
  // Look for /Type /Pages or /Type /Page
  const pageObjIds: number[] = []
  let declaredPageCount = 0

  for (const [objId, body] of objects.entries()) {
    // Look for Pages root
    if (/\/Type\s*\/Pages\b/.test(body)) {
      const countMatch = /\/Count\s+(\d+)/.exec(body)
      if (countMatch) {
        const cnt = parseInt(countMatch[1], 10)
        if (cnt > declaredPageCount) {
          declaredPageCount = cnt
        }
      }
    }

    // Look for individual Page objects
    if (/\/Type\s*\/Page\b/.test(body) && !/\/Type\s*\/Pages\b/.test(body)) {
      pageObjIds.push(objId)
    }
  }

  const totalPages = Math.max(declaredPageCount, pageObjIds.length, 1)

  // Map each page object ID to a 1-based page number
  const pageIdToNumber = new Map<number, number>()
  pageObjIds.forEach((id, index) => {
    pageIdToNumber.set(id, index + 1)
  })

  // 3. Extract Document Title from Catalog /Info or metadata if available
  let extractedTitle = defaultTitle
  const infoRefMatch = /\/Info\s+(\d+)\s+\d+\s+R/.exec(pdfContent)
  if (infoRefMatch) {
    const infoObjId = parseInt(infoRefMatch[1], 10)
    const infoBody = objects.get(infoObjId)
    if (infoBody) {
      const titleMatch = /\/Title\s+(\([^)]+\)|<[0-9a-fA-F]+>)/.exec(infoBody)
      if (titleMatch) {
        const decoded = decodePdfString(titleMatch[1]).trim()
        if (decoded && decoded.length > 1 && !/^untitled/i.test(decoded)) {
          extractedTitle = decoded
        }
      }
    }
  }

  // 4. Extract Outlines / Table of Contents
  interface RawOutlineItem {
    id: number
    title: string
    pageNumber: number
  }

  const rawOutlines: RawOutlineItem[] = []

  function parseOutlineItem(objId: number): RawOutlineItem | null {
    const body = objects.get(objId)
    if (!body) return null

    const titleMatch = /\/Title\s+(\([^)]+\)|<[0-9a-fA-F]+>)/.exec(body)
    if (!titleMatch) return null

    const titleStr = decodePdfString(titleMatch[1]).trim()
    if (!titleStr) return null

    // Find destination page
    let targetPage = 1

    // Case A: Direct /Dest array: /Dest [ 4 0 R ... ]
    const destMatch = /\/Dest\s*\[\s*(\d+)\s+\d+\s+R/.exec(body)
    if (destMatch) {
      const targetObjId = parseInt(destMatch[1], 10)
      if (pageIdToNumber.has(targetObjId)) {
        targetPage = pageIdToNumber.get(targetObjId)!
      }
    } else {
      // Case B: Action with GoTo: /A << ... /D [ 4 0 R ... ] >>
      const actionMatch = /\/A\s*<<[\s\S]*?\/D\s*\[\s*(\d+)\s+\d+\s+R/.exec(body)
      if (actionMatch) {
        const targetObjId = parseInt(actionMatch[1], 10)
        if (pageIdToNumber.has(targetObjId)) {
          targetPage = pageIdToNumber.get(targetObjId)!
        }
      } else {
        // Case C: /Dest with direct page integer if non-standard: /Dest [ 3 /XYZ ... ]
        const directNumMatch = /\/Dest\s*\[\s*(\d+)\s+[\/a-zA-Z]/.exec(body)
        if (directNumMatch) {
          const num = parseInt(directNumMatch[1], 10)
          if (num >= 1 && num <= totalPages) {
            targetPage = num
          }
        }
      }
    }

    return {
      id: objId,
      title: titleStr,
      pageNumber: Math.max(1, Math.min(targetPage, totalPages)),
    }
  }

  // Find Catalog and Outlines root
  let outlinesRootId: number | null = null
  for (const [, body] of objects.entries()) {
    if (/\/Type\s*\/Catalog\b/.test(body)) {
      const outlinesMatch = /\/Outlines\s+(\d+)\s+\d+\s+R/.exec(body)
      if (outlinesMatch) {
        outlinesRootId = parseInt(outlinesMatch[1], 10)
        break
      }
    }
  }

  if (outlinesRootId && objects.has(outlinesRootId)) {
    const visited = new Set<number>()

    function walkOutlineNode(nodeId: number): void {
      if (visited.has(nodeId)) return
      visited.add(nodeId)

      const body = objects.get(nodeId)
      if (!body) return

      const item = parseOutlineItem(nodeId)
      if (item) {
        rawOutlines.push(item)
      }

      // Check first child
      const firstChildMatch = /\/First\s+(\d+)\s+\d+\s+R/.exec(body)
      if (firstChildMatch) {
        walkOutlineNode(parseInt(firstChildMatch[1], 10))
      }

      // Check next sibling
      const nextMatch = /\/Next\s+(\d+)\s+\d+\s+R/.exec(body)
      if (nextMatch) {
        walkOutlineNode(parseInt(nextMatch[1], 10))
      }
    }

    const outlinesBody = objects.get(outlinesRootId)!
    const firstMatch = /\/First\s+(\d+)\s+\d+\s+R/.exec(outlinesBody)
    if (firstMatch) {
      walkOutlineNode(parseInt(firstMatch[1], 10))
    }
  }

  // 5. Build parsed chapters from raw outline items if present
  if (rawOutlines.length > 0) {
    // Sort outline items by start page
    rawOutlines.sort((a, b) => a.pageNumber - b.pageNumber)

    // Deduplicate identical title + page items
    const uniqueItems: RawOutlineItem[] = []
    const seen = new Set<string>()
    for (const item of rawOutlines) {
      const key = `${item.pageNumber}-${item.title}`
      if (!seen.has(key)) {
        seen.add(key)
        uniqueItems.push(item)
      }
    }

    if (uniqueItems.length > 0) {
      const chapters: ParsedChapter[] = []

      for (let i = 0; i < uniqueItems.length; i++) {
        const item = uniqueItems[i]
        const nextItem = uniqueItems[i + 1]

        const startPage = item.pageNumber
        // End page is right before next chapter starts, or the last page of the PDF
        const endPage = nextItem ? Math.max(startPage, nextItem.pageNumber - 1) : totalPages
        const pageCount = Math.max(1, endPage - startPage + 1)

        chapters.push({
          title: item.title,
          startPage,
          endPage,
          pageCount,
          durationSeconds: pageCount * SECONDS_PER_PAGE,
        })
      }

      return {
        title: extractedTitle,
        pageCount: totalPages,
        hasParsedChapters: true,
        chapters,
      }
    }
  }

  // Fallback: If no outline items were found, chunk document into logical reading chapters
  return {
    title: extractedTitle,
    pageCount: totalPages,
    hasParsedChapters: false,
    chapters: generateFallbackChapters(totalPages),
  }
}
