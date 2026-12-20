import { LinkButton } from '@cloudflare/kumo'
import { ArrowRightIcon, GiftIcon } from '@phosphor-icons/react'
import { useI18n, type MessageKey } from '../i18n'

const PROMO_END_MS = new Date('2027-01-03T23:59:00+07:00').getTime()

export const isFirstTopupPromoActive = () => Date.now() < PROMO_END_MS

const TIERS: { min: number; threshold: MessageKey; bonus: MessageKey }[] = [
  { min: 50_000, threshold: 'promo.firstTopup.threshold50', bonus: 'promo.firstTopup.bonus50' },
  { min: 100_000, threshold: 'promo.firstTopup.threshold100', bonus: 'promo.firstTopup.bonus100' },
  { min: 200_000, threshold: 'promo.firstTopup.threshold200', bonus: 'promo.firstTopup.bonus200' },
]

const tierBox = 'rounded-xl border border-emerald-500/20 bg-kumo-base/80 px-3 py-2.5'

/** Home banner announcing the limited first top-up bonus. */
export function FirstTopupPromoBanner() {
  const { t } = useI18n()
  if (!isFirstTopupPromoActive()) return null
  return (
    <section
      aria-label={t('promo.firstTopup.title')}
      className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-kumo-base to-kumo-base p-5 sm:p-6"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-emerald-400/10 blur-3xl" />
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">
                <GiftIcon size={12} weight="fill" />
                {t('promo.firstTopup.badge')}
              </span>
              <span className="text-[11px] text-kumo-subtle">{t('promo.firstTopup.period')}</span>
            </div>
            <h2 className="mt-3 text-xl font-bold tracking-tight text-kumo-strong sm:text-2xl">
              {t('promo.firstTopup.title')}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-kumo-subtle">
              {t('promo.firstTopup.subtitle')}
            </p>
          </div>
          <LinkButton href="/billing" variant="primary" icon={<ArrowRightIcon />}>
            {t('promo.firstTopup.cta')}
          </LinkButton>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
          {TIERS.map((tier) => (
            <div key={tier.min} className={tierBox}>
              <div className="text-[11px] font-medium text-kumo-subtle">{t(tier.threshold)}</div>
              <div className="mt-0.5 text-lg font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
                {t(tier.bonus)}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-kumo-subtle">{t('promo.firstTopup.note')}</p>
      </div>
    </section>
  )
}

/** Promo card shown on the Billing page above the balance/top-up section. */
export function FirstTopupPromoCard() {
  const { t } = useI18n()
  if (!isFirstTopupPromoActive()) return null
  return (
    <section
      aria-label={t('promo.firstTopup.billingTitle')}
      className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-kumo-base to-kumo-base p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <GiftIcon size={18} weight="duotone" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-kumo-strong">{t('promo.firstTopup.billingTitle')}</h2>
            <p className="text-xs text-kumo-subtle">{t('promo.firstTopup.billingSubtitle')}</p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
          {t('promo.firstTopup.period')}
        </span>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {TIERS.map((tier) => (
          <div key={tier.min} className={tierBox}>
            <div className="text-[11px] text-kumo-subtle">{t(tier.threshold)}</div>
            <div className="mt-0.5 text-base font-bold text-emerald-600 dark:text-emerald-400">{t(tier.bonus)}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-kumo-subtle">{t('promo.firstTopup.note')}</p>
    </section>
  )
}

/** Compact tier strip inside the top-up dialog; highlights the tier for the entered amount. */
export function FirstTopupPromoDialog({ amountIdr }: { amountIdr: number }) {
  const { t } = useI18n()
  if (!isFirstTopupPromoActive()) return null
  const activeTier = amountIdr >= 200_000 ? 2 : amountIdr >= 100_000 ? 1 : amountIdr >= 50_000 ? 0 : -1
  return (
    <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <GiftIcon size={14} weight="fill" />
        {t('promo.firstTopup.billingTitle')}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {TIERS.map((tier, index) => (
          <div
            key={tier.min}
            className={`rounded-md border px-2 py-1.5 text-center transition ${
              index === activeTier
                ? 'border-emerald-500/50 bg-emerald-500/15'
                : 'border-transparent bg-kumo-base/60'
            }`}
          >
            <div className="text-[9px] leading-tight text-kumo-subtle">{t(tier.threshold)}</div>
            <div className="mt-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">{t(tier.bonus)}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-kumo-subtle">{t('promo.firstTopup.note')}</p>
    </div>
  )
}

export function FirstTopupPromoPaidNote() {
  const { t } = useI18n()
  if (!isFirstTopupPromoActive()) return null
  return <div className="mt-1 text-xs leading-relaxed opacity-90">{t('promo.firstTopup.paidNote')}</div>
}
