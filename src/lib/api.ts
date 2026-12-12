import type { Currency, CurrencyEpoch } from './format'

const TOKEN_KEY = 'sumorouter.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get()
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401) tokenStore.clear()
    throw new ApiError(res.status, body?.error?.message ?? res.statusText)
  }
  return body as T
}

export const post = <T>(path: string, data: unknown) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(data) })
export const put = <T>(path: string, data: unknown) =>
  api<T>(path, { method: 'PUT', body: JSON.stringify(data) })
export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' })

// ---- types mirrored from the backend ----

export interface Me {
  id: string
  email: string
  name: string
  is_admin: boolean
  balance_nano: number
  /** Two-factor authentication is set up (required for admins). */
  mfa_enabled: boolean
  /** Can sign in with a password (Google-only accounts can't). */
  has_password: boolean
  google_linked: boolean
  created_at: string
}

/** The signed-in user's own discount on one model, in percent off the public price. */
export interface MyModelDiscount {
  slug: string
  input_discount_pct: number
  cache_discount_pct: number
  output_discount_pct: number
}

export interface PublicModel {
  slug: string
  name: string
  description: string
  owned_by: string
  context_length: number
  prompt_price_nano: number
  completion_price_nano: number
  /** null = cached prompt tokens cost the normal input price */
  cache_read_price_nano: number | null
  /** Off-peak prices (see lib/peak.ts); null = the normal price all day. */
  offpeak_prompt_price_nano?: number | null
  offpeak_completion_price_nano?: number | null
  offpeak_cache_read_price_nano?: number | null
  /** When the off-peak prices apply; only for models that have them. */
  offpeak_schedule?: OffpeakSchedule | null
  /** Prompts with more tokens than this (cache included) pay the long prices
   * for every token; null = one price at any length. */
  long_context_threshold?: number | null
  /** Long-prompt prices; null = the normal price. */
  long_prompt_price_nano?: number | null
  long_completion_price_nano?: number | null
  long_cache_read_price_nano?: number | null
  /** Cache-write prices (5-minute TTL; 1-hour writes pay 1.6x), normal, off-peak
   * and long; null = 1.25x the input price in effect. */
  cache_write_price_nano?: number | null
  offpeak_cache_write_price_nano?: number | null
  long_cache_write_price_nano?: number | null
  /** Least a paid request is billed; null = no minimum. */
  min_charge_nano?: number | null
  /** Shown next to the discounted prices listed in `discount_on`. */
  discount_label?: string
  discount_on?: DiscountField[]
  /** Given away: $0 and usable without credit. */
  is_free?: boolean
  /** Accepts `reasoning_effort` (thinking mode). */
  supports_reasoning: boolean
  /** Accepts image input. */
  supports_vision: boolean
  /** Which endpoints the model works on. */
  mode: ModelMode
  /** Zero Data Retention: the upstream keeps no request data. */
  zdr?: boolean
  /** Limits each user gets on this model; null = no per-model limit. */
  user_rpm_limit?: number | null
  user_tpm_limit?: number | null
  user_max_parallel?: number | null
  /** Set in the dashboard when an admin gave the signed-in user a discount: percent off per part. */
  user_discount?: { input: number; cache: number; output: number }
  /** Public normal prices before the user's discount (input, cache read, output). */
  public_price?: { input: number; cache: number; output: number }
}

export type ModelMode = 'chat' | 'embedding' | 'decision'

export type DiscountField = 'input' | 'output' | 'cache'

/** ISO weekdays (1 = Monday) and UTC hour ranges like "10:00-00:00". */
export interface OffpeakWindow {
  weekdays: number[]
  hours_utc: string[]
}

/** When off-peak prices apply (LiteLLM's `off_peak_pricing.windows` shape). */
export interface OffpeakSchedule {
  windows: OffpeakWindow[]
}

