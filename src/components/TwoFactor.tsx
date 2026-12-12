import { Banner, Button, ClipboardText, Input, Loader, Text } from '@cloudflare/kumo'
import { DownloadSimpleIcon, ShieldCheckIcon, ShieldIcon, WarningIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { post } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useBranding } from '../lib/branding'
import { ErrorBanner, Panel } from './ui'

/** Returned by sign-in for admins instead of a session. */
export interface MfaChallenge {
  token: string
  /** No 2FA yet: enrol first. */
  setup: boolean
}

interface SetupInfo {
  secret: string
  otpauth_uri: string
  qr_svg: string
  account: string
  issuer: string
}

/** Recovery codes, shown once, with copy and download. */
export function RecoveryCodes({ codes }: { codes: string[] }) {
  const { t } = useI18n()
  const { site_name } = useBranding()
  const text = codes.join('\n')
  const download = () => {
    const url = URL.createObjectURL(new Blob([`${site_name} recovery codes\n\n${text}\n`], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${site_name.toLowerCase().replace(/\W+/g, '-')}-recovery-codes.txt`
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="space-y-3">
      <Banner variant="alert" icon={<WarningIcon weight="fill" />} title={t('mfa.codesTitle')} description={t('mfa.codesDesc')} />
      <ul className="grid grid-cols-2 gap-2 rounded-lg border border-kumo-hairline bg-kumo-tint p-3 font-mono text-sm text-kumo-strong">
        {codes.map((c) => <li key={c} className="text-center">{c}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <ClipboardText text={text} />
        <Button type="button" variant="secondary" icon={<DownloadSimpleIcon />} onClick={download}>{t('mfa.download')}</Button>
      </div>
    </div>
  )
}

function CodeInput({ value, onChange, allowRecovery, autoFocus = true }: { value: string; onChange: (v: string) => void; allowRecovery?: boolean; autoFocus?: boolean }) {
  const { t } = useI18n()
  return (
    <Input
      label={t('mfa.code')}
      autoFocus={autoFocus}
      required
      autoComplete="one-time-code"
      inputMode={allowRecovery ? 'text' : 'numeric'}
      maxLength={allowRecovery ? 11 : 7}
      placeholder="123 456"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      description={allowRecovery ? t('mfa.recoveryHint') : undefined}
      className="w-full font-mono tracking-widest"
    />
  )
}

/** Steps, QR code and manual key for adding the account to an authenticator app. */
function SetupQr({ info }: { info: { isLoading: boolean; data?: SetupInfo; error: unknown } }) {
  const { t } = useI18n()
  if (info.isLoading) return <div className="grid place-items-center py-6"><Loader /></div>
  if (!info.data) return <ErrorBanner error={info.error} />
  return (
    <div className="space-y-3">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-kumo-default">
        <li>{t('mfa.step1')}</li>
        <li>{t('mfa.step2')}</li>
        <li>{t('mfa.step3')}</li>
      </ol>
      <div className="flex justify-center">
        <img
          src={`data:image/svg+xml;utf8,${encodeURIComponent(info.data.qr_svg)}`}
          alt={t('mfa.qrAlt')}
          className="size-48 rounded-lg bg-white p-2"
        />
      </div>
      <div className="space-y-1 text-center">
        <Text variant="secondary" size="xs">{t('mfa.manual', { account: info.data.account })}</Text>
        <ClipboardText text={info.data.secret.replace(/ /g, '')} />
      </div>
    </div>
  )
}

/**
 * The second sign-in step: enrol (QR code, then recovery codes) or
 * enter a code. Calls `onSession` with the session token once done.
 */
export function MfaStep({ challenge, onSession }: { challenge: MfaChallenge; onSession: (token: string) => void }) {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState<{ token: string; codes: string[] } | null>(null)
  const info = useQuery({
    queryKey: ['mfa-setup', challenge.token],
    queryFn: () => post<SetupInfo>('/auth/mfa/setup', { mfa_token: challenge.token }),
    enabled: challenge.setup,
    staleTime: Infinity,
    retry: false,
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await post<{ token: string; recovery_codes?: string[] }>('/auth/mfa/verify', { mfa_token: challenge.token, code })
      if (res.recovery_codes) setDone({ token: res.token, codes: res.recovery_codes })
      else onSession(res.token)
    } catch (err) {
      setError(err)
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="space-y-4">
        <div className="space-y-1 text-center">
          <ShieldCheckIcon size={36} weight="fill" className="mx-auto text-kumo-success" />
          <Text variant="heading" as="h1">{t('mfa.enabledTitle')}</Text>
        </div>
        <RecoveryCodes codes={done.codes} />
        <Button variant="primary" className="w-full justify-center" onClick={() => onSession(done.token)}>{t('mfa.savedContinue')}</Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1 text-center">
        <ShieldCheckIcon size={32} className="mx-auto text-kumo-brand" />
        <Text variant="heading" as="h1">{t(challenge.setup ? 'mfa.setupTitle' : 'mfa.verifyTitle')}</Text>
        <Text variant="secondary" size="sm">{t(challenge.setup ? 'mfa.setupDesc' : 'mfa.verifyDesc')}</Text>
      </div>
      {challenge.setup && <SetupQr info={info} />}
      <CodeInput value={code} onChange={setCode} allowRecovery={!challenge.setup} />
      <ErrorBanner error={error} />
      <Button type="submit" variant="primary" loading={busy} disabled={code.trim().length < 6} className="w-full justify-center">
        {t(challenge.setup ? 'mfa.enable' : 'mfa.verify')}
      </Button>
    </form>
  )
}

/** A small form: one code field and a button, for confirming an action with the app. */
function CodeForm({ label, desc, button, variant = 'secondary', allowRecovery, onSubmit }: {
  label: string
  desc: string
  button: string
  variant?: 'secondary' | 'secondary-destructive' | 'primary'
  allowRecovery?: boolean
  onSubmit: (code: string) => Promise<void>
}) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit(code.trim())
      setCode('')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3 border-t border-kumo-hairline pt-4">
      <Text size="sm" bold>{label}</Text>
      <Text variant="secondary" size="sm">{desc}</Text>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-full sm:w-56"><CodeInput value={code} onChange={setCode} allowRecovery={allowRecovery} autoFocus={false} /></div>
        <Button type="submit" variant={variant} loading={busy} disabled={code.length < 6}>{button}</Button>
      </div>
      <ErrorBanner error={error} />
    </form>
  )
}

/** Turning 2FA on from the account page: QR code, a code to confirm, then the recovery codes. */
function EnableTwoFactor({ onCancel }: { onCancel: () => void }) {
  const { t } = useI18n()
  const { acceptToken } = useAuth()
  const [codes, setCodes] = useState<string[] | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const info = useQuery({ queryKey: ['me-mfa-setup'], queryFn: () => post<SetupInfo>('/me/mfa/setup', {}), staleTime: Infinity, gcTime: 0, retry: false })
  if (codes && token) {
    return (
      <div className="space-y-4">
        <RecoveryCodes codes={codes} />
        <Button variant="primary" onClick={() => acceptToken(token)}>{t('mfa.savedDone')}</Button>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <SetupQr info={info} />
      <CodeForm
        label={t('mfa.confirmLabel')}
        desc={t('mfa.confirmDesc')}
        button={t('mfa.turnOn')}
        variant="primary"
        onSubmit={async (code) => {
          const res = await post<{ recovery_codes: string[]; token: string }>('/me/mfa/enable', { code })
          setCodes(res.recovery_codes)
          setToken(res.token)
        }}
      />
      <Button variant="ghost" size="sm" onClick={onCancel}>{t('common.cancel')}</Button>
    </div>
  )
}

/** 2FA on the account page: optional for users (turn on/off), required for admins. */
export function TwoFactorPanel() {
  const { t } = useI18n()
  const { me, acceptToken } = useAuth()
  const [enrolling, setEnrolling] = useState(false)
  const [codes, setCodes] = useState<string[] | null>(null)
  if (!me) return null
  const on = me.mfa_enabled
  return (
    <Panel title={t('mfa.panelTitle')}>
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          {on ? (
            <ShieldCheckIcon size={22} weight="fill" className="mt-0.5 shrink-0 text-kumo-success" />
          ) : (
            <ShieldIcon size={22} className="mt-0.5 shrink-0 text-kumo-subtle" />
          )}
          <div className="min-w-0 flex-1">
            <Text bold>{t(on ? 'mfa.panelOn' : 'mfa.panelOff')}</Text>
            <Text variant="secondary" size="sm">{t(me.is_admin ? 'mfa.panelDesc' : on ? 'mfa.panelDescUserOn' : 'mfa.panelDescUserOff')}</Text>
          </div>
          {!on && !enrolling && <Button variant="primary" size="sm" onClick={() => setEnrolling(true)}>{t('mfa.turnOn')}</Button>}
        </div>
        {!on && enrolling && <EnableTwoFactor onCancel={() => setEnrolling(false)} />}
        {on && codes && (
          <>
            <RecoveryCodes codes={codes} />
            <Button variant="secondary" onClick={() => setCodes(null)}>{t('keys.done')}</Button>
          </>
        )}
        {on && !codes && (
          <>
            <CodeForm
              label={t('mfa.newCodes')}
              desc={t('mfa.newCodesDesc')}
              button={t('mfa.newCodesButton')}
              onSubmit={async (code) => setCodes((await post<{ recovery_codes: string[] }>('/me/mfa/recovery-codes', { code })).recovery_codes)}
            />
            {!me.is_admin && (
              <CodeForm
                label={t('mfa.turnOffLabel')}
                desc={t('mfa.turnOffDesc')}
                button={t('mfa.turnOff')}
                variant="secondary-destructive"
                allowRecovery
                onSubmit={async (code) => acceptToken((await post<{ token: string }>('/me/mfa/disable', { code })).token)}
              />
            )}
          </>
        )}
      </div>
    </Panel>
  )
}
