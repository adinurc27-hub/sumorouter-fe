import { LinkButton } from '@cloudflare/kumo'
import { useI18n } from '../i18n'
import { useAuth } from '../lib/auth'
import { PageHeader } from '../components/ui'
import {
  ActivityCard,
  ApiCard,
  BalanceCard,
  KeysCard,
  OffersCard,
  RequestsCard,
  SetupCard,
  UsageCard,
  useFirstLog,
  useKeyCount,
  useLowBalance,
  type CardSize,
  type SetupStep,
} from '../components/dashboard/DashboardCards'

type DashboardCard = 'setup' | 'balance' | 'requests' | 'keys' | 'usage' | 'activity' | 'api' | 'offers'

const CARD_SIZE: Record<DashboardCard, CardSize> = {
  setup: 'lg',
  balance: 'sm',
  requests: 'sm',
  keys: 'sm',
  usage: 'md',
  activity: 'md',
  api: 'lg',
  offers: 'lg',
}

const CARD_ORDER: DashboardCard[] = ['setup', 'balance', 'requests', 'keys', 'usage', 'activity', 'api', 'offers']

/** Grid spans: on a phone a small card is half the row and the others are the whole row; from `md` up the grid has six columns. */
const SIZE_SPAN: Record<CardSize, string> = {
  sm: 'col-span-1 md:col-span-2',
  md: 'col-span-2 md:col-span-3',
  lg: 'col-span-2 md:col-span-6',
}

function renderCard(id: DashboardCard, size: CardSize, steps: SetupStep[]) {
  switch (id) {
    case 'setup':
      return <SetupCard steps={steps} />
    case 'balance':
      return <BalanceCard />
    case 'requests':
      return <RequestsCard />
    case 'keys':
      return <KeysCard />
    case 'usage':
      return <UsageCard size={size} />
    case 'activity':
      return <ActivityCard size={size} />
    case 'api':
      return <ApiCard size={size} />
    case 'offers':
      return <OffersCard size={size} />
  }
}

/**
 * On a phone the small cards sit two to a row. When a run of small cards has an odd number, the last one would be left
 * alone in half a row, so it takes the whole row instead.
 */
function aloneOnPhone(cards: DashboardCard[], i: number) {
  if (CARD_SIZE[cards[i]] !== 'sm') return false
  let start = i
  while (start > 0 && CARD_SIZE[cards[start - 1]] === 'sm') start--
  let end = i
  while (end < cards.length - 1 && CARD_SIZE[cards[end + 1]] === 'sm') end++
  return end === i && (end - start + 1) % 2 === 1
}

export default function Dashboard() {
  const { t } = useI18n()
  const { me } = useAuth()
  const lowBalance = useLowBalance()
  const { data: keyPage, isLoading: keysLoading } = useKeyCount()
  const { data: logs, isLoading: logsLoading } = useFirstLog()

  const firstName = (me?.name ?? '').trim().split(/\s+/)[0] ?? ''
  const balance = me?.balance_nano ?? 0
  const steps: SetupStep[] = [
    { done: balance > 0, title: 'qs.s1Title', desc: 'qs.s1DescShort', cta: 'user.topUp', to: '/billing' },
    { done: (keyPage?.total ?? 0) > 0, title: 'qs.s2Title', desc: 'qs.s2Desc', cta: 'home.cta.key', to: '/keys' },
    { done: (logs?.total ?? 0) > 0, title: 'qs.s3Title', desc: 'qs.s3Desc', cta: 'qs.tryPlayground', to: '/playground' },
  ]
  // Hold the checklist back until the counts are known, so it doesn't flash for returning users.
  const showSetup = !keysLoading && !logsLoading && steps.some((s) => !s.done)
  const cards = CARD_ORDER.filter((id) => id !== 'setup' || showSetup)

  // The one thing worth doing next: the first open setup step, else topping up when the balance is low, else trying it out.
  const next = steps.find((s) => !s.done)
  const primary = next ? { label: t(next.cta), to: next.to } : lowBalance ? { label: t('user.topUp'), to: '/billing' } : { label: t('qs.tryPlayground'), to: '/playground' }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={firstName ? t('qs.greeting', { name: firstName }) : t('nav.dashboard')}
        description={t('home.subtitle')}
        actions={<LinkButton href={primary.to} variant="primary">{primary.label}</LinkButton>}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6 md:gap-4">
        {cards.map((id, i) => (
          // Every card fills its cell (the card's own body stretches too), so a row of cards has an even height.
          <div key={id} className={`min-w-0 ${SIZE_SPAN[CARD_SIZE[id]]} ${aloneOnPhone(cards, i) ? 'col-span-2' : ''} [&>*]:h-full [&>*>.bg-kumo-base]:flex-1`}>
            {renderCard(id, CARD_SIZE[id], steps)}
          </div>
        ))}
      </div>
    </div>
  )
}
