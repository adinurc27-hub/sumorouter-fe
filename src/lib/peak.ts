/**
 * Off-peak schedules, mirroring `backend/src/peak.rs`. A schedule is a list of
 * windows, each ISO weekdays (1 = Monday … 7 = Sunday) and UTC hour ranges, in
 * LiteLLM's `off_peak_pricing.windows` shape. An end of 00:00 is midnight at
 * the end of the day; an end before the start runs past midnight.
 */
import type { OffpeakSchedule, OffpeakWindow } from './api'

/** DeepSeek's schedule, the default for models without their own (keep in step with peak.rs). */
export const DEFAULT_SCHEDULE: OffpeakSchedule = {
  windows: [
    { weekdays: [1, 2, 3, 4, 5], hours_utc: ['00:00-01:00', '04:00-06:00', '10:00-00:00'] },
    { weekdays: [6, 7], hours_utc: ['00:00-00:00'] },
  ],
}

const RANGE = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/

/** `"10:00-00:00"` → [600, 1440]; null when malformed. */
export function parseRange(r: string): [number, number] | null {
  const m = RANGE.exec(r.trim())
  if (!m) return null
  const end = Number(m[3]) * 60 + Number(m[4])
  return [Number(m[1]) * 60 + Number(m[2]), end === 0 ? 1440 : end]
}

export function scheduleContains(s: OffpeakSchedule, at = new Date()): boolean {
  const day = ((at.getUTCDay() + 6) % 7) + 1
  const prev = day === 1 ? 7 : day - 1
  const min = at.getUTCHours() * 60 + at.getUTCMinutes()
  return s.windows.some((w) =>
    w.hours_utc.some((r) => {
      const p = parseRange(r)
      if (!p) return false
      const [start, end] = p
      return start < end
        ? w.weekdays.includes(day) && min >= start && min < end
        : (w.weekdays.includes(day) && min >= start) || (w.weekdays.includes(prev) && min < end)
    }),
  )
}

/** Short weekday name for ISO day 1–7 in the current locale. */
export function weekdayName(day: number, locale?: string) {
  // 2026-01-05 is a Monday.
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + day)))
}

/** "Mon–Fri" for consecutive days, "Mon, Wed" otherwise. */
function dayList(days: number[], locale?: string) {
  const sorted = [...new Set(days)].sort((a, b) => a - b)
  const consecutive = sorted.length > 2 && sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1)
  return consecutive ? `${weekdayName(sorted[0], locale)}–${weekdayName(sorted[sorted.length - 1], locale)}` : sorted.map((d) => weekdayName(d, locale)).join(', ')
}

const rangeLabel = (r: string) => r.replace('-', '–').replace(/–00:00$/, '–24:00')

/** One line per window: ["Mon–Fri: 00:00–01:00, 10:00–24:00", "Sat, Sun: all day"] (UTC). */
export function scheduleLines(s: OffpeakSchedule, allDay: string, locale?: string) {
  return s.windows.map((w) => `${dayList(w.weekdays, locale)}: ${w.hours_utc.some((r) => r === '00:00-00:00') ? allDay : w.hours_utc.map(rangeLabel).join(', ')}`)
}

/** "Mon–Fri: 00:00–01:00, 10:00–24:00 · Sat, Sun: all day" (UTC). */
export function describeSchedule(s: OffpeakSchedule, allDay: string, locale?: string) {
  return scheduleLines(s, allDay, locale).join(' · ')
}

/**
 * Reads a pasted schedule: LiteLLM's whole `"off_peak_pricing": {...}` block
 * (with or without the key), `{ "windows": [...] }`, or a bare window list.
 * Throws with a readable message when it isn't one.
 */
export function parseScheduleJson(text: string): OffpeakSchedule {
  let src = text.trim()
  // A pasted `"off_peak_pricing": { ... }` fragment isn't valid JSON on its own.
  if (src.startsWith('"')) src = `{${src.replace(/,\s*$/, '')}}`
  const v = JSON.parse(src)
  const inner = v?.off_peak_pricing ?? v
  const windows: unknown = Array.isArray(inner) ? inner : inner?.windows
  if (!Array.isArray(windows) || windows.length === 0) throw new Error('no "windows" found')
  return {
    windows: windows.map((w): OffpeakWindow => {
      const weekdays = (w?.weekdays ?? []).map(Number)
      const hours: string[] = typeof w?.hours_utc === 'string' ? [w.hours_utc] : (w?.hours_utc ?? [])
      if (!weekdays.length || weekdays.some((d: number) => !(d >= 1 && d <= 7))) throw new Error('weekdays must be 1 (Mon) to 7 (Sun)')
      const bad = hours.find((r) => !parseRange(r))
      if (!hours.length || bad) throw new Error(`hours must look like 10:00-00:00${bad ? ` (got "${bad}")` : ''}`)
      return { weekdays, hours_utc: hours.map((r) => r.trim()) }
    }),
  }
}

/** Whether a model has any off-peak price. */
export function hasOffpeak(m: { offpeak_prompt_price_nano?: number | null; offpeak_completion_price_nano?: number | null; offpeak_cache_read_price_nano?: number | null }) {
  return m.offpeak_prompt_price_nano != null || m.offpeak_completion_price_nano != null || m.offpeak_cache_read_price_nano != null
}

export const sameSchedule = (a: OffpeakSchedule, b: OffpeakSchedule) => JSON.stringify(a) === JSON.stringify(b)
