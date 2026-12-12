import { Select } from '@cloudflare/kumo'
import { useI18n } from '../i18n'
import type { BillingMethod } from '../lib/api'
import { feeLabel, methodKey, methodLabel } from '../lib/payment'

/** Choose how to pay; the value is a `methodKey`. */
export function PaymentMethodPicker({ methods, value, onChange }: {
  methods: BillingMethod[]
  value: string
  onChange: (key: string) => void
}) {
  const { t } = useI18n()
  // The processing fee shows next to the method, so customers can compare before choosing.
  const name = (m: BillingMethod) => {
    const fee = feeLabel(m)
    return fee ? `${methodLabel(m, methods)} · ${t('pay.feeShort', { fee })}` : methodLabel(m, methods)
  }
  const names: Record<string, string> = Object.fromEntries(methods.map((m) => [methodKey(m), name(m)]))
  return (
    <Select
      label={t('pay.methodLabel')}
      className="w-full"
      value={value}
      onValueChange={(v) => onChange(v as string)}
      renderValue={(v: string) => names[v] ?? v}
      disabled={methods.length < 2}
    >
      {methods.map((m) => (
        <Select.Option key={methodKey(m)} value={methodKey(m)}>
          {names[methodKey(m)]}
        </Select.Option>
      ))}
    </Select>
  )
}