export interface ApiKey {
  id: string
  name: string
  key_prefix: string
  credit_limit_nano: number | null
  usage_nano: number
  /** null allows every model. */
  allowed_models: string[] | null
  /** null never expires. */
  expires_at: string | null
  /** IPs or CIDR ranges; null allows any address. */
  allowed_ips: string[] | null
  /** Requests per minute; null uses the default. */
  rpm_limit: number | null
  /** In-flight requests; null uses the account default. */
  max_parallel: number | null
  /** The credit limit resets each period. */
  budget_period: BudgetPeriod | null
  budget_reset_at: string | null
  /** Credentials in prompts are masked before they reach the model provider. */
  redact_secrets: boolean
  last_used_at: string | null
  created_at: string
}

export type BudgetPeriod = 'daily' | 'weekly' | 'monthly'

export interface UsageLog {
  id: string
  model_slug: string
  api_key_name: string | null
  prompt_tokens: number
  completion_tokens: number
  cached_tokens: number
  cost_nano: number
  /** Currency epoch the amount was booked in. */
  epoch: number
  latency_ms: number
  ttft_ms: number | null
  /** Output tokens per second; null when there was no output. */
  tps: number | null
  status_code: number
  streamed: boolean
  source: 'api' | 'playground'
  created_at: string
}

/** Everything recorded about one request; prompt and response content are never stored. */
export interface UsageLogDetail extends UsageLog {
  upstream_id: string | null
  finish_reason: string | null
  reasoning_tokens: number
  /** Prompt tokens written to the provider's prompt cache. */
  cache_write_tokens: number
  /** Nano-USD per part, priced at the time of the request. `cache_write` is absent on older logs. */
  /** `free_tokens`: tokens paid for by the user's free token packages. */
  cost_breakdown: { input: number; cache_read: number; cache_write?: number; output: number; minimum?: number; offpeak?: boolean; user_discount?: boolean; free_tokens?: number } | null
  /** Generation parameters and message/tool counts; failover hops and (admin only) the upstream's error reply. */
  request_params: (Record<string, unknown> & {
    failover?: { provider?: string; status?: number; error?: string }[]
    upstream_error?: { status?: number; body?: string; error?: string }
  }) | null
  error_type: string | null
  error_message: string | null
  client_ip: string | null
  user_agent: string | null
  started_at: string
}

export interface KeyPage {
  items: ApiKey[]
  total: number
}

export interface TopupPage {
  items: Topup[]
  total: number
  /** Latest unpaid top-up on any page. */
  pending: Topup | null
  /** Paid top-ups in total. */
  completed: number
}

export interface Topup {
  order_id: string
  amount_idr: number
  /** Currency the gateway charged; dollar payments carry `amount_usd_cents` and no rupiah amount. */
  pay_currency: PayCurrency
  amount_usd_cents: number
  /** Hundredths of a local `pay_currency` (sgd, myr, php, inr); its dollar equivalent is in `amount_usd_cents`. */
  amount_minor: number
  /** The payment method chosen; null on top-ups from before methods. */
  method: PaymentMethodId | null
  /** `topup` credits the balance; `package` buys `package_name`. */
  kind: OrderKind
  package_name: string | null
  credit_nano: number
  /** Currency epoch the amount was booked in. */
  epoch: number
  status: 'pending' | 'completed' | 'failed' | 'expired'
  payment_link_url: string | null
  payment_code: string | null
  paid_at: string | null
  created_at: string
  /** The channel's processing fee (rupiah or cents), included in the amount paid, not in the credit. */
  processing_fee: number
}

export interface BillingConfig {
  enabled: boolean
  /** Deployment currency: one credit is $1 or Rp 1. */
  currency: Currency
  /** Bumped by every currency conversion; history rows carry the epoch they were booked in. */
  epoch: number
  epochs: CurrencyEpoch[]
  /** Reference rate. In rupiah mode top-ups credit 1:1 and this only converts USD figures. */
  idr_per_usd: number
  min_topup_idr: number
  max_topup_idr: number
  /** Currency the active gateway charges, whatever the credit currency is. */
  pay_currency: PayCurrency
  /** Limits in whole dollars, for gateways that charge USD. */
  min_topup_usd: number
  max_topup_usd: number
  /** Rates and limits of the local currencies HitPay charges in. */
  local: LocalCurrencies
  /** The default gateway (the first method on offer). */
  provider: PaymentProvider
  payment_method: string
  /** The visitor's country (ISO alpha-2) when the site is behind Cloudflare; null otherwise. */
  country?: string | null
  /** Every way to pay, in the admin's order: one per pay currency and method. */
  methods: BillingMethod[]
}

