import { useState } from 'react'
import { providerLogo } from '../lib/providerLogo'

/** Provider mark from the landing catalog, with an initial as the fallback. */
export function ProviderLogo({ provider, size = 24 }: { provider?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false)
  const logo = providerLogo(provider)
  const name = (provider || '').trim()

  if (!logo || failed) {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-md bg-kumo-tint text-[10px] font-bold uppercase text-kumo-subtle"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {name.charAt(0) || '?'}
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
