/** Affiliate attribution: a `?ref=CODE` link is remembered for 30 days and sent with sign-up. */
const KEY = 'sumorouter.ref'
const TTL_MS = 30 * 86_400_000

/** Stores `?ref=` from the current URL, if any (the latest link wins). */
export function captureReferral() {
  const code = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase()
  if (code && /^[A-Z0-9]{4,16}$/.test(code)) {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }))
  }
}

export function referralCode(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { code: string; at: number } | null
    if (!saved || Date.now() - saved.at > TTL_MS) return null
    return saved.code
  } catch {
    return null
  }
}

/** Once an account exists, the code has done its job. */
export function clearReferral() {
  localStorage.removeItem(KEY)
}
