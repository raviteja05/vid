import { open, stat } from 'fs/promises'
import { createHash } from 'crypto'
import { logger } from '../services/logger'

const CHUNK_SIZE = 16 * 1024 // 16 KB

/**
 * Computes a lightweight fingerprint without loading the full file into memory.
 * Combines file size, modification timestamp, and a hash of the first 16KB.
 */
export async function computeFingerprint(filePath: string): Promise<string> {
  let fileHandle
  try {
    const fileStat = await stat(filePath)
    fileHandle = await open(filePath, 'r')

    const buffer = Buffer.alloc(Math.min(CHUNK_SIZE, fileStat.size))
    if (fileStat.size > 0) {
      await fileHandle.read(buffer, 0, buffer.length, 0)
    }

    const hash = createHash('sha256')
    hash.update(`${fileStat.size}:${Math.floor(fileStat.mtimeMs)}:`)
    hash.update(buffer)

    return hash.digest('hex')
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.warn({ filePath, error: msg }, 'Failed to compute file fingerprint, using fallback')
    return `fallback-${Date.now()}`
  } finally {
    if (fileHandle) {
      await fileHandle.close().catch(() => {})
    }
  }
}

/**
 * Parses basic MP4/M4V/MOV duration from moov/mvhd header box.
 * Reads sequentially with small buffers to prevent loading video streams into RAM.
 */
export async function extractMp4Duration(filePath: string): Promise<number> {
  let fileHandle
  try {
    const fileStat = await stat(filePath)
    fileHandle = await open(filePath, 'r')

    // Read the first 1 MB which normally contains ftyp and moov boxes in web-optimized / fast-start MP4s
    const scanSize = Math.min(fileStat.size, 1024 * 1024)
    const buffer = Buffer.alloc(scanSize)
    const { bytesRead } = await fileHandle.read(buffer, 0, scanSize, 0)

    let offset = 0
    while (offset + 8 <= bytesRead) {
      const boxSize = buffer.readUInt32BE(offset)
      const boxType = buffer.toString('ascii', offset + 4, offset + 8)

      if (boxSize < 8) break // Invalid box or 64-bit size, abort fast scan

      if (boxType === 'moov') {
        // Search inside moov box for mvhd
        let moovOffset = offset + 8
        const moovEnd = Math.min(offset + boxSize, bytesRead)

        while (moovOffset + 8 <= moovEnd) {
          const subSize = buffer.readUInt32BE(moovOffset)
          const subType = buffer.toString('ascii', moovOffset + 4, moovOffset + 8)

          if (subSize < 8) break

          if (subType === 'mvhd') {
            const version = buffer.readUInt8(moovOffset + 8)
            if (version === 0 && moovOffset + 28 <= moovEnd) {
              const timescale = buffer.readUInt32BE(moovOffset + 20)
              const duration = buffer.readUInt32BE(moovOffset + 24)
              if (timescale > 0) {
                return Math.round((duration / timescale) * 10) / 10
              }
            } else if (version === 1 && moovOffset + 40 <= moovEnd) {
              const timescale = buffer.readUInt32BE(moovOffset + 28)
              // read 64-bit duration (high 32 bits + low 32 bits)
              const durationHigh = buffer.readUInt32BE(moovOffset + 32)
              const durationLow = buffer.readUInt32BE(moovOffset + 36)
              const duration = durationHigh * 4294967296 + durationLow
              if (timescale > 0) {
                return Math.round((duration / timescale) * 10) / 10
              }
            }
          }

          moovOffset += subSize
        }
      }

      offset += boxSize
    }

    return 0
  } catch {
    return 0
  } finally {
    if (fileHandle) {
      await fileHandle.close().catch(() => {})
    }
  }
}