/** What a gateway order pays for. */
export type OrderKind = 'topup' | 'package'

/** How a customer pays. */
export type PaymentMethodId = 'qris' | 'va' | 'ewallet' | 'card' | 'retail' | 'paylater' | 'paynow' | 'duitnow' | 'gcash' | 'qrph' | 'upi' | 'upi_inr'

/** One payment method on offer: the gateway behind it is picked by the admin's channel order. */
export interface BillingMethod {
  method: PaymentMethodId
  name: string
  provider: PaymentProvider
  pay_currency: PayCurrency
  /** Smallest charge in minor units of `pay_currency` (rupiah or hundredths); 0 when there is none. */
  min_charge: number
  /** Processing fee added to the amount: fixed (minor units) plus a percentage of it. */
  fee_fixed: number
  fee_percent: number
}

/** The billing config for `useQuery`, shared by the layout and pages. It only
 *  changes when an admin saves payment or currency settings (which invalidate
 *  it), so pages reuse it for a minute instead of refetching on every visit. */
export const billingConfigQuery = {
  queryKey: ['billing-config'],
  queryFn: () => api<BillingConfig>('/billing/config'),
  staleTime: 60_000,
}

export interface Provider {
  id: string
  slug: string
  /** `sumopod` (built in) or `openai` (any OpenAI-compatible API). */
  kind: 'sumopod' | 'openai'
  name: string
  base_url: string
  api_key_hint: string | null
  is_active: boolean
  /** `sumorouter`: another SumoRouter, whose remaining credit is shown. */
  balance_api: 'sumorouter' | null
  created_at: string
  endpoints: number
  active_models: number
}

/** A balance change as the user sees it on the billing page: no usage rows, no admin details. */
export type BalanceEntry = Omit<AdminUserBalanceEntry, 'kind'> & { kind: Exclude<AdminUserBalanceEntry['kind'], 'usage'> }

export interface AdminUserBalanceEntry {
  kind: 'topup' | 'coupon' | 'affiliate_commission' | 'affiliate_bonus' | 'affiliate_reversal' | 'admin_credit' | 'initial' | 'usage' | 'refund' | 'package'
  amount_nano: number
  /** Currency epoch the amount was booked in. */
  epoch: number
  reference: string | null
  actor_email: string | null
  created_at: string
  /** Rows with a downloadable invoice: a paid order's id, or a balance-bought package's id. */
  invoice_id?: string
}

export interface AuthMethods {
  email_password: boolean
  registration: boolean
  google: boolean
  /** Set when Cloudflare Turnstile protects the forms. */
  turnstile_site_key: string | null
}

export type PaymentProvider = 'sumopod' | 'xendit' | 'midtrans' | 'doku' | 'duitku' | 'stripe' | 'hitpay'
/** Currencies HitPay charges in, each with its own rate and limits. */
export type LocalCurrency = 'sgd' | 'myr' | 'php' | 'inr'
/** Currency a gateway charges the payer in. Rupiah is whole; every other one counts hundredths. */
export type PayCurrency = 'idr' | 'usd' | LocalCurrency

/** A local currency's rate (credits per 1 unit, in `LocalCurrencies.currency`) and top-up limits (whole units). */
export interface LocalTopup {
  rate: number
  min: number
  max: number
}
/** Rates are in the site's credit currency: dollars, or rupiah on rupiah sites. */
export type LocalCurrencies = Record<LocalCurrency, LocalTopup> & { currency: Currency }

export interface LogPage {
  items: UsageLog[]
  total: number
}

export interface UsageTotals {
  requests: number
  errors: number
  prompt_tokens: number
  completion_tokens: number
  cached_tokens: number
  cost_nano: number
  avg_ttft_ms: number | null
  avg_tps: number | null
  avg_latency_ms: number | null
}

export interface UsagePoint {
  /** Local time in the requested zone, without offset. */
  bucket: string
  requests: number
  prompt_tokens: number
  completion_tokens: number
  cached_tokens: number
  cost_nano: number
}

