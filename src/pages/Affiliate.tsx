import { Badge, ClipboardText, Empty, LayerCard, Loader, Table, Text } from '@cloudflare/kumo'
import { GiftIcon, HandshakeIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { PageHeader, Panel } from '../components/ui'
import { useI18n } from '../i18n'
import { api, type MyAffiliate } from '../lib/api'
import { formatDate, formatMoney, formatNumber, formatUsd } from '../lib/format'

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl border border-kumo-hairline bg-kumo-base p-4">
      <Text variant="secondary" size="xs">{label}</Text>
      <div className="mt-1 text-xl font-semibold text-kumo-strong">{value}</div>
    </div>
  )
}

/** The user's referral link, program terms and earnings. */
export default function Affiliate() {
  const { t } = useI18n()
  const { data, isLoading } = useQuery({ queryKey: ['affiliate'], queryFn: () => api<MyAffiliate>('/me/affiliate') })
  if (isLoading || !data) return <div className="grid place-items-center py-24"><Loader /></div>
  if (!data.enabled) {
    return (
      <>
        <PageHeader title={t('nav.affiliate')} />
        <Panel><Empty icon={<HandshakeIcon size={40} />} title={t('aff.off')} /></Panel>
      </>
    )
  }
  const pct = (n?: number) => `${n ?? 0}%`
  return (
    <>
      <PageHeader title={t('nav.affiliate')} description={t('aff.subtitle')} />
      <div className="space-y-6">
        <LayerCard className="rounded-2xl">
          <LayerCard.Primary className="space-y-3">
            <Text bold>{t('aff.yourLink')}</Text>
            <ClipboardText text={data.link ?? ''} size="base" />
            <ul className="space-y-1 text-sm text-kumo-default">
              <li>{t('aff.term1', { pct: pct(data.commission_percent), months: data.commission_months ?? 0 })}</li>
              {(data.referee_bonus_percent ?? 0) > 0 && <li>{t('aff.term2', { pct: pct(data.referee_bonus_percent) })}</li>}
              <li className="text-kumo-subtle">{t('aff.term3')}</li>
            </ul>
          </LayerCard.Primary>
        </LayerCard>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Stat label={t('aff.referrals')} value={formatNumber(data.referrals ?? 0)} />
          <Stat label={t('aff.paying')} value={formatNumber(data.paying_referrals ?? 0)} />
          <Stat label={t('aff.earned')} value={formatUsd(data.earned_nano ?? 0)} />
        </div>

        <Panel title={t('aff.rewards')} flush>
          {!data.rewards?.length ? (
            <Empty size="sm" icon={<GiftIcon size={32} />} title={t('aff.noRewards')} description={t('aff.noRewardsDesc')} />
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.Head>{t('col.date')}</Table.Head>
                  <Table.Head>{t('aff.type')}</Table.Head>
                  <Table.Head>{t('aff.from')}</Table.Head>
                  <Table.Head>{t('col.credit')}</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {data.rewards.map((r, i) => (
                  <Table.Row key={`${r.created_at}-${i}`}>
                    <Table.Cell className="whitespace-nowrap"><Text variant="secondary" size="sm">{formatDate(r.created_at)}</Text></Table.Cell>
                    <Table.Cell><Badge variant={r.kind === 'commission' ? 'success' : 'outline'}>{t(r.kind === 'commission' ? 'aff.commission' : 'aff.bonus')}</Badge></Table.Cell>
                    <Table.Cell><span className="font-mono text-xs">{r.kind === 'commission' ? r.referee_email : '—'}</span></Table.Cell>
                    <Table.Cell><Text variant="mono">+{formatMoney(r.amount_nano, r.epoch)}</Text></Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
        </Panel>
      </div>
    </>
  )
}
