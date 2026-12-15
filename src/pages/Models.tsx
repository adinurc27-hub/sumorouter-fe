import { Loader } from '@cloudflare/kumo'
import { CpuIcon, ListIcon, MagnifyingGlassIcon, SealPercentIcon, SparkleIcon, SquaresFourIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { CapabilitiesFilter } from '../components/CapabilitiesFilter'
import { ProviderLogo } from '../components/ProviderLogo'
import { TieredPrice } from '../components/TieredPrice'
import { PageHeader } from '../components/ui'
import { useI18n } from '../i18n'
import { api, billingConfigQuery, type DiscountField, type MyModelDiscount, type PublicModel } from '../lib/api'
import { countCapabilities, modelHasCapability, type CapabilityKey } from '../lib/capabilities'
import { useAuth } from '../lib/auth'
import { formatContext, formatDecimal, formatFlatPriceAs, formatNumber, formatPricePerMAs, type Currency } from '../lib/format'
import { providerKey, providerName } from '../lib/providerLogo'

type PriceFormat = (nano: number) => string
const CURRENCY_KEY = 'sumorouter.models.currency'
const VIEW_KEY = 'sumorouter.models.view'
type View = 'table' | 'grid'

function storedView(): View {
  try {
    const value = localStorage.getItem(VIEW_KEY)
    return value === 'grid' || value === 'table' ? value : 'table'
  } catch {
    return 'table'
  }
}

function storedCurrency(): Currency | null {
  try {
    const value = localStorage.getItem(CURRENCY_KEY)
    return value === 'usd' || value === 'idr' ? value : null
  } catch {
    return null
  }
}

/** `price` less `pct` percent (display only; billing rounds the same way). */
const less = (price: number, pct: number) => Math.round((price * (100 - pct)) / 100)

/**
 * The model priced for a user with an admin-given discount, the way the
 * gateway bills it: every variant of a price (normal, off-peak, long) loses
 * its own part's percent; cache prices that follow the input price are
 * written out first, so the input discount never reaches cached tokens.
 */
export function withDiscount(m: PublicModel, d: MyModelDiscount): PublicModel {
  const input = d.input_discount_pct, cache = d.cache_discount_pct, output = d.output_discount_pct
  if (m.is_free || (input <= 0 && cache <= 0 && output <= 0)) return m
  const opt = (v: number | null | undefined, pct: number) => (v == null ? v : less(v, pct))
  const write = (p: number) => Math.floor((p * 5) / 4)
  const read = m.cache_read_price_nano ?? m.prompt_price_nano
  const readOff = m.cache_read_price_nano == null ? m.offpeak_cache_read_price_nano ?? m.offpeak_prompt_price_nano : m.offpeak_cache_read_price_nano
  const readLong = m.cache_read_price_nano == null ? m.long_cache_read_price_nano ?? m.long_prompt_price_nano : m.long_cache_read_price_nano
  const own = m.cache_write_price_nano != null
  const wr = m.cache_write_price_nano ?? write(m.prompt_price_nano)
  const wrOff = own ? m.offpeak_cache_write_price_nano : m.offpeak_cache_write_price_nano ?? (m.offpeak_prompt_price_nano == null ? m.offpeak_prompt_price_nano : write(m.offpeak_prompt_price_nano))
  const wrLong = own ? m.long_cache_write_price_nano : m.long_cache_write_price_nano ?? (m.long_prompt_price_nano == null ? m.long_prompt_price_nano : write(m.long_prompt_price_nano))
  return {
    ...m,
    prompt_price_nano: less(m.prompt_price_nano, input),
    offpeak_prompt_price_nano: opt(m.offpeak_prompt_price_nano, input),
    long_prompt_price_nano: opt(m.long_prompt_price_nano, input),
    completion_price_nano: less(m.completion_price_nano, output),
    offpeak_completion_price_nano: opt(m.offpeak_completion_price_nano, output),
    long_completion_price_nano: opt(m.long_completion_price_nano, output),
    cache_read_price_nano: less(read, cache),
    offpeak_cache_read_price_nano: opt(readOff, cache),
    long_cache_read_price_nano: opt(readLong, cache),
    cache_write_price_nano: less(wr, cache),
    offpeak_cache_write_price_nano: opt(wrOff, cache),
    long_cache_write_price_nano: opt(wrLong, cache),
    user_discount: { input, cache, output },
    public_price: { input: m.prompt_price_nano, cache: read, output: m.completion_price_nano },
  }
}

/** The model catalog, priced for the signed-in user when an admin gave them discounts. */
export function useModels() {
  const { me } = useAuth()
  const models = useQuery({ queryKey: ['models'], queryFn: () => api<PublicModel[]>('/models') })
  const discounts = useQuery({
    queryKey: ['model-discounts', me?.id],
    queryFn: () => api<MyModelDiscount[]>('/models/discounts'),
    enabled: !!me,
    staleTime: 60_000,
  })
  const data = useMemo(() => {
    const list = discounts.data
    if (!models.data || !list?.length) return models.data
    const bySlug = new Map(list.map((d) => [d.slug, d]))
    return models.data.map((m) => (bySlug.has(m.slug) ? withDiscount(m, bySlug.get(m.slug)!) : m))
  }, [models.data, discounts.data])
  return { ...models, data }
}

/** Percent off for one part of the price, from the user's own discount. */
const userPct = (m: PublicModel, field: DiscountField) => m.user_discount?.[field] ?? 0

/** Pill for a price the signed-in user gets cheaper than the public one. */
function YourDiscountTag({ pct }: { pct: number }) {
  const { t } = useI18n()
  return (
    <span
      title={t('models.yourDiscount')}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-px font-sans text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
    >
      <SealPercentIcon weight="fill" size={10} />−{formatDecimal(pct)}%
    </span>
  )
}

/** Eye-catching pill for models users can call at no charge. */
export function FreeBadge() {
  const { t } = useI18n()
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-linear-to-r from-emerald-500 to-teal-500 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase shadow-sm shadow-emerald-500/30">
      <SparkleIcon weight="fill" size={12} />
      {t('models.free')}
    </span>
  )
}

