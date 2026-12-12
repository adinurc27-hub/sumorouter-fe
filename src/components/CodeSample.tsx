import { CodeHighlighted, normalizeLanguage } from '@cloudflare/kumo/code'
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

const ALIASES: Record<string, string> = {
  curl: 'bash',
  claude: 'bash',
  shell: 'bash',
  sh: 'bash',
  ts: 'typescript',
  js: 'javascript',
  py: 'python',
  yml: 'yaml',
  md: 'markdown',
}

const BY_EXTENSION: Record<string, string> = {
  ts: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  py: 'python',
  json: 'json',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  hcl: 'hcl',
  sh: 'bash',
  md: 'markdown',
}

const DEFAULT_FILENAME: Record<string, string> = {
  typescript: 'chat.ts',
  tsx: 'chat.tsx',
  javascript: 'chat.js',
  bash: 'terminal',
  python: 'main.py',
  json: 'config.json',
  yaml: 'config.yaml',
  toml: 'config.toml',
  hcl: 'config.hcl',
  markdown: 'notes.md',
  text: 'code.txt',
}

const LABELS: Record<string, string> = {
  typescript: 'TypeScript',
  tsx: 'TSX',
  javascript: 'JavaScript',
  bash: 'Bash',
  python: 'Python',
  json: 'JSON',
  yaml: 'YAML',
  toml: 'TOML',
  hcl: 'HCL',
  markdown: 'Markdown',
  text: 'Text',
}

/** Work out the language, the title in the header and the badge from either a language or a file name. */
function describe(lang?: string, filename?: string) {
  const raw = (lang ?? '').trim()
  const looksLikeFile = !!raw && (/[\\/]/.test(raw) || (raw.includes('.') && !normalizeLanguage(raw)))
  const file = filename || (looksLikeFile ? raw : DEFAULT_FILENAME[normalizeLanguage(raw) ?? 'text'] ?? 'code.txt')
  const extension = file.split('.').pop()?.toLowerCase() ?? ''
  const canonical = looksLikeFile
    ? BY_EXTENSION[extension] ?? normalizeLanguage(raw) ?? 'text'
    : normalizeLanguage(raw) ?? ALIASES[raw.toLowerCase()] ?? 'text'
  return {
    file,
    lang: canonical,
    label: LABELS[canonical] ?? (raw ? raw.toUpperCase() : 'Text'),
  }
}

/** Dark code panel with a filename, language badge, line numbers and a copy button. */
export function CodeSample({ code, lang, filename }: { code: string; lang?: string; filename?: string }) {
  const [copied, setCopied] = useState(false)
  const { t } = useI18n()
  const meta = describe(lang, filename)

  const copy = () =>
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })

  return (
    <div
      data-mode="dark"
      className="code-sample group relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0f] shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
    >
      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <span className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="ml-2 min-w-0 truncate font-mono text-xs text-neutral-400">{meta.file}</span>
        <span className="ml-auto hidden shrink-0 rounded-md bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-neutral-400 sm:inline">
          {meta.label}
        </span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-neutral-400 transition hover:bg-white/10 hover:text-white"
          aria-label={t(copied ? 'common.copied' : 'common.copyCode')}
        >
          {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          <span className="hidden sm:inline">{t(copied ? 'common.copied' : 'common.copy')}</span>
        </button>
      </div>
      <div className="px-4 py-4">
        <CodeHighlighted
          code={code}
          lang={meta.lang}
          variant="plain"
          showLineNumbers
          showCopyButton={false}
          className="text-[13px]"
        />
      </div>
    </div>
  )
}
