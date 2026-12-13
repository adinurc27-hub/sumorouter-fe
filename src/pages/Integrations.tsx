import { Badge, Banner, Button, ClipboardText, Input, LayerCard, LinkButton, Select, Tabs, Text } from '@cloudflare/kumo'
import { ArrowSquareOutIcon, CheckIcon, CopyIcon, InfoIcon, KeyIcon, PlusIcon, ShieldCheckIcon, WarningIcon } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { CodeSample, useApiBase } from '../components/CodeSample'
import { PageHeader } from '../components/ui'
import { useI18n, type MessageKey } from '../i18n'
import type { PublicModel } from '../lib/api'
import { useBranding } from '../lib/branding'
import { KeyDialog } from './Keys'
import { useModels } from './Models'

type Category = 'cli' | 'ide' | 'app'

/** Everything a guide needs, already filled in for this site, model and key. */
interface Ctx {
  site: string
  /** Provider id used inside config files, e.g. "sumo-router". */
  pid: string
  /** Name of the environment variable holding the key. */
  env: string
  /** The pasted key, or a reference to `env` when none was pasted. */
  shellKey: string
  key: string | null
  base: string
  origin: string
  model: PublicModel | undefined
  slug: string
  fastSlug: string
}

type Block =
  | { kind: 'code'; title: MessageKey; params?: Record<string, string>; lang: string; code: string }
  | { kind: 'fields'; title: MessageKey; params?: Record<string, string>; fields: { label: MessageKey; value: string; secret?: boolean }[] }
  | { kind: 'text'; title: MessageKey; params?: Record<string, string> }

interface Integration {
  id: string
  name: string
  category: Category
  protocol: 'anthropic' | 'chat' | 'responses'
  docs: string
  desc: MessageKey
  note?: MessageKey
  blocks: (c: Ctx) => Block[]
}

/** e.g. "Sumo Router" -> SUMO_ROUTER_API_KEY */
const envName = (site: string) => `${site.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'ROUTER'}_API_KEY`
const slugify = (site: string) => site.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'router'
const json = (v: unknown) => JSON.stringify(v, null, 2)
const exportKey = (c: Ctx) => `export ${c.env}="${c.key ?? 'sk-...'}"`

