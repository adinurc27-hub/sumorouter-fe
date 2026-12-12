import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useI18n } from '../i18n'
import { useBranding } from '../lib/branding'

/**
 * Where clients reach the AI API: the Site URL from branding (or this origin)
 * plus `/v1`. Anthropic clients such as Claude Code take the origin only.
 */
export function useApiBase() {
  const { site_url } = useBranding()
  const origin = (site_url || window.location.origin).replace(/\/+$/, '')
  return { origin, base: `${origin}/v1` }
}

/** Dark code panel with a copy button and an optional language label. */
export function CodeSample({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false)
  const { t } = useI18n()
  const copy = () =>
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  return (
    <div className="group relative overflow-hidden rounded-lg border border-kumo-line bg-neutral-950">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="font-mono text-xs text-neutral-400">{lang}</span>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-neutral-400 hover:bg-white/10 hover:text-white"
          aria-label={t('common.copyCode')}
        >
          {copied ? <CheckIcon /> : <CopyIcon />} {t(copied ? 'common.copied' : 'common.copy')}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-neutral-100">
        <code>{code}</code>
      </pre>
    </div>
  )
}
