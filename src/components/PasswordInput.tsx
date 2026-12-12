import { Input, Text } from '@cloudflare/kumo'
import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { useId, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'

/** Password field with a show/hide toggle. */
export function PasswordInput({ label, value, onChange, description, error, autoComplete = 'current-password', minLength, required = true, placeholder }: {
  label: string
  value: string
  onChange: (value: string) => void
  description?: ReactNode
  error?: ReactNode
  autoComplete?: 'current-password' | 'new-password'
  minLength?: number
  required?: boolean
  placeholder?: string
}) {
  const { t } = useI18n()
  const [shown, setShown] = useState(false)
  const id = useId()
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-kumo-strong">{label}</label>
      <div className="relative">
        <Input
          id={id}
          aria-label={label}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full pr-10"
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={t(shown ? 'auth.hidePassword' : 'auth.showPassword')}
          aria-pressed={shown}
          className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded text-kumo-subtle hover:text-kumo-strong"
        >
          {shown ? <EyeSlashIcon size={18} /> : <EyeIcon size={18} />}
        </button>
      </div>
      {error ? <Text variant="error" size="xs">{error}</Text> : description ? <Text variant="secondary" size="xs">{description}</Text> : null}
    </div>
  )
}