const INTEGRATIONS: Integration[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    category: 'cli',
    protocol: 'anthropic',
    docs: 'https://docs.claude.com/en/docs/claude-code/llm-gateway',
    desc: 'int.claudeDesc',
    blocks: (c): Block[] => [
      { kind: 'code', title: 'int.install', lang: 'bash', code: 'npm install -g @anthropic-ai/claude-code' },
      {
        kind: 'code',
        title: 'int.claudeTry',
        lang: 'bash',
        // Claude Code appends /v1/messages itself, so the base URL is the bare origin.
        code: `${exportKey(c)}
export ANTHROPIC_BASE_URL="${c.origin}"
export ANTHROPIC_AUTH_TOKEN="${c.shellKey}"
export ANTHROPIC_MODEL="${c.slug}"
export ANTHROPIC_DEFAULT_OPUS_MODEL="${c.slug}"
export ANTHROPIC_DEFAULT_SONNET_MODEL="${c.slug}"
export ANTHROPIC_DEFAULT_HAIKU_MODEL="${c.fastSlug}"

claude`,
      },
      {
        kind: 'code',
        title: 'int.claudePersist',
        lang: '~/.claude/settings.json',
        code: json({
          env: {
            ANTHROPIC_BASE_URL: c.origin,
            ANTHROPIC_AUTH_TOKEN: c.key ?? 'sk-...',
            ANTHROPIC_MODEL: c.slug,
            ANTHROPIC_DEFAULT_OPUS_MODEL: c.slug,
            ANTHROPIC_DEFAULT_SONNET_MODEL: c.slug,
            ANTHROPIC_DEFAULT_HAIKU_MODEL: c.fastSlug,
          },
        }),
      },
      { kind: 'text', title: 'int.claudeVerify' },
    ],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    category: 'cli',
    protocol: 'chat',
    docs: 'https://opencode.ai/docs/providers/',
    desc: 'int.opencodeDesc',
    note: 'int.opencodeNote',
    blocks: (c): Block[] => {
      const apiKey = c.key ?? `{env:${c.env}}`
      const models = { [c.slug]: { name: c.model?.name ?? c.slug, ...(c.model?.context_length ? { limit: { context: c.model.context_length, output: 32000 } } : {}) } }
      return [
        { kind: 'code', title: 'int.install', lang: 'bash', code: 'curl -fsSL https://opencode.ai/install | bash' },
        {
          kind: 'code',
          title: 'int.addToFile',
          params: { file: '~/.config/opencode/opencode.json' },
          lang: 'opencode.json',
          code: json({
            $schema: 'https://opencode.ai/config.json',
            providers: {
              [c.pid]: {
                name: c.site,
                env: [c.env],
                package: '@opencode/ai/providers/openai-compatible',
                settings: { baseURL: c.base, apiKey },
                models,
              },
            },
            model: `${c.pid}/${c.slug}`,
          }),
        },
        {
          kind: 'code',
          title: 'int.opencodeLegacy',
          lang: 'opencode.json (1.x)',
          code: json({
            $schema: 'https://opencode.ai/config.json',
            provider: {
              [c.pid]: {
                name: c.site,
                npm: '@ai-sdk/openai-compatible',
                options: { baseURL: c.base, apiKey },
                models,
              },
            },
            model: `${c.pid}/${c.slug}`,
          }),
        },
        { kind: 'code', title: 'int.run', lang: 'bash', code: `${exportKey(c)}\nopencode` },
      ]
    },
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    category: 'cli',
    protocol: 'responses',
    docs: 'https://developers.openai.com/codex/config-reference',
    desc: 'int.codexDesc',
    blocks: (c): Block[] => [
      { kind: 'code', title: 'int.install', lang: 'bash', code: 'npm install -g @openai/codex' },
      {
        kind: 'code',
        title: 'int.addToFile',
        params: { file: '~/.codex/config.toml' },
        lang: '~/.codex/config.toml',
        code: `model = "${c.slug}"
model_provider = "${c.pid}"

[model_providers.${c.pid}]
name = "${c.site}"
base_url = "${c.base}"
env_key = "${c.env}"
wire_api = "responses"`,
      },
      { kind: 'code', title: 'int.run', lang: 'bash', code: `${exportKey(c)}\ncodex` },
    ],
  },
  {
    id: 'hermes',
    name: 'Hermes Agent',
    category: 'cli',
    protocol: 'chat',
    docs: 'https://hermesagent.com/docs/integrations/providers',
    desc: 'int.hermesDesc',
    blocks: (c): Block[] => [
      { kind: 'code', title: 'int.install', lang: 'bash', code: 'curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash' },
      {
        kind: 'code',
        title: 'int.addToFile',
        params: { file: '~/.hermes/config.yaml' },
        lang: '~/.hermes/config.yaml',
        code: `model:
  default: ${c.slug}
  provider: custom
  base_url: ${c.base}
  api_key: ${c.key ?? 'sk-...'}`,
      },
      { kind: 'text', title: 'int.hermesWizard' },
      { kind: 'code', title: 'int.run', lang: 'bash', code: 'hermes' },
    ],
  },
  {
    id: 'aider',
    name: 'Aider',
    category: 'cli',
    protocol: 'chat',
    docs: 'https://aider.chat/docs/llms/openai-compat.html',
    desc: 'int.aiderDesc',
    blocks: (c): Block[] => [
      { kind: 'code', title: 'int.install', lang: 'bash', code: 'python -m pip install aider-install && aider-install' },
      {
        kind: 'code',
        title: 'int.run',
        lang: 'bash',
        code: `${exportKey(c)}
export OPENAI_API_BASE="${c.base}"
export OPENAI_API_KEY="${c.shellKey}"

aider --model openai/${c.slug} --weak-model openai/${c.fastSlug}`,
      },
    ],
  },
  ...(['cline', 'roo', 'kilo'] as const).map(
    (id): Integration => ({
      id,
      name: { cline: 'Cline', roo: 'Roo Code', kilo: 'Kilo Code' }[id],
      category: 'ide',
      protocol: 'chat',
      docs: {
        cline: 'https://docs.cline.bot/provider-config/openai-compatible',
        roo: 'https://docs.roocode.com/providers/openai-compatible',
        kilo: 'https://kilo.ai/docs/providers/openai-compatible',
      }[id],
      desc: 'int.vscodeExtDesc',
      blocks: (c): Block[] => [
        { kind: 'text', title: 'int.vscodeOpen', params: { name: { cline: 'Cline', roo: 'Roo Code', kilo: 'Kilo Code' }[id] } },
        {
          kind: 'fields',
          title: 'int.fillFields',
          params: { provider: 'OpenAI Compatible' },
          fields: [
            { label: 'int.fBaseUrl', value: c.base },
            { label: 'int.fApiKey', value: c.key ?? 'sk-...', secret: true },
            { label: 'int.fModelId', value: c.slug },
          ],
        },
      ],
    }),
  ),
  {
    id: 'cursor',
    name: 'Cursor',
    category: 'ide',
    protocol: 'chat',
    docs: 'https://docs.cursor.com/settings/api-keys',
    desc: 'int.cursorDesc',
    note: 'int.cursorNote',
    blocks: (c): Block[] => [
      { kind: 'text', title: 'int.cursorOpen' },
      {
        kind: 'fields',
        title: 'int.fillFields',
        params: { provider: 'OpenAI API Key' },
        fields: [
          { label: 'int.fApiKey', value: c.key ?? 'sk-...', secret: true },
          { label: 'int.fOverrideUrl', value: c.base },
          { label: 'int.fModelId', value: c.slug },
        ],
      },
      { kind: 'text', title: 'int.cursorVerify' },
    ],
  },
  {
    id: 'continue',
    name: 'Continue',
    category: 'ide',
    protocol: 'chat',
    docs: 'https://docs.continue.dev/customize/model-providers/top-level/openai',
    desc: 'int.continueDesc',
    blocks: (c): Block[] => [
      {
        kind: 'code',
        title: 'int.addToFile',
        params: { file: '~/.continue/config.yaml' },
        lang: '~/.continue/config.yaml',
        code: `name: ${c.site}
version: 1.0.0
schema: v1
models:
  - name: ${c.model?.name ?? c.slug}
    provider: openai
    model: ${c.slug}
    apiBase: ${c.base}
    apiKey: ${c.key ?? 'sk-...'}
    roles: [chat, edit, apply]
  - name: ${c.fastSlug} (autocomplete)
    provider: openai
    model: ${c.fastSlug}
    apiBase: ${c.base}
    apiKey: ${c.key ?? 'sk-...'}
    roles: [autocomplete]`,
      },
    ],
  },
  {
    id: 'zed',
    name: 'Zed',
    category: 'ide',
    protocol: 'chat',
    docs: 'https://zed.dev/docs/ai/llm-providers#openai-api-compatible',
    desc: 'int.zedDesc',
    blocks: (c): Block[] => [
      {
        kind: 'code',
        title: 'int.addToFile',
        params: { file: '~/.config/zed/settings.json' },
        lang: 'settings.json',
        code: json({
          language_models: {
            openai_compatible: {
              [c.site]: {
                api_url: c.base,
                available_models: [
                  {
                    name: c.slug,
                    display_name: c.model?.name ?? c.slug,
                    max_tokens: c.model?.context_length || 128000,
                    capabilities: { tools: true, images: !!c.model?.supports_vision, parallel_tool_calls: false, prompt_cache_key: false },
                  },
                ],
              },
            },
          },
        }),
      },
      { kind: 'text', title: 'int.zedKey', params: { site: c.site } },
    ],
  },
  {
    id: 't3code',
    name: 'T3 Code',
    category: 'ide',
    protocol: 'anthropic',
    docs: 'https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-claude.md#openrouter-and-local-routers',
    desc: 'int.t3Desc',
    blocks: (c): Block[] => [
      { kind: 'code', title: 'int.install', lang: 'bash', code: 'curl -fsSL https://t3.codes/install.sh | sh' },
      { kind: 'text', title: 'int.t3Open', params: { dir: `~/.claude_${c.pid.replace(/-/g, '_')}` } },
      {
        kind: 'code',
        title: 'int.t3Env',
        lang: 'env',
        // Claude Code appends /v1/messages itself, so the base URL is the bare origin.
        code: `ANTHROPIC_BASE_URL=${c.origin}
ANTHROPIC_AUTH_TOKEN=${c.key ?? 'sk-...'}
ANTHROPIC_API_KEY=`,
      },
      { kind: 'text', title: 'int.t3Model', params: { model: c.slug } },
      { kind: 'text', title: 'int.t3Codex' },
    ],
  },
  {
    id: 'openclaw',
    name: 'OpenClaw',
    category: 'app',
    protocol: 'chat',
    docs: 'https://docs.openclaw.ai/concepts/model-providers/custom-providers',
    desc: 'int.openclawDesc',
    note: 'int.openclawNote',
    blocks: (c): Block[] => [
      { kind: 'code', title: 'int.install', lang: 'bash', code: 'curl -fsSL https://openclaw.ai/install.sh | bash\nopenclaw onboard --install-daemon' },
      {
        kind: 'code',
        title: 'int.addToFile',
        params: { file: '~/.openclaw/openclaw.json' },
        lang: '~/.openclaw/openclaw.json',
        code: json({
          agents: { defaults: { model: { primary: `${c.pid}/${c.slug}` } } },
          models: {
            mode: 'merge',
            providers: {
              [c.pid]: {
                baseUrl: c.base,
                apiKey: c.key ?? `\${${c.env}}`,
                api: 'openai-completions',
                models: [{ id: c.slug, name: c.model?.name ?? c.slug }],
              },
            },
          },
        }),
      },
    ],
  },
  {
    id: 'openbot',
    name: 'OpenBot',
    category: 'app',
    protocol: 'chat',
    docs: 'https://github.com/nightly-labs/openbot#readme',
    desc: 'int.openbotDesc',
    blocks: (c): Block[] => [
      { kind: 'text', title: 'int.openbotOpen' },
      {
        kind: 'fields',
        title: 'int.fillFields',
        params: { provider: 'Custom provider' },
        fields: [
          { label: 'int.fProviderId', value: c.pid },
          { label: 'int.fName', value: c.site },
          { label: 'int.fBaseUrl', value: c.base },
          { label: 'int.fApiKey', value: c.key ?? 'sk-...', secret: true },
          { label: 'int.fModelId', value: c.slug },
        ],
      },
      { kind: 'text', title: 'int.openbotPick' },
    ],
  },
  // Seira shares OpenMausBot's settings screens, so one guide fits both.
  ...([
    { id: 'openmausbot', name: 'OpenMausBot', desc: 'int.openmausbotDesc', docs: 'https://docs.openmausbot.com/docs/providers/model-providers', url: 'mausbot.com', cmd: 'npx openmausbot' },
    { id: 'seira', name: 'Seira', desc: 'int.seiraDesc', docs: 'https://docs.seira.bot/docs/providers/model-providers', url: 'seira.bot', cmd: 'npx @seira-bot/seira setup' },
  ] as const).map(
    (p): Integration => ({
      id: p.id,
      name: p.name,
      category: 'app',
      protocol: 'chat',
      docs: p.docs,
      desc: p.desc,
      note: 'int.mausNote',
      blocks: (c): Block[] => [
        { kind: 'text', title: 'int.mausInstall', params: { url: p.url, cmd: p.cmd } },
        {
          kind: 'fields',
          title: 'int.mausOpen',
          fields: [
            { label: 'int.fCompatKey', value: c.key ?? 'sk-...', secret: true },
            { label: 'int.fCompatUrl', value: c.base },
          ],
        },
        { kind: 'text', title: 'int.mausPick', params: { model: c.slug } },
      ],
    }),
  ),
  {
    id: 'openwebui',
    name: 'Open WebUI',
    category: 'app',
    protocol: 'chat',
    docs: 'https://docs.openwebui.com/getting-started/quick-start/starting-with-openai-compatible',
    desc: 'int.openwebuiDesc',
    blocks: (c): Block[] => [
      { kind: 'text', title: 'int.openwebuiOpen' },
      {
        kind: 'fields',
        title: 'int.fillFields',
        params: { provider: 'OpenAI API' },
        fields: [
          { label: 'int.fBaseUrl', value: c.base },
          { label: 'int.fApiKey', value: c.key ?? 'sk-...', secret: true },
        ],
      },
      { kind: 'code', title: 'int.openwebuiDocker', lang: 'bash', code: `docker run -d -p 3000:8080 \\
  -e OPENAI_API_BASE_URL="${c.base}" \\
  -e OPENAI_API_KEY="${c.shellKey}" \\
  -v open-webui:/app/backend/data \\
  --name open-webui ghcr.io/open-webui/open-webui:main` },
    ],
  },
  {
    id: 'n8n',
    name: 'n8n',
    category: 'app',
    protocol: 'chat',
    docs: 'https://docs.n8n.io/integrations/builtin/credentials/openai/',
    desc: 'int.n8nDesc',
    blocks: (c): Block[] => [
      { kind: 'text', title: 'int.n8nOpen' },
      {
        kind: 'fields',
        title: 'int.fillFields',
        params: { provider: 'OpenAI' },
        fields: [
          { label: 'int.fApiKey', value: c.key ?? 'sk-...', secret: true },
          { label: 'int.fBaseUrl', value: c.base },
          { label: 'int.fModelId', value: c.slug },
        ],
      },
    ],
  },
]

