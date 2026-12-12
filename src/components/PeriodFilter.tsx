import { Input, Select } from '@cloudflare/kumo'
import { GlobeIcon, XIcon } from '@phosphor-icons/react'
import { useSearchParams } from 'react-router-dom'
import { getLocale, useI18n, type MessageKey } from '../i18n'
import { dayIn, dayToInput, inputToDay, offsetLabel, shiftDay, startOfDayIn, useTimezone, weekdayMon0, type Day } from '../lib/timezone'

export const RANGES = ['today', 'yesterday', 'week', 'month', 'last30', 'custom'] as const
export type Range = (typeof RANGES)[number]
/** Shown when the URL has no period; single-day periods chart per hour. */
export const DEFAULT_RANGE: Range = 'today'

/**
 * [from, to) for a preset, with day boundaries at midnight in `tz` (the
 * admin-configured zone), not the browser's; `to` is the start of the next day.
 */
export function rangeBounds(range: Range, tz: string, customFrom?: string, customTo?: string): [Date, Date] {
  const today = dayIn(tz)
  const at = (day: Day) => startOfDayIn(day, tz)
  const tomorrow = shiftDay(today, 1)
  switch (range) {
    case 'today':
      return [at(today), at(tomorrow)]
    case 'yesterday':
      return [at(shiftDay(today, -1)), at(today)]
    case 'week':
      return [at(shiftDay(today, -weekdayMon0(today))), at(tomorrow)]
    case 'month':
      return [at({ ...today, d: 1 }), at(tomorrow)]
    case 'custom': {
      const from = customFrom ? inputToDay(customFrom) : shiftDay(today, -6)
      const to = customTo ? shiftDay(inputToDay(customTo), 1) : tomorrow
      return at(to) > at(from) ? [at(from), at(to)] : [at(from), at(shiftDay(from, 1))]
    }
    default:
      return [at(shiftDay(today, -29)), at(tomorrow)]
  }
}

const RANGE_LABEL: Record<Range, MessageKey> = {
  today: 'usage.today',
  yesterday: 'usage.yesterday',
  week: 'usage.week',
  month: 'usage.month',
  last30: 'usage.last30',
  custom: 'usage.custom',
}

export type PeriodState = ReturnType<typeof usePeriod>

/** An instant from the URL, or null when missing or not a date. */
function instant(v: string | null) {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** `since`–`until` as a short label in `tz`, e.g. "9 Dec 14:00 – 15:00". */
export function formatSpan(since: Date, until: Date, tz: string, locale = getLocale()) {
  const day = new Intl.DateTimeFormat(locale, { timeZone: tz, day: 'numeric', month: 'short' })
  const time = new Intl.DateTimeFormat(locale, { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  // `until` is exclusive: a bucket ending at midnight reads "… – 24:00" as the same day.
  const sameDay = day.format(since) === day.format(new Date(until.getTime() - 1))
  const end = time.format(until).replace(/^00:00$/, sameDay ? '24:00' : '00:00')
  return sameDay
    ? `${day.format(since)} ${time.format(since)} – ${end}`
    : `${day.format(since)} ${time.format(since)} – ${day.format(until)} ${time.format(until)}`
}

/**
 * Period from the URL (`range`, plus `from`/`to` for custom), so a view can be
 * shared or bookmarked. `since`/`until` (ISO instants) pin an exact window
 * instead, e.g. one bar of the Monitor Models history; they win over `range`.
 */
export function usePeriod() {
  const tz = useTimezone()
  const [params, setParams] = useSearchParams()
  const range = (RANGES as readonly string[]).includes(params.get('range') ?? '') ? (params.get('range') as Range) : DEFAULT_RANGE
  const customFrom = params.get('from') ?? undefined
  const customTo = params.get('to') ?? undefined
  /** Sets or (with null) removes search params, keeping the rest. */
  const set = (patch: Record<string, string | null>) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        for (const [k, v] of Object.entries(patch)) {
          if (v == null) next.delete(k)
          else next.set(k, v)
        }
        return next
      },
      { replace: true },
    )
  const since = instant(params.get('since'))
  const until = instant(params.get('until'))
  const exact = since && until && until > since ? { since, until } : null
  const [from, to] = exact ? [exact.since, exact.until] : rangeBounds(range, tz, customFrom, customTo)
  return { range, customFrom, customTo, exact, from, to, tz, set }
}

/** Period dropdown, with date inputs when "Custom" is picked. */
export function PeriodFilter({ f }: { f: PeriodState }) {
  const { t } = useI18n()
  if (f.exact)
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-kumo-hairline bg-kumo-tint px-2.5 py-1 text-xs text-kumo-strong tabular-nums">
        {formatSpan(f.exact.since, f.exact.until, f.tz)}
        <button
          type="button"
          onClick={() => f.set({ since: null, until: null })}
          aria-label={t('logs.removeFilter')}
          className="text-kumo-subtle hover:text-kumo-strong"
        >
          <XIcon size={12} />
        </button>
      </span>
    )
  return (
    <>
      <Select
        aria-label={t('usage.period')}
        className="min-w-40"
        value={f.range}
        onValueChange={(v) => f.set({ range: v === DEFAULT_RANGE ? null : (v as string) })}
        items={Object.fromEntries(RANGES.map((r) => [r, t(RANGE_LABEL[r])]))}
      />
      {f.range === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Input
            aria-label={t('usage.from')}
            type="date"
            className="w-40"
            value={f.customFrom ?? dayToInput(dayIn(f.tz, f.from))}
            max={dayToInput(dayIn(f.tz))}
            onChange={(e) => f.set({ from: e.target.value || null })}
          />
          <span className="text-kumo-subtle">–</span>
          <Input
            aria-label={t('usage.to')}
            type="date"
            className="w-40"
            value={f.customTo ?? dayToInput(shiftDay(dayIn(f.tz, f.to), -1))}
            min={f.customFrom}
            max={dayToInput(dayIn(f.tz))}
            onChange={(e) => f.set({ to: e.target.value || null })}
          />
        </div>
      )}
    </>
  )
}

/** Which zone the dates and chart use, set by the admin in Settings → General. */
export function TimezoneNote({ tz }: { tz: string }) {
  const { t } = useI18n()
  return (
    <span className="inline-flex items-center gap-1 text-xs text-kumo-subtle" title={t('usage.tzHint')}>
      <GlobeIcon size={12} className="self-center" />
      {tz} ({offsetLabel(tz)})
    </span>
  )
}
