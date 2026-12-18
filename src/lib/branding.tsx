import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { applyDefaultLang } from '../i18n'
import { api } from './api'

export interface Branding {
  site_name: string
  /** Browser tab title; the server already falls back to site_name. */
  site_title: string
  site_description: string
  /** Sign-in page subtitle; empty uses the built-in, translated text. */
  login_subtitle: string
  site_url: string
  /** Versioned URL of the uploaded icon; null uses the built-in logo. */
  icon_url: string | null
  /** IANA time zone for usage dates and charts, set by admins. */
  timezone: string
  /** Language for visitors who haven't picked one: id, en, or auto (browser). */
  default_language: 'auto' | 'id' | 'en'
  /** Linked from sign-in and sign-up; empty hides the link. */
  privacy_url: string
  terms_url: string
}

const DEFAULT_FAVICON = '/favicon.png'

/** Until /branding loads, use what nginx already rendered into <head>, so a custom brand never flashes the default. */
function initialBranding(): Branding {
  const meta = (sel: string) => document.querySelector<HTMLMetaElement>(sel)?.content || ''
  const icon = document.querySelector<HTMLLinkElement>("link[rel~='icon']")?.getAttribute('href') ?? null
  const siteName = meta("meta[property='og:site_name']") || 'SumoRouter'
  return {
    site_name: siteName,
    site_title: meta("meta[property='og:title']") || document.title || siteName,
    site_description: meta("meta[name='description']"),
    login_subtitle: '',
    site_url: window.location.origin,
    icon_url: icon && icon !== DEFAULT_FAVICON ? icon : null,
    timezone: 'Asia/Jakarta',
    default_language: (meta("meta[name='sumorouter:default-language']") || 'auto') as Branding['default_language'],
    privacy_url: '',
    terms_url: '',
  }
}
const FALLBACK: Branding = initialBranding()

/** Site name, URL and icon set by admins in Settings → General. */
export function useBranding(): Branding {
  const { data } = useQuery({ queryKey: ['branding'], queryFn: () => api<Branding>('/branding'), staleTime: 5 * 60_000 })
  return data ?? FALLBACK
}

/** Keeps the document title and favicon in sync with the branding settings. */
export function BrandingHead() {
  const { site_name, site_title, site_description, icon_url, default_language } = useBranding()
  useEffect(() => applyDefaultLang(default_language), [default_language])
  useEffect(() => {
    document.title = site_title || site_name
    let desc = document.querySelector<HTMLMetaElement>("meta[name='description']")
    if (site_description) {
      if (!desc) {
        desc = document.createElement('meta')
        desc.name = 'description'
        document.head.appendChild(desc)
      }
      desc.content = site_description
    } else {
      desc?.remove()
    }
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.removeAttribute('type')
    link.href = icon_url ?? DEFAULT_FAVICON
  }, [site_name, site_title, site_description, icon_url])
  return null
}
