import { Button, Input, Text } from '@cloudflare/kumo'
import { LockSimpleIcon, MagnifyingGlassIcon, TrashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { ConfirmButton } from '../../components/ui'
import { useI18n, type MessageKey } from '../../i18n'
import { bucketOf, type Bucket } from './history'
import type { Conversation } from './types'

const BUCKET_LABEL: Record<Bucket, MessageKey> = {
  today: 'pg.histToday',
  yesterday: 'pg.histYesterday',
  week: 'pg.histWeek',
  older: 'pg.histOlder',
}

/** Saved chats grouped by recency, with search, new chat and delete. */
export function HistoryPanel({ conversations, activeId, runningId, onSelect, onDelete, onClearAll }: {
  conversations: Conversation[]
  activeId: string
  /** Chat with a reply still streaming. */
  runningId: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onClearAll: () => void
}) {
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const visible = conversations
    .filter((c) => c.messages.length > 0)
    .filter((c) => !query || c.title.toLowerCase().includes(query) || c.messages.some((m) => m.content.toLowerCase().includes(query)))
    .sort((a, b) => b.updatedAt - a.updatedAt)
  const groups = new Map<Bucket, Conversation[]>()
  for (const c of visible) {
    const b = bucketOf(c.updatedAt)
    groups.set(b, [...(groups.get(b) ?? []), c])
  }
  const hasAny = conversations.some((c) => c.messages.length > 0)

  return (
    <div className="flex h-full min-h-0 flex-col">
      {hasAny && (
        <div className="relative shrink-0 p-3">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-6 -translate-y-1/2 text-kumo-subtle" />
          <Input size="sm" aria-label={t('pg.histSearch')} placeholder={t('pg.histSearch')} value={q} onChange={(e) => setQ(e.target.value)} className="w-full pl-9" />
        </div>
      )}

      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2" aria-label={t('pg.history')}>
        {!hasAny ? (
          <Text variant="secondary" size="sm"><span className="block px-2 py-6 text-center">{t('pg.histEmpty')}</span></Text>
        ) : visible.length === 0 ? (
          <Text variant="secondary" size="sm"><span className="block px-2 py-6 text-center">{t('pg.noModelMatch')}</span></Text>
        ) : (
          (['today', 'yesterday', 'week', 'older'] as Bucket[])
            .filter((b) => groups.has(b))
            .map((b) => (
              <div key={b} className="mb-3">
                <div className="px-2 pt-1 pb-1 text-[11px] font-medium uppercase tracking-wide text-kumo-subtle">{t(BUCKET_LABEL[b])}</div>
                <ul className="space-y-0.5">
                  {groups.get(b)!.map((c) => {
                    const active = c.id === activeId
                    return (
                      <li key={c.id} className="group relative">
                        <button
                          type="button"
                          onClick={() => onSelect(c.id)}
                          aria-current={active ? 'page' : undefined}
                          className={`flex w-full items-center gap-2 rounded-lg py-2 pr-9 pl-2.5 text-left text-sm transition ${
                            active ? 'bg-kumo-tint font-medium text-kumo-strong' : 'text-kumo-default hover:bg-kumo-tint/60'
                          }`}
                        >
                          {c.id === runningId && <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-kumo-brand" aria-hidden />}
                          <span className="truncate">{c.title || t('pg.newChat')}</span>
                        </button>
                        <Button
                          size="xs"
                          variant="ghost"
                          shape="square"
                          icon={<TrashIcon />}
                          aria-label={t('pg.histDelete')}
                          onClick={() => onDelete(c.id)}
                          className="absolute top-1/2 right-1 -translate-y-1/2 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                        />
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))
        )}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-kumo-hairline p-3">
        <p className="flex items-start gap-1.5 text-xs text-kumo-subtle">
          <LockSimpleIcon size={14} className="mt-px shrink-0" /> {t('pg.histLocal')}
        </p>
        {hasAny && (
          <div className="flex justify-center">
            <ConfirmButton variant="ghost" size="xs" title={t('pg.histClearTitle')} description={t('pg.histClearDesc')} confirmLabel={t('pg.histClear')} onConfirm={onClearAll}>
              {t('pg.histClear')}
            </ConfirmButton>
          </div>
        )}
      </div>
    </div>
  )
}
