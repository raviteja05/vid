import { bootstrapApp } from './bootstrap/app'

bootstrapApp().catch((err) => {
  console.error('Fatal error during application startup:', err)
  process.exit(1)
})