const CATEGORIES: { value: 'all' | Category; label: MessageKey }[] = [
  { value: 'all', label: 'int.catAll' },
  { value: 'cli', label: 'int.catCli' },
  { value: 'ide', label: 'int.catIde' },
  { value: 'app', label: 'int.catApp' },
]

const PROTOCOL: Record<Integration['protocol'], string> = {
  anthropic: '/v1/messages',
  chat: '/v1/chat/completions',
  responses: '/v1/responses',
}

/** Bundled brand logos. SVGs are inlined so one-colour marks follow the theme
 * (currentColor); the coloured ones keep their own fills. */
const SVG_LOGOS = import.meta.glob<string>('../assets/integrations/*.svg', { query: '?raw', import: 'default', eager: true })
const PNG_LOGOS = import.meta.glob<string>('../assets/integrations/*.png', { import: 'default', eager: true })
const logoFor = (id: string) => {
  const svg = SVG_LOGOS[`../assets/integrations/${id}.svg`]
  return svg ? { svg } : { png: PNG_LOGOS[`../assets/integrations/${id}.png`] }
}

function Logo({ id, size = 'md' }: { id: string; size?: 'md' | 'lg' }) {
  const logo = logoFor(id)
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-kumo-hairline bg-kumo-base text-kumo-strong ${size === 'lg' ? 'size-11' : 'size-9'}`}
      aria-hidden
    >
      {logo.svg ? (
        <span
          className={`${size === 'lg' ? 'size-6' : 'size-5'} [&>svg]:size-full [&>svg]:fill-current`}
          // Trusted: bundled files from src/assets, not user input.
          dangerouslySetInnerHTML={{ __html: logo.svg }}
        />
      ) : (
        logo.png && <img src={logo.png} alt="" className="size-full object-cover" />
      )}
    </span>
  )
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="primary"
      size="sm"
      icon={copied ? <CheckIcon /> : <CopyIcon />}
      onClick={() =>
        navigator.clipboard.writeText(text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }
    >
      {copied ? t('common.copied') : label}
    </Button>
  )
}

function Section({ n, title, children }: { n: number; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-kumo-line text-xs font-semibold text-kumo-strong">{n}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="text-sm font-medium text-kumo-strong">{title}</div>
        {children}
      </div>
    </li>
  )
}

/** The text a "Copy setup" click puts on the clipboard: the main config, ready to paste. */
function primaryCopy(blocks: Block[]): string | null {
  const code = blocks.filter((b): b is Extract<Block, { kind: 'code' }> => b.kind === 'code')
  // Skip the install line when there is a config to copy.
  const main = code.find((b) => b.title !== 'int.install') ?? code[0]
  // Form-based tools copy field by field instead.
  return main?.code ?? null
}

export default function Integrations() {
  const { t } = useI18n()
  const { site_name } = useBranding()
  const { origin, base } = useApiBase()
  const { data: allModels = [] } = useModels()
  // Embedding models cannot drive a chat client.
  const models = allModels.filter((m) => m.mode === 'chat')
  const [cat, setCat] = useState<'all' | Category>('all')
  const [selected, setSelected] = useState(INTEGRATIONS[0].id)
  const [pickedModel, setPickedModel] = useState<string | null>(null)
  // Only kept in memory to fill in the snippets; never sent or stored.
  const [key, setKey] = useState('')

  const byPrice = [...models].sort((a, b) => a.prompt_price_nano + a.completion_price_nano - (b.prompt_price_nano + b.completion_price_nano))
  // Coding agents need a strong model: prefer a Sonnet-class or frontier model, else the first listed.
  const preferred = models.find((m) => /claude.*sonnet|sonnet/i.test(m.slug)) ?? models.find((m) => /gpt-5|coder|kimi|glm|deepseek/i.test(m.slug)) ?? models[0]
  const slug = pickedModel ?? preferred?.slug ?? 'claude-sonnet-4-5'
  const fastSlug = byPrice[0]?.slug ?? slug
  const env = envName(site_name)
  const trimmed = key.trim()
  const ctx: Ctx = {
    site: site_name || 'Router',
    pid: slugify(site_name),
    env,
    key: trimmed || null,
    shellKey: trimmed || `$${env}`,
    base,
    origin,
    model: models.find((m) => m.slug === slug),
    slug,
    fastSlug,
  }

  const list = INTEGRATIONS.filter((i) => cat === 'all' || i.category === cat)
  const active = INTEGRATIONS.find((i) => i.id === selected) ?? INTEGRATIONS[0]
  const blocks = active.blocks(ctx)
  const setup = primaryCopy(blocks)

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t('nav.integrations')} description={t('int.subtitle', { site: ctx.site })} />

      {/* Shared inputs: every guide below is filled in from these. */}
      <LayerCard className="mb-6 rounded-2xl border border-brand/15">
        <LayerCard.Primary className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div className="space-y-1.5">
            <Input
              label={t('int.keyLabel')}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={t('int.keyPlaceholder', { env })}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </div>
          {models.length > 0 ? (
            <Select
              label={t('qs.model')}
              className="w-full"
              value={slug}
              onValueChange={(v) => setPickedModel(v as string)}
              items={Object.fromEntries(models.map((m) => [m.slug, m.name]))}
            />
          ) : (
            <div />
          )}
          <KeyDialog trigger={<Button variant="secondary" icon={<PlusIcon />}>{t('keys.create')}</Button>} />
          <div className="flex items-start gap-1.5 text-xs text-kumo-subtle md:col-span-3">
            <ShieldCheckIcon size={14} className="mt-px shrink-0" />
            {t('int.keyPrivacy', { env })}
          </div>
        </LayerCard.Primary>
      </LayerCard>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Tool picker */}
        <div className="space-y-3">
          <Tabs variant="segmented" value={cat} onValueChange={(v) => setCat(v as typeof cat)} tabs={CATEGORIES.map((c) => ({ value: c.value, label: t(c.label) }))} />
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
            {list.map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => setSelected(i.id)}
                  aria-pressed={i.id === active.id}
                  className={`flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition ${
                    i.id === active.id ? 'border-kumo-brand bg-kumo-tint/60' : 'border-kumo-line bg-kumo-base hover:border-kumo-brand/40 hover:bg-kumo-tint/30'
                  }`}
                >
                  <Logo id={i.id} />
                  <span className="min-w-0">
                    <span className="block font-medium text-kumo-strong">{i.name}</span>
                    <span className="block truncate text-xs text-kumo-subtle">{t(`int.cat${i.category === 'cli' ? 'Cli' : i.category === 'ide' ? 'Ide' : 'App'}`)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Guide */}
        <LayerCard className="rounded-2xl"><LayerCard.Primary className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <Logo id={active.id} size="lg" />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Text variant="heading" as="h2">{active.name}</Text>
                    <Badge variant="outline">{PROTOCOL[active.protocol]}</Badge>
                  </div>
                  <Text variant="secondary" size="sm">{t(active.desc)}</Text>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <LinkButton href={active.docs} target="_blank" rel="noreferrer" variant="ghost" size="sm" icon={<ArrowSquareOutIcon />}>
                  {t('int.docs')}
                </LinkButton>
                {setup && <CopyButton key={active.id} text={setup} label={t('int.copySetup')} />}
              </div>
            </div>

            {!ctx.key && (
              <Banner icon={<KeyIcon />} title={t('int.noKeyTitle', { env })} description={t('int.noKeyBody', { env })} />
            )}

            <ol className="space-y-5">
              {blocks.map((b, idx) => (
                <Section key={idx} n={idx + 1} title={t(b.title, b.params)}>
                  {b.kind === 'code' && <CodeSample lang={b.lang} code={b.code} />}
                  {b.kind === 'fields' && (
                    <div className="max-w-xl space-y-2.5">
                      {b.fields.map((f) => (
                        <div key={f.label} className="space-y-1">
                          <Text size="xs" variant="secondary">{t(f.label)}</Text>
                          <ClipboardText text={f.value} size="sm" />
                        </div>
                      ))}
                    </div>
                  )}
                </Section>
              ))}
            </ol>

            {active.note && (
              <div className="flex gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-kumo-subtle">
                <WarningIcon size={16} className="mt-0.5 shrink-0" />
                {t(active.note)}
              </div>
            )}
            <div className="flex gap-2 text-xs text-kumo-subtle">
              <InfoIcon size={14} className="mt-px shrink-0" />
              {t('int.modelHint')}
            </div>
          </LayerCard.Primary>
        </LayerCard>
      </div>
    </div>
  )
}