/** Normal and off-peak price of one part of a model's pricing. */
function prices(m: PublicModel, field: DiscountField): { peak: number; offpeak: number | null } {
  switch (field) {
    case 'input':
      return { peak: m.prompt_price_nano, offpeak: m.offpeak_prompt_price_nano ?? null }
    case 'output':
      return { peak: m.completion_price_nano, offpeak: m.offpeak_completion_price_nano ?? null }
    case 'cache': {
      const peak = m.cache_read_price_nano ?? m.prompt_price_nano
      const offpeak = m.offpeak_cache_read_price_nano ?? (m.cache_read_price_nano == null ? m.offpeak_prompt_price_nano ?? null : null)
      return { peak, offpeak }
    }
  }
}

/** Price of one part of a model's pricing for prompts over its long-context threshold, or null. */
function longPrice(m: PublicModel, field: DiscountField): number | null {
  if (m.is_free || m.long_context_threshold == null) return null
  const input = m.long_prompt_price_nano ?? m.prompt_price_nano
  switch (field) {
    case 'input':
      return input
    case 'output':
      return m.long_completion_price_nano ?? m.completion_price_nano
    case 'cache':
      return m.long_cache_read_price_nano ?? m.cache_read_price_nano ?? input
  }
}

const writePrice = (set: number | null | undefined, input: number) => set ?? Math.floor((input * 5) / 4)

/** Cache-write prices (normal, off-peak, long), or null when the model has none worth showing. */
function cacheWrite(m: PublicModel): { peak: number; offpeak: number | null; long: number | null } | null {
  if (m.is_free) return null
  const set = m.cache_write_price_nano != null || m.offpeak_cache_write_price_nano != null || m.long_cache_write_price_nano != null
  if (!set && !/anthropic|claude/i.test(`${m.owned_by} ${m.slug}`)) return null
  const peak = writePrice(m.cache_write_price_nano, m.prompt_price_nano)
  const offpeak = m.offpeak_cache_write_price_nano != null || m.offpeak_prompt_price_nano != null
    ? writePrice(m.offpeak_cache_write_price_nano ?? m.cache_write_price_nano, m.offpeak_prompt_price_nano ?? m.prompt_price_nano)
    : null
  const long = m.long_context_threshold != null
    ? writePrice(m.long_cache_write_price_nano ?? m.cache_write_price_nano, m.long_prompt_price_nano ?? m.prompt_price_nano)
    : null
  return { peak, offpeak: offpeak === peak ? null : offpeak, long: long === peak ? null : long }
}

