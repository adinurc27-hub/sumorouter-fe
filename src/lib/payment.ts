import type { BillingConfig, BillingMethod, LocalCurrency, PayCurrency } from './api'
import { formatMinor, formatNumber } from './format'

/** A method is unique per pay currency (card may be on offer in rupiah and in dollars). */
export const methodKey = (m: Pick<BillingMethod, 'method' | 'pay_currency'>) => `${m.method}:${m.pay_currency}`

/** The methods a customer can choose from, in the admin's order. */
export const billingMethods = (cfg: BillingConfig | undefined): BillingMethod[] => cfg?.methods ?? []

/** Time zones of the countries with a preferred method, for when the server doesn't know the country. */
const ZONE_COUNTRY: Record<string, string> = {
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Kuching': 'MY',
  'Asia/Jakarta': 'ID',
  'Asia/Pontianak': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Jayapura': 'ID',
}

/** Where the visitor is: Cloudflare's IP country, else guessed from the browser's time zone. */
export function visitorCountry(cfg: BillingConfig | undefined): string | null {
  if (cfg?.country) return cfg.country
  try {
    return ZONE_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? null
  } catch {
    return null
  }
}

/**
 * The method preselected for the visitor, when it is on offer: DuitNow / Touch
 * 'n Go in Malaysia, QRIS in Indonesia, a dollar card anywhere else. Otherwise
 * the admin's first method.
 */
export function defaultMethod(cfg: BillingConfig | undefined, methods = billingMethods(cfg)): BillingMethod | undefined {
  const country = visitorCountry(cfg)
  const [method, currency]: [BillingMethod['method'], PayCurrency] =
    country === 'MY' ? ['duitnow', 'myr'] : country === 'ID' ? ['qris', 'idr'] : ['card', 'usd']
  return methods.find((m) => m.method === method && m.pay_currency === currency) ?? methods[0]
}

export const LOCAL_CURRENCIES: LocalCurrency[] = ['sgd', 'myr', 'php', 'inr']
export const PAY_CURRENCIES: PayCurrency[] = ['idr', 'usd', ...LOCAL_CURRENCIES]

export const isLocalCurrency = (c: PayCurrency): c is LocalCurrency => (LOCAL_CURRENCIES as PayCurrency[]).includes(c)

/** Rupiah is paid in whole units; every other currency in hundredths. */
export const minorPerUnit = (c: PayCurrency) => (c === 'idr' ? 1 : 100)

/**
 * Credits 1 unit of `c` buys, in the site's credit currency: local currencies
 * at their own rate (already in the credit currency), rupiah and dollars at the
 * site's dollar rate when they are not the credit currency.
 */
export function creditPerUnit(cfg: BillingConfig, c: PayCurrency): number {
  const idrCredit = cfg.currency === 'idr'
  if (c === 'idr') return idrCredit ? 1 : 1 / cfg.idr_per_usd
  if (c === 'usd') return idrCredit ? cfg.idr_per_usd : 1
  return cfg.local?.[c]?.rate ?? 0
}

/** Top-up limits of a pay currency, in whole units. */
export function topupLimits(cfg: BillingConfig, c: PayCurrency): { min: number; max: number } {
  if (c === 'idr') return { min: cfg.min_topup_idr, max: cfg.max_topup_idr }
  if (c === 'usd') return { min: cfg.min_topup_usd, max: cfg.max_topup_usd }
  const l = cfg.local?.[c]
  return { min: l?.min ?? 1, max: l?.max ?? 1 }
}

/** The request field for a top-up amount in minor units of its pay currency. */
export function amountField(c: PayCurrency, minor: number) {
  if (c === 'idr') return { amount_idr: minor }
  if (c === 'usd') return { amount_usd_cents: minor }
  return { amount_minor: minor }
}

/** The method's name, with its currency when it is charged in a local currency or also on offer in another one. */
export function methodLabel(m: BillingMethod, all: BillingMethod[]) {
  const twice = all.some((o) => o.method === m.method && o.pay_currency !== m.pay_currency)
  // HitPay charges each method in its own currency (UPI International in USD, say): always name it.
  return twice || isLocalCurrency(m.pay_currency) || m.provider === 'hitpay' ? `${m.name} (${m.pay_currency.toUpperCase()})` : m.name
}

/**
 * The processing fee on `amount` (minor units: rupiah, or hundredths): the
 * fixed part plus the percentage, rounded up to a whole unit, as the backend
 * computes it.
 */
export function processingFee(m: Pick<BillingMethod, 'fee_fixed' | 'fee_percent'> | undefined, amount: number): number {
  if (!m || !(amount > 0)) return 0
  const bp = Math.max(0, Math.round((m.fee_percent ?? 0) * 100))
  return Math.max(0, m.fee_fixed ?? 0) + Math.ceil((amount * bp) / 10_000)
}

/** The fee as admins set it, e.g. `3% + Rp 300`; empty when there is none. */
export function feeLabel(m: Pick<BillingMethod, 'fee_fixed' | 'fee_percent' | 'pay_currency'>): string {
  const parts: string[] = []
  if (m.fee_percent > 0) parts.push(`${formatNumber(m.fee_percent)}%`)
  if (m.fee_fixed > 0) parts.push(formatMinor(m.pay_currency, m.fee_fixed))
  return parts.join(' + ')
}
