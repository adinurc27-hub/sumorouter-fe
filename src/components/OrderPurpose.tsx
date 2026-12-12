import { Badge } from '@cloudflare/kumo'
import { PackageIcon, PlusCircleIcon } from '@phosphor-icons/react'
import { useI18n } from '../i18n'
import type { OrderKind } from '../lib/api'

/** What a gateway order pays for: a balance top-up, or a token package (by name). */
export function OrderPurpose({ kind, packageName }: { kind: OrderKind; packageName: string | null }) {
  const { t } = useI18n()
  if (kind === 'package') {
    return (
      <span className="inline-flex max-w-full items-center gap-1.5" title={packageName ?? undefined}>
        <Badge variant="primary"><PackageIcon className="mr-1 inline" />{t('pay.kindPackage')}</Badge>
        <span className="truncate text-sm text-kumo-strong">{packageName ?? '—'}</span>
      </span>
    )
  }
  return <Badge variant="neutral"><PlusCircleIcon className="mr-1 inline" />{t('pay.kindTopup')}</Badge>
}