/** A price (peak and off-peak when they differ, with the discount label), or a green "Free". */
function Price({ m, field, align, formatPrice }: { m: PublicModel; field: DiscountField; align?: 'left' | 'right'; formatPrice: PriceFormat }) {
  const { t } = useI18n()
  if (m.is_free) return <span className="font-sans font-semibold text-emerald-600 dark:text-emerald-400">{t('models.freePrice')}</span>
  const p = prices(m, field)
  const mine = userPct(m, field)
  const discount = !mine && m.discount_label && m.discount_on?.includes(field) ? m.discount_label : undefined
  const tiered = <TieredPrice peak={p.peak} offpeak={p.offpeak} schedule={m.offpeak_schedule} discount={discount} align={align} compact formatPrice={formatPrice} />
  const price = mine > 0 && m.public_price ? (
    <span className={`inline-flex flex-col leading-snug ${align === 'right' ? 'items-end' : 'items-start'}`}>
      {tiered}
      <span className={`mt-0.5 flex flex-wrap items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
        <span className="text-[11px] whitespace-nowrap text-kumo-subtle line-through">{formatPrice(m.public_price[field])}</span>
        <YourDiscountTag pct={mine} />
      </span>
    </span>
  ) : tiered
  const long = longPrice(m, field)
  if (long == null || m.long_context_threshold == null) return price
  const tokens = formatContext(m.long_context_threshold)
  return (
    <span className={`inline-flex flex-col leading-snug ${align === 'right' ? 'items-end' : 'items-start'}`}>
      {price}
      <span
        className={`mt-0.5 flex flex-col text-kumo-subtle ${align === 'right' ? 'items-end' : 'items-start'}`}
        title={t('models.longHint', { tokens: formatContext(m.long_context_threshold) })}
      >
        <span className="font-sans text-[10px] whitespace-nowrap">{t('models.longPrice', { tokens })}</span>
        <span className="whitespace-nowrap">{formatPrice(long)}</span>
      </span>
    </span>
  )
}

function CacheWriteLine({ m, formatPrice }: { m: PublicModel; formatPrice: PriceFormat }) {
  const { t } = useI18n()
  const w = cacheWrite(m)
  if (!w) return null
  return (
    <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[10px] leading-snug" title={t('models.cacheWriteHint')}>
      <span className="text-kumo-subtle">{t('models.cacheWrite')}</span>
      <span className="font-mono text-kumo-strong">
        <TieredPrice peak={w.peak} offpeak={w.offpeak} schedule={m.offpeak_schedule} compact formatPrice={formatPrice} />
      </span>
      {w.long != null && m.long_context_threshold != null && (
        <span className="text-kumo-subtle">
          · {t('models.longPrice', { tokens: formatContext(m.long_context_threshold) })}{' '}
          <span className="font-mono">{formatPrice(w.long)}</span>
        </span>
      )}
    </div>
  )
}

/** The model's minimum charge per request, when it has one. */
function MinCharge({ m, formatFlat }: { m: PublicModel; formatFlat: PriceFormat }) {
  const { t } = useI18n()
  if (m.is_free || !m.min_charge_nano || m.min_charge_nano <= 0) return null
  return (
    <p className="mt-0.5 text-[10px] text-kumo-subtle" title={t('models.minChargeHint')}>
      {t('models.minCharge', { price: formatFlat(m.min_charge_nano) })}
    </p>
  )
}

/** Provider · mode · capabilities, the second line of the model cell on the landing page. */
function ProviderLine({ m }: { m: PublicModel }) {
  const { t } = useI18n()
  const parts = [providerName(m.owned_by) || '—']
  if (m.mode && m.mode !== 'chat') {
    parts.push(m.mode === 'embedding' ? t('cap.embedding').toLowerCase() : m.mode === 'decision' ? t('cap.decision').toLowerCase() : m.mode)
  } else {
    if (m.supports_vision) parts.push(t('models.tagVision'))
    if (m.supports_reasoning) parts.push(t('models.tagReasoning'))
  }
  return <div className="text-xs text-kumo-subtle">{parts.join(' · ')}</div>
}

function ModelName({ m }: { m: PublicModel }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="truncate font-mono text-[13px] font-medium text-kumo-strong">{m.name}</span>
      {m.is_free && <FreeBadge />}
    </div>
  )
}

/** Desktop list: one row per model, in the landing page's table style. */
function ModelTable({ models, formatPrice, formatFlat }: { models: PublicModel[]; formatPrice: PriceFormat; formatFlat: PriceFormat }) {
  const { t } = useI18n()
  return (
    <div className="overflow-hidden rounded-2xl border border-kumo-line bg-kumo-base">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[560px] table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-kumo-line bg-kumo-elevated text-[11px] uppercase tracking-wider text-kumo-subtle">
              <th scope="col" className="w-[38%] px-3 py-3 font-semibold sm:px-4">{t('col.model')}</th>
              <th scope="col" className="w-[13%] px-3 py-3 font-semibold sm:px-4">{t('models.context')}</th>
              <th scope="col" className="w-[16%] px-3 py-3 font-semibold sm:px-4">{t('models.input')}</th>
              <th scope="col" className="w-[16%] px-3 py-3 font-semibold sm:px-4">{t('models.output')}</th>
              <th scope="col" className="w-[17%] px-3 py-3 font-semibold sm:px-4">{t('models.cache')}</th>
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr key={m.slug} className="border-b border-kumo-line/70 transition last:border-0 hover:bg-kumo-tint/50">
                <td className="px-3 py-3 sm:px-4">
                  <div className="flex items-center gap-3">
                    <ProviderLogo provider={m.owned_by} />
                    <div className="min-w-0">
                      <ModelName m={m} />
                      <ProviderLine m={m} />
                      <MinCharge m={m} formatFlat={formatFlat} />
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-sm text-kumo-subtle sm:px-4">
                  {m.context_length > 0 ? formatContext(m.context_length) : '—'}
                </td>
                <td className="px-3 py-3 text-sm font-medium text-kumo-default sm:px-4">
                  <Price m={m} field="input" formatPrice={formatPrice} />
                </td>
                <td className="px-3 py-3 text-sm font-medium text-kumo-default sm:px-4">
                  <Price m={m} field="output" formatPrice={formatPrice} />
                </td>
                <td className="px-3 py-3 text-sm text-kumo-subtle sm:px-4">
                  <Price m={m} field="cache" formatPrice={formatPrice} />
                  <CacheWriteLine m={m} formatPrice={formatPrice} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-kumo-line md:hidden">
        {models.map((m) => (
          <div key={m.slug} className="p-4">
            <div className="flex items-center gap-3">
              <ProviderLogo provider={m.owned_by} size={28} />
              <div className="min-w-0">
                <ModelName m={m} />
                <ProviderLine m={m} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div>
                <div className="text-kumo-subtle">{t('models.input')}</div>
                <div className="font-medium text-kumo-default"><Price m={m} field="input" formatPrice={formatPrice} /></div>
              </div>
              <div>
                <div className="text-kumo-subtle">{t('models.output')}</div>
                <div className="font-medium text-kumo-default"><Price m={m} field="output" formatPrice={formatPrice} /></div>
              </div>
              <div>
                <div className="text-kumo-subtle">{t('models.cacheRead')}</div>
                <div className="text-kumo-default"><Price m={m} field="cache" formatPrice={formatPrice} /></div>
              </div>
              <div>
                <div className="text-kumo-subtle">{t('models.context')}</div>
                <div className="text-kumo-default">{m.context_length > 0 ? formatContext(m.context_length) : '—'}</div>
              </div>
            </div>
            <CacheWriteLine m={m} formatPrice={formatPrice} />
            <MinCharge m={m} formatFlat={formatFlat} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Card grid: the same prices as the table, arranged for quick scanning. */
function ModelGrid({ models, formatPrice, formatFlat }: { models: PublicModel[]; formatPrice: PriceFormat; formatFlat: PriceFormat }) {
  const { t } = useI18n()
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {models.map((m) => (
        <div key={m.slug} className="flex min-w-0 flex-col rounded-2xl border border-kumo-line bg-kumo-base p-4">
          <div className="flex min-w-0 items-start gap-3">
            <ProviderLogo provider={m.owned_by} size={28} />
            <div className="min-w-0 flex-1">
              <ModelName m={m} />
              <ProviderLine m={m} />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div>
              <div className="text-kumo-subtle">{t('models.input')}</div>
              <div className="font-medium text-kumo-default"><Price m={m} field="input" formatPrice={formatPrice} /></div>
            </div>
            <div>
              <div className="text-kumo-subtle">{t('models.output')}</div>
              <div className="font-medium text-kumo-default"><Price m={m} field="output" formatPrice={formatPrice} /></div>
            </div>
            <div>
              <div className="text-kumo-subtle">{t('models.cacheRead')}</div>
              <div className="text-kumo-default"><Price m={m} field="cache" formatPrice={formatPrice} /></div>
            </div>
            <div>
              <div className="text-kumo-subtle">{t('models.context')}</div>
              <div className="text-kumo-default">{m.context_length > 0 ? formatContext(m.context_length) : '—'}</div>
            </div>
          </div>
          <CacheWriteLine m={m} formatPrice={formatPrice} />
          <MinCharge m={m} formatFlat={formatFlat} />
        </div>
      ))}
    </div>
  )
}

type Mode = 'all' | 'chat' | 'embedding' | 'decision'

/** The model catalog in the landing page's layout: filter card + table + mobile rows. */
export function ModelList({ limit }: { limit?: number }) {
  const { data = [], isLoading } = useModels()
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<Mode>('all')
  const [provider, setProvider] = useState('all')
  const [capabilities, setCapabilities] = useState<Set<CapabilityKey>>(new Set())
  const { data: billing } = useQuery(billingConfigQuery)
  const base: Currency = billing?.currency === 'usd' ? 'usd' : 'idr'
  const rate = billing?.idr_per_usd ?? 0
  const [preferred, setPreferred] = useState<Currency | null>(storedCurrency)
  const [view, setView] = useState<View>(storedView)
  const chooseView = (next: View) => {
    setView(next)
    try {
      localStorage.setItem(VIEW_KEY, next)
    } catch {
      // Private mode: the view just lasts for this visit.
    }
  }
  const currency = preferred && (preferred === base || rate > 0) ? preferred : base
  const choose = (next: Currency) => {
    if (next !== base && rate <= 0) return
    setPreferred(next)
    try {
      localStorage.setItem(CURRENCY_KEY, next)
    } catch {
      // Private mode: the choice just lasts for this visit.
    }
  }
  const convert = (nano: number) => (currency === base ? nano : currency === 'usd' ? nano / rate : nano * rate)
  const formatPrice = (nano: number) => formatPricePerMAs(currency, convert(nano))
  const formatFlat = (nano: number) => formatFlatPriceAs(currency, convert(nano))

  const providerNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const m of data) {
      if (!m.owned_by) continue
      map.set(providerKey(m.owned_by), providerName(m.owned_by) ?? m.owned_by)
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])
  const modes: { value: Mode; label: string }[] = [
    { value: 'all', label: t('models.modeAll') },
    { value: 'chat', label: t('models.modeChat') },
    { value: 'embedding', label: t('models.modeEmbedding') },
    { value: 'decision', label: t('models.modeDecision') },
  ]

  const toggleCapability = (key: CapabilityKey) => {
    setCapabilities((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }
  const clearCapabilities = () => setCapabilities(new Set())

  const baseMatches = data
    .filter((m) => (mode === 'all' ? true : m.mode === mode))
    .filter((m) => (provider === 'all' ? true : providerKey(m.owned_by) === provider))
    .filter((m) => `${m.slug} ${m.name} ${m.owned_by} ${m.description ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  const capabilityCounts = countCapabilities(baseMatches)
  const matches = baseMatches
    .filter((m) => [...capabilities].every((key) => modelHasCapability(m, key)))
    .sort((a, b) => Number(!!b.is_free) - Number(!!a.is_free) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  const shown = matches.slice(0, limit)
  const narrowed = q.trim() !== '' || mode !== 'all' || provider !== 'all' || capabilities.size > 0

  return (
    <div className="space-y-4">
      {!limit && (
        <div className="rounded-2xl border border-kumo-line bg-kumo-base p-4 sm:p-5">
          <div className="flex flex-col gap-3">
            <div className="relative flex-1">
              <MagnifyingGlassIcon
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-kumo-subtle"
              />
              <input
                type="search"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder={t('models.search')}
                aria-label={t('models.search')}
                className="h-10 w-full rounded-lg border border-kumo-line bg-kumo-control pl-9 pr-3 text-sm text-kumo-default outline-none transition placeholder:text-kumo-subtle focus:border-brand/40 focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-kumo-line bg-kumo-elevated p-1">
                {modes.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMode(item.value)}
                    aria-pressed={mode === item.value}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      mode === item.value
                        ? 'bg-kumo-base text-kumo-strong shadow-sm ring-1 ring-kumo-line'
                        : 'text-kumo-subtle hover:text-kumo-strong'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
                aria-label={t('models.provider')}
                className="h-10 max-w-[13rem] rounded-lg border border-kumo-line bg-kumo-control px-3 text-sm text-kumo-default outline-none transition focus:border-brand/40 focus:ring-2 focus:ring-brand/20"
              >
                <option value="all">{t('models.allProviders')}</option>
                {providerNames.map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>

              <CapabilitiesFilter
                selected={capabilities}
                counts={capabilityCounts}
                onToggle={toggleCapability}
                onClear={clearCapabilities}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-kumo-subtle">
            <span>
              <strong className="font-semibold text-kumo-strong">{matches.length}</strong> {t('models.countShownLabel')}
            </span>
            <div className="ml-auto flex items-center gap-1.5">
            <div
              className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-kumo-line bg-kumo-elevated p-0.5"
              role="group"
              aria-label={t('models.currency')}
              title={rate > 0 ? t('models.rateHint', { rate: formatNumber(rate) }) : undefined}
            >
              <button
                type="button"
                aria-pressed={currency === 'usd'}
                disabled={base !== 'usd' && rate <= 0}
                onClick={() => choose('usd')}
                title={t('models.currencyUsd')}
                className={`inline-flex h-6 min-w-8 items-center justify-center rounded-md px-2 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  currency === 'usd'
                    ? 'bg-kumo-base text-kumo-strong shadow-sm ring-1 ring-kumo-line'
                    : 'text-kumo-subtle hover:text-kumo-strong'
                }`}
              >
                <span className="font-mono text-sm font-semibold leading-none">$</span>
              </button>
              <button
                type="button"
                aria-pressed={currency === 'idr'}
                disabled={base !== 'idr' && rate <= 0}
                onClick={() => choose('idr')}
                title={t('models.currencyIdr')}
                className={`inline-flex h-6 min-w-8 items-center justify-center rounded-md px-2 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  currency === 'idr'
                    ? 'bg-kumo-base text-kumo-strong shadow-sm ring-1 ring-kumo-line'
                    : 'text-kumo-subtle hover:text-kumo-strong'
                }`}
              >
                <span className="text-[11px] font-semibold leading-none">Rp</span>
              </button>
            </div>
            <div
              className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-kumo-line bg-kumo-elevated p-0.5"
              role="group"
              aria-label={t('models.view')}
            >
              <button
                type="button"
                aria-pressed={view === 'grid'}
                onClick={() => chooseView('grid')}
                aria-label={t('models.viewCards')}
                title={t('models.viewCards')}
                className={`inline-flex h-6 w-8 items-center justify-center rounded-md transition ${
                  view === 'grid'
                    ? 'bg-kumo-base text-kumo-strong shadow-sm ring-1 ring-kumo-line'
                    : 'text-kumo-subtle hover:text-kumo-strong'
                }`}
              >
                <SquaresFourIcon size={16} weight={view === 'grid' ? 'fill' : 'regular'} />
              </button>
              <button
                type="button"
                aria-pressed={view === 'table'}
                onClick={() => chooseView('table')}
                aria-label={t('models.viewTable')}
                title={t('models.viewTable')}
                className={`inline-flex h-6 w-8 items-center justify-center rounded-md transition ${
                  view === 'table'
                    ? 'bg-kumo-base text-kumo-strong shadow-sm ring-1 ring-kumo-line'
                    : 'text-kumo-subtle hover:text-kumo-strong'
                }`}
              >
                <ListIcon size={16} weight={view === 'table' ? 'bold' : 'regular'} />
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid place-items-center rounded-2xl border border-kumo-line bg-kumo-base py-16">
          <Loader size="lg" />
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-kumo-line bg-kumo-base py-16 text-center">
          <CpuIcon size={40} className="mx-auto text-kumo-subtle" />
          <p className="mt-3 text-sm font-medium text-kumo-strong">{t('models.emptyTitle')}</p>
          <p className="mt-1 text-sm text-kumo-subtle">{t(narrowed ? 'models.emptyFilterDesc' : 'models.emptyDesc')}</p>
        </div>
      ) : (
        view === 'grid' && !limit ? (
          <ModelGrid models={shown} formatPrice={formatPrice} formatFlat={formatFlat} />
        ) : (
          <ModelTable models={shown} formatPrice={formatPrice} formatFlat={formatFlat} />
        )
      )}
    </div>
  )
}

export default function Models() {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={t('models.title')} description={t('models.subtitle')} />
      <ModelList />
      <p className="mt-4 text-center text-xs leading-relaxed text-kumo-subtle">{t('models.priceNote')}</p>
    </>
  )
}
