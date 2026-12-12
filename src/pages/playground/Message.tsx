import { Badge, Banner, Button, Loader, Tooltip } from '@cloudflare/kumo'
import { ArrowClockwiseIcon, BrainIcon, CaretRightIcon, CheckIcon, CopyIcon, FilePdfIcon, FileTextIcon, WarningIcon } from '@phosphor-icons/react'
import { memo, useEffect, useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { cacheHitPercent, formatIdrEstimate, formatNumber } from '../../lib/format'
import { Markdown } from './Markdown'
import { loadAttachmentData } from './attachments'
import type { Attachment, Msg, Stats } from './types'

/** Benchmarks need sub-cent precision. */
export const formatCost = (usd: number) => `$${usd.toFixed(6)}`

function IconAction({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return <Tooltip content={label} render={<Button size="xs" variant="ghost" shape="square" aria-label={label} icon={icon} onClick={onClick} />} />
}

function CopyAction({ text }: { text: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  return (
    <IconAction
      label={t(copied ? 'pg.copied' : 'pg.copy')}
      icon={copied ? <CheckIcon /> : <CopyIcon />}
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }
    />
  )
}

/** Full numbers for one reply, shown in the stats tooltip. */
function StatsDetail({ stats, rate }: { stats: Stats; rate?: number }) {
  const { t } = useI18n()
  const rows: [string, string][] = [
    [t('pg.statIn'), formatNumber(stats.promptTokens)],
    [t('pg.statOut'), formatNumber(stats.completionTokens)],
    [t('pg.statCached'), `${formatNumber(stats.cachedTokens)} (${cacheHitPercent(stats.cachedTokens, stats.promptTokens).toFixed(0)}%)`],
    [t('pg.statTtft'), stats.ttftMs == null ? '—' : `${formatNumber(Math.round(stats.ttftMs))} ms`],
    [t('pg.statTps'), stats.tps == null ? '—' : stats.tps.toFixed(1)],
    [t('pg.statTotal'), `${(stats.totalMs / 1000).toFixed(2)} s`],
    [t('pg.statCost'), stats.cost == null ? '—' : `${formatCost(stats.cost)}${rate ? ` ${formatIdrEstimate(stats.cost, rate)}` : ''}`],
  ]
  return (
    <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 font-mono text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="opacity-70">{k}</dt>
          <dd className="text-right">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** One-line summary like `1,000 in (89% cached) · 2,000 out · $0.006032 · 42.0 TPS`; the tooltip has everything. */
function StatsLine({ stats, rate }: { stats: Stats; rate?: number }) {
  const cache = cacheHitPercent(stats.cachedTokens, stats.promptTokens)
  const parts = [
    `${formatNumber(stats.promptTokens)} in (${cache.toFixed(0)}% cached)`,
    `${formatNumber(stats.completionTokens)} out`,
    stats.cost != null ? formatCost(stats.cost) : null,
    stats.tps != null ? `${stats.tps.toFixed(1)} TPS` : null,
  ].filter(Boolean)
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <Tooltip
        content={<StatsDetail stats={stats} rate={rate} />}
        render={<span className="cursor-default truncate font-mono text-xs text-kumo-subtle">{parts.join(' · ')}</span>}
      />
    </div>
  )
}

/** Collapsible thinking text; open while the model is still thinking. */
function Thinking({ msg }: { msg: Msg }) {
  const { t } = useI18n()
  const thinking = !!msg.pending && !msg.content
  const [open, setOpen] = useState<boolean | null>(null)
  const expanded = open ?? thinking
  const secs = msg.reasoningMs != null ? Math.max(1, Math.round(msg.reasoningMs / 1000)) : null
  return (
    <div className="rounded-xl border border-kumo-hairline">
      <button
        type="button"
        onClick={() => setOpen(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-kumo-subtle hover:text-kumo-default"
      >
        <BrainIcon size={16} className={thinking ? 'animate-pulse text-kumo-brand' : undefined} />
        <span className="flex-1">{thinking ? t('pg.thinkingNow') : secs != null ? t('pg.thoughtFor', { s: secs }) : t('pg.thoughts')}</span>
        <CaretRightIcon size={14} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>
      {expanded && (
        <div className="max-h-72 overflow-y-auto border-t border-kumo-hairline px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap text-kumo-subtle">
          {msg.reasoning}
        </div>
      )}
    </div>
  )
}

/** Images and files sent with a user message; image data is read back from IndexedDB. */
function SentAttachments({ attachments }: { attachments: Attachment[] }) {
  const [data, setData] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    let live = true
    loadAttachmentData(attachments.filter((a) => a.kind === 'image').map((a) => a.id)).then((d) => live && setData(d))
    return () => {
      live = false
    }
  }, [attachments])
  return (
    <div className="flex max-w-[85%] flex-wrap justify-end gap-2">
      {attachments.map((a) =>
        a.kind === 'image' && data.get(a.id) ? (
          <img key={a.id} src={data.get(a.id)} alt={a.name} className="max-h-48 max-w-full rounded-2xl border border-kumo-hairline object-contain" />
        ) : (
          <span key={a.id} className="inline-flex max-w-60 items-center gap-1.5 rounded-xl border border-kumo-hairline px-2.5 py-1.5 text-xs text-kumo-default">
            {a.kind === 'pdf' ? <FilePdfIcon size={16} className="shrink-0 text-kumo-danger" /> : <FileTextIcon size={16} className="shrink-0" />}
            <span className="truncate">{a.name}</span>
          </span>
        ),
      )}
    </div>
  )
}

export const MessageView = memo(function MessageView({ msg, onRegenerate, rate }: {
  msg: Msg
  /** Only set on the last assistant message. */
  onRegenerate?: () => void
  /** IDR per USD, for the cost estimate in the tooltip. */
  rate?: number
}) {
  const { t } = useI18n()

  if (msg.role === 'user') {
    return (
      <div className="group flex flex-col items-end gap-1">
        {msg.attachments?.length ? <SentAttachments attachments={msg.attachments} /> : null}
        {msg.content && (
          <div className="max-w-[85%] rounded-3xl bg-kumo-tint px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-kumo-strong">
            {msg.content}
          </div>
        )}
        <div className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <CopyAction text={msg.content} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {msg.reasoning && <Thinking msg={msg} />}
      {msg.error ? (
        <Banner variant="error" icon={<WarningIcon weight="fill" />} description={msg.error} />
      ) : msg.pending && !msg.content ? (
        !msg.reasoning && 
<div className="flex h-7 items-center"><Loader size="sm" /></div>
      ) : (
        <Markdown text={msg.content} />
      )}
      {msg.stopped && <Badge variant="neutral">{t('pg.stopped')}</Badge>}
      {!msg.pending && (
        <div className="flex flex-wrap items-center gap-1">
          {msg.content && <CopyAction text={msg.content} />}
          {onRegenerate && <IconAction label={t('pg.regenerate')} icon={<ArrowClockwiseIcon />} onClick={onRegenerate} />}
          {msg.stats && (
            <div className="ml-1 min-w-0">
              <StatsLine stats={msg.stats} rate={rate} />
            </div>
          )}
        </div>
      )}
    </div>
  )
})
