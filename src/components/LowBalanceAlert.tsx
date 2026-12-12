import { Button, Dialog, Input, Switch, Text } from '@cloudflare/kumo'
import { BellIcon, BellSlashIcon } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useI18n } from '../i18n'
import { api, put } from '../lib/api'
import { currencyCode, formatUsd, isIdr, nanoToUsd, usdToNano } from '../lib/format'
import { DIALOG_FIT, DialogShell, ErrorBanner, useToast } from './ui'

interface Prefs {
  low_balance_alert: boolean
  /** null uses the default. */
  low_balance_threshold_nano: number | null
  default_threshold_nano: number
}

/** Billing header button: email me when my balance drops below a threshold (default $1). */
export function LowBalanceAlertButton() {
  const { t } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => api<Prefs>('/me/notifications') })
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(true)
  const [usd, setUsd] = useState('')
  const save = useMutation({
    mutationFn: () => put<Prefs>('/me/notifications', { low_balance_alert: on, low_balance_threshold_nano: usd === '' ? null : usdToNano(Number(usd)) }),
    onSuccess: (saved) => {
      qc.setQueryData(['notifications'], saved)
      toast.success(t('alert.saved'))
      setOpen(false)
    },
  })
  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (next && data) {
      setOn(data.low_balance_alert)
      setUsd(data.low_balance_threshold_nano == null ? '' : String(nanoToUsd(data.low_balance_threshold_nano)))
      save.reset()
    }
  }
  const threshold = data ? (data.low_balance_threshold_nano ?? data.default_threshold_nano) : null
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger
        render={(p) => (
          <Button {...p} variant="secondary" icon={data?.low_balance_alert === false ? <BellSlashIcon /> : <BellIcon />} disabled={!data}>
            {t('alert.title')}
            {data && (
              <span className="text-kumo-subtle">· {data.low_balance_alert && threshold != null ? `< ${formatUsd(threshold)}` : t('alert.off')}</span>
            )}
          </Button>
        )}
      />
      <Dialog className={DIALOG_FIT} size="sm">
        <DialogShell
          title={t('alert.title')}
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
          footer={
            <>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
              <Button type="submit" variant="primary" loading={save.isPending}>{t('common.save')}</Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <Switch label={t('alert.toggle')} checked={on} onCheckedChange={(v: boolean) => setOn(v)} />
              <Text variant="secondary" size="xs">{t('alert.desc')}</Text>
            </div>
            {on && data && (
              <Input
                label={t('alert.threshold', { cur: currencyCode() })}
                type="number"
                min="0"
                step="0.01"
                required={false}
                placeholder={nanoToUsd(data.default_threshold_nano).toFixed(isIdr() ? 0 : 2)}
                value={usd}
                onChange={(e) => setUsd(e.target.value)}
                description={t('alert.defaultHint', { amount: formatUsd(data.default_threshold_nano) })}
              />
            )}
            <ErrorBanner error={save.error} />
          </div>
        </DialogShell>
      </Dialog>
    </Dialog.Root>
  )
}
