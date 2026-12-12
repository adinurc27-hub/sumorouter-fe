import { KumoLocaleProvider } from '@cloudflare/kumo'
import { useCallback, useSyncExternalStore, type ReactNode } from 'react'
import { en } from './en'
import { id, type Messages } from './id'

export type Lang = 'id' | 'en'
export type MessageKey = keyof Messages

const DICTS: Record<Lang, Messages> = { id, en }
export const LANGS: { value: Lang; label: string }[] = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'English' },
]
const KEY = 'sumorouter.lang'
const listeners = new Set<() => void>()

const isLang = (v: unknown): v is Lang => v === 'id' || v === 'en'
const browserLang = (): Lang => (navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en')
/** The admin's default, rendered into <head> by the server so the first paint already uses it. */
const headDefault = document.querySelector<HTMLMetaElement>("meta[name='sumorouter:default-language']")?.content

const stored = localStorage.getItem(KEY)
let lang: Lang = isLang(stored) ? stored : isLang(headDefault) ? headDefault : browserLang()
document.documentElement.lang = lang

/** BCP 47 locale used for number, currency and date formatting. */
export const getLocale = () => (lang === 'id' ? 'id-ID' : 'en-US')

export function setLang(next: Lang) {
  lang = next
  localStorage.setItem(KEY, next)
  document.documentElement.lang = next
  listeners.forEach((l) => l())
}

/**
 * Applies the site's default language (`auto` follows the browser) for
 * visitors who never picked one themselves. Not saved, so a later change of
 * the default still reaches them.
 */
export function applyDefaultLang(def: string | undefined) {
  if (!def || isLang(localStorage.getItem(KEY))) return
  const next = isLang(def) ? def : browserLang()
  if (next === lang) return
  lang = next
  document.documentElement.lang = next
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function interpolate(text: string, vars?: Record<string, string | number>) {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`))
}

/** Returns the current language and a typed translate function. */
export function useI18n() {
  const current = useSyncExternalStore(subscribe, () => lang)
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => interpolate(DICTS[current][key], vars),
    [current],
  )
  return { lang: current, setLang, t }
}

/** Feeds the active language to Kumo's own built-in strings. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  return (
    <KumoLocaleProvider
      translations={{
        label: { optional: t('common.optional') },
        layerDialog: { close: t('common.close'), cancel: t('common.cancel') },
      }}
    >
      {children}
    </KumoLocaleProvider>
  )
}
