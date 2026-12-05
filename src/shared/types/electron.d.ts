import { WindowApi } from '../contracts'

declare global {
  interface Window {
    api: WindowApi
  }
}