export interface UsageModelRow {
  model_slug: string
  requests: number
  prompt_tokens: number
  completion_tokens: number
  cached_tokens: number
  cost_nano: number
}

export interface UsageSummary {
  bucket: 'hour' | 'day'
  /** The totals mix amounts booked in different currencies, converted at the conversion rate. */
  estimated?: boolean
  /** The spend total split by the currency it was booked in. */
  by_currency?: { usd: number; idr: number }
  totals: UsageTotals
  series: UsagePoint[]
  models: UsageModelRow[]
}

export interface UsageFilters {
  keys: { id: string; name: string; revoked: boolean }[]
  models: string[]
}

/** A token package for sale: `tokens` (input and output alike) on `models` for `valid_days` days. */
export interface Package {
  id: string
  name: string
  description: string
  tokens: number
  price_nano: number
  /** Currency epoch the price is set in. */
  epoch: number
  /** Model slugs the tokens are good for. */
  models: string[]
  valid_days: number
  /** null: no per-user limit. */
  max_per_user: number | null
  /** How many this user bought so far. */
  purchased: number
  can_buy: boolean
}

export type UserPackageStatus = 'active' | 'used_up' | 'expired' | 'revoked'

/** A package a user holds (bought or granted). Edits to the package don't change it. */
export interface UserPackage {
  id: string
  /** null once the package itself is gone. */
  package_id: string | null
  name: string
  models: string[]
  tokens: number
  remaining_tokens: number
  source: 'balance' | 'payment' | 'admin'
  price_nano: number
  epoch: number
  created_at: string
  expires_at: string
  revoked_at: string | null
  status: UserPackageStatus
}

export interface PackagesView {
  packages: Package[]
  owned: UserPackage[]
}

/** A gateway payment for a package: a top-up order that grants the package once paid. */
export type PackageOrder = Omit<Topup, 'credit_nano' | 'epoch'> & { package_id: string | null; package_name: string | null }

export type FreePeriod = 'once' | 'daily' | 'weekly' | 'monthly'

export interface FreeAllowance {
  package_id: string
  name: string
  description: string
  model_slugs: string[]
  period: FreePeriod
  token_amount: number
  tokens_used: number
  /** null for one-time packages. */
  resets_at: string | null
  ends_at: string | null
  /** How much more to top up (nano, active currency) before it can be used; 0 when usable now. */
  topup_needed_nano: number
}

/** The signed-in user's affiliate program view. */
export interface MyAffiliate {
  enabled: boolean
  code?: string
  link?: string
  commission_percent?: number
  commission_months?: number
  referee_bonus_percent?: number
  referrals?: number
  paying_referrals?: number
  earned_nano?: number
  rewards?: { kind: 'commission' | 'referee_bonus'; referee_email: string | null; amount_nano: number; epoch: number; created_at: string }[]
}

// ---------- admin reports & payments ----------

// ---- headless ----

// ---- support ----

/** Admin → Settings → Support. */
export interface SupportSettings {
  email: string
  whatsapp: string
  tickets_enabled: boolean
}

/** What a signed-in user sees; `visible` = show the Support page at all. */
export interface SupportInfo extends SupportSettings {
  visible: boolean
}

export type TicketStatus = 'open' | 'answered' | 'closed'
export type TicketPriority = 'low' | 'normal' | 'high'
export type TicketCategory = 'general' | 'billing' | 'technical' | 'account'

export interface Ticket {
  id: string
  number: number
  subject: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  created_at: string
  last_reply_at: string
  closed_at: string | null
  last_reply_staff: boolean | null
  messages: number
  user_id: string
  user_email: string
  user_name: string
}

export interface TicketMessage {
  id: string
  is_staff: boolean
  body: string
  created_at: string
  author_name: string | null
}

export interface TicketDetail {
  ticket: Ticket
  messages: TicketMessage[]
}

export interface TicketList {
  items: Ticket[]
  total: number
  counts: Partial<Record<TicketStatus, number>>
}

export type Severity = 'info' | 'success' | 'warning' | 'critical'

/** A notice from the admins, as a signed-in user sees it. */
export interface LiveAnnouncement {
  id: string
  title: string
  body: string
  severity: Severity
  dismissible: boolean
  starts_at: string
}
