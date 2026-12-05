import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { computeFingerprint } from '../../src/main/filesystem/fingerprint'
import { writeFileSync, mkdirSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'

describe('Fingerprint Generator', () => {
  const testDir = join(tmpdir(), 'plh-fingerprint-test-' + Date.now())
  const filePath = join(testDir, 'sample.txt')

  beforeEach(() => {
    mkdirSync(testDir, { recursive: true })
    writeFileSync(filePath, 'Hello world content for fingerprinting')
  })

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true })
  })

  it('produces consistent SHA-256 fingerprint for unchanged file', async () => {
    const f1 = await computeFingerprint(filePath)
    const f2 = await computeFingerprint(filePath)

    expect(f1).toBe(f2)
    expect(f1).toHaveLength(64) // SHA-256 hex length
  })

  it('produces different fingerprint when file content changes', async () => {
    const f1 = await computeFingerprint(filePath)

    // Wait slightly or modify content
    writeFileSync(filePath, 'Modified content with different bytes')
    const f2 = await computeFingerprint(filePath)

    expect(f1).not.toBe(f2)
  })
})
