import { Badge, Empty, LayerCard, LinkButton, Loader, Meter, Text } from '@cloudflare/kumo'
import { GiftIcon, LockSimpleIcon, PlusIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { RedeemDialog } from '../components/RedeemDialog'
import { ModelChips } from '../components/ModelChips'
import { PageHeader, Panel } from '../components/ui'
import { useI18n } from '../i18n'
import { api, billingConfigQuery, type BillingConfig, type FreeAllowance } from '../lib/api'
import { formatCompact, formatDate, formatNumber, formatUsd } from '../lib/format'
import { TopUpDialog } from './Credits'

function AllowanceCard({ a, cfg }: { a: FreeAllowance; cfg?: BillingConfig }) {
  const { t } = useI18n()
  const left = Math.max(0, a.token_amount - a.tokens_used)
  const locked = a.topup_needed_nano > 0
  return (
    <LayerCard className="rounded-2xl">
      <LayerCard.Primary className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Text bold>{a.name}</Text>
            {a.description && <Text variant="secondary" size="sm">{a.description}</Text>}
          </div>
          <Badge variant={!locked && left > 0 ? 'success' : 'neutral'}>{t(`freepkg.period.${a.period}`)}</Badge>
        </div>
        <ModelChips name={a.name} models={a.model_slugs} />
        {locked ? (
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-kumo-line p-3">
            <div className="flex items-start gap-2">
              <LockSimpleIcon size={18} className="mt-0.5 shrink-0 text-kumo-subtle" />
              <div className="min-w-0">
                <Text size="sm" bold>{t('freequota.lockedTitle', { total: formatCompact(a.token_amount) })}</Text>
                <Text variant="secondary" size="sm">{t('freequota.topupNeeded', { amount: formatUsd(a.topup_needed_nano) })}</Text>
              </div>
            </div>
            {cfg?.enabled ? (
              // Opens the top-up form here, prefilled with what is still missing.
              <TopUpDialog
                cfg={cfg}
                nano={a.topup_needed_nano}
                small
                label={t('freequota.topupCta')}
              />
            ) : (
              <LinkButton href="/billing" size="sm" variant="primary" icon={<PlusIcon />} className="self-start">{t('freequota.topupCta')}</LinkButton>
            )}
          </div>
        ) : (
          <Meter
            label={t('freepkg.leftOf', { left: formatNumber(left) })}
            customValue={t('freequota.ofTotal', { total: formatCompact(a.token_amount) })}
            value={a.tokens_used}
            max={Math.max(a.token_amount, 1)}
            showValue
          />
        )}
        <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 text-xs text-kumo-subtle">
          {a.resets_at && !locked && <span>{t('freequota.resetsAt', { date: formatDate(a.resets_at) })}</span>}
          {a.ends_at && <span>{t('freequota.endsAt', { date: formatDate(a.ends_at) })}</span>}
          {!a.resets_at && !a.ends_at && <span>{t('freequota.noExpiry')}</span>}
        </div>
      </LayerCard.Primary>
    </LayerCard>
  )
}

/** The signed-in user's free token packages, and the box to redeem a package code. */
export default function FreeTokens() {
  const { t } = useI18n()
  const { data, isLoading } = useQuery({ queryKey: ['free-tokens'], queryFn: () => api<FreeAllowance[]>('/me/free-tokens') })
  const items = data ?? []
  // Only needed to top up from a locked package.
  const { data: cfg } = useQuery({
    ...billingConfigQuery,
    enabled: items.some((a) => a.topup_needed_nano > 0),
  })
  return (
    <>
      <PageHeader title={t('nav.freeQuota')} description={t('freequota.subtitle')} actions={<RedeemDialog />} />
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader /></div>
      ) : items.length === 0 ? (
        <Panel><Empty icon={<GiftIcon size={40} />} title={t('freequota.empty')} description={t('freequota.emptyDesc')} contents={<RedeemDialog />} /></Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((a) => <AllowanceCard key={a.package_id} a={a} cfg={cfg} />)}
        </div>
      )}
    </>
  )
}
