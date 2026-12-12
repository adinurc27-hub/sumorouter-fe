import { useBranding } from './branding'

/** Fallback when branding hasn't loaded: Indonesia's western zone (WIB, UTC+7). */
export const DEFAULT_TIMEZONE = 'Asia/Jakarta'

/** The admin-configured time zone for usage dates and charts. */
export function useTimezone(): string {
  return useBranding().timezone || DEFAULT_TIMEZONE
}

/** Every IANA zone the browser knows, for the admin picker. */
export function allTimezones(): string[] {
  const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? []
  return list.includes('UTC') ? list : ['UTC', ...list]
}

/** Offset of `tz` at `at` in minutes east of UTC (e.g. 420 for Asia/Jakarta). */
export function offsetMinutes(tz: string, at = new Date()): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value
  const m = name?.match(/GMT([+-])(\d{2}):(\d{2})/)
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0
}

/** e.g. `UTC+07:00`. */
export function offsetLabel(tz: string, at = new Date()): string {
  const mins = offsetMinutes(tz, at)
  const abs = Math.abs(mins)
  return `UTC${mins < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
}

/** A calendar day, independent of any time zone. */
export interface Day {
  y: number
  m: number
  d: number
}

/** The calendar day it is in `tz` at `at`. */
export function dayIn(tz: string, at = new Date()): Day {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  return { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day) }
}

export const shiftDay = ({ y, m, d }: Day, n: number): Day => {
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

/** 0 = Monday … 6 = Sunday. */
export const weekdayMon0 = ({ y, m, d }: Day) => (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7

/** The instant midnight starts `day` in `tz` (handles DST by re-checking the offset). */
export function startOfDayIn(day: Day, tz: string): Date {
  const utcMidnight = Date.UTC(day.y, day.m - 1, day.d)
  let t = utcMidnight - offsetMinutes(tz, new Date(utcMidnight)) * 60_000
  t = utcMidnight - offsetMinutes(tz, new Date(t)) * 60_000
  return new Date(t)
}

export const dayToInput = ({ y, m, d }: Day) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

export function inputToDay(s: string): Day {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
