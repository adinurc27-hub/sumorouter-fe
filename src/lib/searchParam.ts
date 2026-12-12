import { useSearchParams } from 'react-router-dom'

/** Sets or (with null) removes search params, keeping the rest. */
export function useParam<T extends string>(key: string, allowed: readonly T[] | null, fallback?: T) {
  const [params, setParams] = useSearchParams()
  const raw = params.get(key)
  const value = (raw != null && (!allowed || allowed.includes(raw as T)) ? (raw as T) : fallback) as T | undefined
  const set = (v: T | undefined | null, patch: Record<string, string | null> = {}) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        for (const [k, val] of Object.entries({ [key]: v == null || v === fallback ? null : v, ...patch })) {
          if (val == null) next.delete(k)
          else next.set(k, val)
        }
        return next
      },
      { replace: true },
    )
  return [value, set] as const
}
