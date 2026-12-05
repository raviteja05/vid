import { contextBridge } from 'electron'
import { api } from './api'

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Failed to expose api in main world:', error)
  }
} else {
  // @ts-expect-error (fallback when context isolation is disabled, not recommended)
  window.api = api
}
