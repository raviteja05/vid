export type ThemePreference = 'light' | 'dark' | 'system'

export function applyTheme(theme: ThemePreference): void {
  const prefersDark =
    theme === 'system' &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDark = theme === 'dark' || prefersDark
  const root = document.documentElement

  root.classList.toggle('dark', isDark)
  root.classList.toggle('light', !isDark)
  root.style.colorScheme = isDark ? 'dark' : 'light'
}
