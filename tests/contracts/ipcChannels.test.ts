import { describe, it, expect } from 'vitest'
import { IPC_CHANNELS } from '../../src/shared/contracts'

describe('IPC Channels', () => {
  it('defines unique channel names', () => {
    const channelValues: string[] = []

    const extractValues = (obj: Record<string, unknown>) => {
      for (const key of Object.keys(obj)) {
        const val = obj[key]
        if (typeof val === 'string') {
          channelValues.push(val)
        } else if (typeof val === 'object' && val !== null) {
          extractValues(val as Record<string, unknown>)
        }
      }
    }

    extractValues(IPC_CHANNELS as unknown as Record<string, unknown>)

    const uniqueSet = new Set(channelValues)
    expect(uniqueSet.size).toBe(channelValues.length)
    expect(channelValues.length).toBeGreaterThan(5)
  })

  it('follows namespaced convention channel:action', () => {
    const checkNamespaces = (obj: Record<string, unknown>) => {
      for (const val of Object.values(obj)) {
        if (typeof val === 'string') {
          expect(val).toMatch(/^[a-z]+:[a-z0-9-]+$/)
        } else if (typeof val === 'object' && val !== null) {
          checkNamespaces(val as Record<string, unknown>)
        }
      }
    }

    checkNamespaces(IPC_CHANNELS as unknown as Record<string, unknown>)
  })
})
