import { useSyncExternalStore } from 'react'

export type Mode = 'light' | 'dark'
const KEY = 'sumorouter.mode'
const listeners = new Set<() => void>()

let mode: Mode =
  (localStorage.getItem(KEY) as Mode | null) ??
  (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

// Kumo switches themes via the `data-mode` attribute on <html>.
const apply = () => document.documentElement.setAttribute('data-mode', mode)
apply()

function setMode(next: Mode) {
  mode = next
  localStorage.setItem(KEY, next)
  apply()
  listeners.forEach((l) => l())
}

/** Shared light/dark mode so the toggle and charts stay in sync. */
export function useColorMode() {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => mode,
  )
  return { mode: current, isDark: current === 'dark', toggle: () => setMode(current === 'dark' ? 'light' : 'dark') }
}
