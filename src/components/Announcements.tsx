import { Button } from '@cloudflare/kumo'
import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon, XIcon } from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ComponentType } from 'react'
import { useI18n } from '../i18n'
import { api, post, type LiveAnnouncement, type Severity } from '../lib/api'

const SEVERITY_STYLE: Record<Severity, { box: string; icon: ComponentType<{ className?: string }> }> = {
  info: { box: 'border-kumo-info/40 bg-kumo-info/10', icon: InfoIcon },
  success: { box: 'border-kumo-success/40 bg-kumo-success/10', icon: CheckCircleIcon },
  warning: { box: 'border-kumo-warning/40 bg-kumo-warning/10', icon: WarningIcon },
  critical: { box: 'border-kumo-danger/40 bg-kumo-danger/10', icon: WarningCircleIcon },
}

/** `bar` is the full-width strip above the app; `card` is a boxed preview. */
export function AnnouncementBox({ severity, title, body, onDismiss, bar }: { severity: Severity; title: string; body: string; onDismiss?: () => void; bar?: boolean }) {
  const { t } = useI18n()
  const { box, icon: Icon } = SEVERITY_STYLE[severity]
  return (
    <div
      role={severity === 'critical' ? 'alert' : 'status'}
      className={`flex gap-3 ${bar ? `min-h-11 items-center border-b py-1.5 pr-2 pl-4 ${box}` : `items-start rounded-lg border px-4 py-2.5 ${box}`}`}
    >
      <Icon className={`shrink-0 text-lg ${bar ? '' : 'mt-0.5'}`} />
      <div className={`min-w-0 flex-1 text-sm break-words ${bar ? 'py-1' : ''}`}>
        <span className="font-semibold text-kumo-strong">{title}</span>
        {body && <span className="whitespace-pre-line text-kumo-default">{bar ? ' · ' : '\n'}{body}</span>}
      </div>
      {onDismiss && <Button size="sm" variant="ghost" shape="square" icon={<XIcon />} aria-label={t('announce.dismiss')} onClick={onDismiss} />}
    </div>
  )
}

/** Notices from the admins, shown above the page until dismissed. */
export function Announcements() {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api<LiveAnnouncement[]>('/me/announcements'),
    refetchInterval: 5 * 60_000,
  })
  const dismiss = useMutation({
    mutationFn: (id: string) => post(`/me/announcements/${id}/dismiss`, {}),
    onMutate: (id) => qc.setQueryData<LiveAnnouncement[]>(['announcements'], (old) => old?.filter((a) => a.id !== id)),
    onError: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  })
  if (!data?.length) return null
  return (
    <div className="shrink-0">
      {data.map((a) => (
        <AnnouncementBox bar key={a.id} severity={a.severity} title={a.title} body={a.body} onDismiss={a.dismissible ? () => dismiss.mutate(a.id) : undefined} />
      ))}
    </div>
  )
}
