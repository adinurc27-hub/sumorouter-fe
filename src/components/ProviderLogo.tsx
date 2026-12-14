import { useState } from 'react'
import { providerLogo } from '../lib/providerLogo'

const PALETTE = ['#f97316', '#0ea5e9', '#8b5cf6', '#10b981', '#ef4444', '#f59e0b', '#6366f1', '#14b8a6']

/** Two initials for the monogram: "Base Labs" → BL, "sumopod" → SU. */
function initials(name: string) {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase()
  const compact = name.replace(/[^A-Za-z0-9]/g, '')
  return compact.slice(0, 2).toUpperCase() || '?'
}

/** Stable colour per provider so the badge never flickers between renders. */
function colorFor(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

/** Provider mark from the landing catalog, with a coloured monogram as the fallback. */
export function ProviderLogo({ provider, size = 24 }: { provider?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false)
  const logo = providerLogo(provider)
  const name = (provider || '').trim()

  if (!logo || failed) {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-md font-semibold text-white"
        style={{
          width: size,
          height: size,
          backgroundColor: colorFor(name || 'unknown'),
          fontSize: Math.max(8, Math.round(size * 0.38)),
          letterSpacing: '0.02em',
        }}
        aria-hidden="true"
      >
        {initials(name || '?')}
      </span>
    )
  }

  return (
    <img
      src={logo}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  )
}
