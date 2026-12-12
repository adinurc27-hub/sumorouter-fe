import { Badge, Dialog, Meter, Text } from '@cloudflare/kumo'
import { useI18n } from '../i18n'
import { type UserPackage, type UserPackageStatus } from '../lib/api'
import { formatCompact, formatNumber } from '../lib/format'
import { useModels } from '../pages/Models'
import { DIALOG_FIT, DialogShell } from './ui'

/** A token count in short form (100 jt / 100M), exact on hover. */
export function Tokens({ n, className }: { n: number; className?: string }) {
  return <span title={formatNumber(n)} className={className}>{formatCompact(n)}</span>
}

const STATUS_VARIANT: Record<UserPackageStatus, 'success' | 'neutral' | 'warning' | 'destructive'> = {
  active: 'success',
  used_up: 'neutral',
  expired: 'warning',
  revoked: 'destructive',
}

export function PackageStatusBadge({ status }: { status: UserPackageStatus }) {
  const { t } = useI18n()
  return <Badge variant={STATUS_VARIANT[status] ?? 'neutral'}>{t(`pkg.status.${status}`)}</Badge>
}

/** The models a package covers, by display name; "+N more" opens the full list. */
export function PackageModels({ slugs, max = 3, name }: { slugs: string[]; max?: number; name?: string }) {
  const { t } = useI18n()
  const { data: catalog = [] } = useModels()
  const names = new Map(catalog.map((m) => [m.slug, m.name]))
  const label = (s: string) => names.get(s) ?? s
  const shown = slugs.slice(0, max)
  const rest = slugs.length - shown.length
  return (
    <span className="inline-flex flex-wrap gap-1">
      {shown.map((s) => <Badge key={s} variant="outline">{label(s)}</Badge>)}
      {rest > 0 && (
        <Dialog.Root>
          <Dialog.Trigger
            render={(props) => (
              <button
                {...props}
                type="button"
                title={slugs.slice(max).map(label).join(', ')}
                className="cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-kumo-brand focus-visible:outline-none"
              >
                <Badge variant="neutral">{t('keys.moreModels', { n: rest })}</Badge>
              </button>
            )}
          />
          <Dialog className={DIALOG_FIT} size="sm">
            <DialogShell title={name ?? t('pkg.models')}>
              <div className="space-y-3">
                <Text variant="secondary" size="sm">{t('freequota.modelsTitle', { n: slugs.length })}</Text>
                <div className="flex flex-wrap gap-1">
                  {slugs.map((s) => <Badge key={s} variant="outline">{label(s)}</Badge>)}
                </div>
              </div>
            </DialogShell>
          </Dialog>
        </Dialog.Root>
      )}
    </span>
  )
}

/** Remaining tokens out of the total, as a bar. */
export function PackageMeter({ p }: { p: Pick<UserPackage, 'tokens' | 'remaining_tokens'> }) {
  const { t } = useI18n()
  return (
    <Meter
      label={t('pkg.remaining')}
      customValue={`${formatCompact(p.remaining_tokens)} / ${formatCompact(p.tokens)}`}
      value={p.remaining_tokens}
      max={Math.max(p.tokens, 1)}
      showValue
    />
  )
}
