import { LayerCard, Text } from '@cloudflare/kumo'
import type { ReactNode } from 'react'
import { CodeSample, useApiBase } from '../components/CodeSample'
import { PageHeader } from '../components/ui'
import { useI18n } from '../i18n'

interface Field {
  name: string
  type: string
  desc: string
}

interface Endpoint {
  id: string
  method: 'GET' | 'POST'
  path: string
  title: string
  summary: string
  compat: string
  fields?: Field[]
  example: (base: string, origin: string) => string
  response?: string
  notes?: string[]
}

const ENDPOINTS: Endpoint[] = [
  {
    id: 'chat',
    method: 'POST',
    path: '/chat/completions',
    title: 'Chat Completions',
    summary: 'Generate a reply from a list of messages. Supports streaming, tools, JSON output, images (vision models) and thinking (reasoning models).',
    compat: 'OpenAI Chat Completions',
    fields: [
      { name: 'model', type: 'string', desc: 'Model ID from GET /models.' },
      { name: 'messages', type: 'array', desc: 'system / user / assistant / tool messages. User content can mix text and image_url parts.' },
      { name: 'stream', type: 'boolean', desc: 'Send server-sent events. Usage (with cost) arrives in the last chunk.' },
      { name: 'max_tokens / max_completion_tokens', type: 'integer', desc: 'Output limit. Lowered automatically if your credit cannot cover it.' },
      { name: 'temperature, top_p, stop, seed, n', type: '', desc: 'Sampling options, passed to the model when it supports them.' },
      { name: 'tools, tool_choice, parallel_tool_calls', type: '', desc: 'Function calling.' },
      { name: 'response_format', type: 'object', desc: '{"type":"json_object"} or a json_schema.' },
      { name: 'reasoning_effort', type: 'string', desc: 'low, medium or high on models that support thinking.' },
    ],
    example: (base) => `curl ${base}/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-5-mini",
    "messages": [{"role": "user", "content": "Halo!"}]
  }'`,
    response: `{
  "id": "chatcmpl-…",
  "model": "gpt-5-mini",
  "choices": [{ "index": 0, "message": { "role": "assistant", "content": "Halo! Ada yang bisa dibantu?" }, "finish_reason": "stop" }],
  "usage": { "prompt_tokens": 9, "completion_tokens": 12, "total_tokens": 21, "cost": 0.0000315 }
}`,
  },
  {
    id: 'responses',
    method: 'POST',
    path: '/responses',
    title: 'Responses',
    summary: "OpenAI's newer generation API: a string or list of input items, instructions, tools and structured output.",
    compat: 'OpenAI Responses',
    fields: [
      { name: 'model', type: 'string', desc: 'Model ID.' },
      { name: 'input', type: 'string | array', desc: 'Text, or items with input_text / input_image parts.' },
      { name: 'instructions', type: 'string', desc: 'System-level guidance.' },
      { name: 'max_output_tokens', type: 'integer', desc: 'Output limit.' },
      { name: 'reasoning', type: 'object', desc: '{"effort": "low"} on reasoning models.' },
      { name: 'stream', type: 'boolean', desc: 'Server-sent events ending with response.completed.' },
    ],
    example: (base) => `curl ${base}/responses \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "gpt-5-mini", "input": "Write a haiku about Jakarta."}'`,
    notes: [
      'Every chat model works here. Models whose provider has no Responses API (some DeepSeek and GLM variants) are served through Chat Completions automatically, including streaming and tools.',
      'Requests are stateless: previous_response_id is not supported, send the conversation instead.',
    ],
  },
  {
    id: 'messages',
    method: 'POST',
    path: '/messages',
    title: 'Messages (Anthropic)',
    summary: 'The Anthropic Messages API, for Anthropic SDKs and Claude Code. Works with every chat model, not only Claude: requests are translated, including streaming, tools, images and thinking.',
    compat: 'Anthropic Messages',
    fields: [
      { name: 'model', type: 'string', desc: 'Any chat model ID. Dated Claude names (claude-haiku-4-5-20251001) map to the catalog name.' },
      { name: 'max_tokens', type: 'integer', desc: 'Required by Anthropic SDKs.' },
      { name: 'system', type: 'string | array', desc: 'System prompt; cache_control is kept for Claude models.' },
      { name: 'messages', type: 'array', desc: 'Text, image, document, tool_use and tool_result blocks.' },
      { name: 'tools, tool_choice', type: '', desc: 'Client tools with input_schema.' },
      { name: 'thinking', type: 'object', desc: '{"type":"enabled","budget_tokens":N} on reasoning models.' },
    ],
    example: (_base, origin) => `curl ${origin}/v1/messages \\
  -H "x-api-key: $API_KEY" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "claude-haiku-4-5", "max_tokens": 512, "messages": [{"role": "user", "content": "Halo!"}]}'

# Claude Code
export ANTHROPIC_BASE_URL="${origin}"
export ANTHROPIC_AUTH_TOKEN="$API_KEY"
export ANTHROPIC_MODEL="claude-sonnet-5"
claude`,
    notes: ['POST /messages/count_tokens returns an estimate and is free.', 'Errors use the Anthropic shape: {"type":"error","error":{"type":…,"message":…}}.'],
  },
  {
    id: 'embeddings',
    method: 'POST',
    path: '/embeddings',
    title: 'Embeddings',
    summary: 'Turn text into vectors for search, clustering and RAG. Only embedding models work here.',
    compat: 'OpenAI Embeddings',
    fields: [
      { name: 'model', type: 'string', desc: 'An embedding model, e.g. text-embedding-3-small or gemini/gemini-embedding-001.' },
      { name: 'input', type: 'string | array', desc: 'One text or a list of texts.' },
      { name: 'dimensions', type: 'integer', desc: 'Shorter vectors, where the model supports it.' },
    ],
    example: (base) => `curl ${base}/embeddings \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "text-embedding-3-small", "input": ["hello", "world"]}'`,
    response: `{ "object": "list", "data": [{ "index": 0, "embedding": [0.0123, …] }, …], "usage": { "prompt_tokens": 2, "total_tokens": 2, "cost": 0.00000004 } }`,
  },
  {
    id: 'decisions',
    method: 'POST',
    path: '/decisions',
    title: 'Decisions',
    summary: 'Ask a decision model (e.g. jev) typed questions about an input and get probabilities back instead of text: yes/no (predicate), a pick from a list (choice) or a level (score). Ideal for routing, triage and guardrails.',
    compat: 'OpenAI Decisions (LiteLLM)',
    fields: [
      { name: 'model', type: 'string', desc: 'A decision model such as jev-1.13.0.' },
      { name: 'input', type: 'string | array', desc: 'The text to judge, or messages with input_text parts.' },
      { name: 'questions', type: 'array', desc: '1–128 questions: predicate, choice (choices), score (levels). Answers come back in the same order.' },
    ],
    example: (base) => `curl ${base}/decisions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "jev-1.13.0",
    "input": "Customer: I was charged twice for order #4411, please refund one today.",
    "questions": [
      {"type": "predicate", "name": "is_refund", "instructions": "Is the customer asking for a refund?"},
      {"type": "choice", "name": "urgency", "instructions": "How urgent?", "choices": [{"value": "low"}, {"value": "high"}]},
      {"type": "score", "name": "frustration", "instructions": "How frustrated?", "levels": [{"label": "calm"}, {"label": "annoyed"}, {"label": "angry"}]}
    ]
  }'`,
    response: `{
  "model": "jev-1.13.0",
  "answers": [
    { "type": "predicate", "name": "is_refund", "probability": 0.99 },
    { "type": "choice", "name": "urgency", "choice": "high", "probabilities": [{ "value": "low", "probability": 0.07 }, { "value": "high", "probability": 0.93 }], "confidence": 0.86 },
    { "type": "score", "name": "frustration", "score": 0.5, "probabilities": [ … ], "confidence": 0.25 }
  ],
  "usage": { "input_tokens": 358, "output_tokens": 66, "cost": 0.00002 }
}`,
    notes: ['No streaming.', 'A question the model will not answer comes back as {"type": "refusal"}.'],
  },
  {
    id: 'systemone',
    method: 'POST',
    path: '/systemone',
    title: 'System One',
    summary: "The same decision models in TypeSafe's System One format: a state and named questions (noul, choice, score).",
    compat: 'TypeSafe System One (LiteLLM)',
    example: (base) => `curl ${base}/systemone \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "typesafe/jev-1.14.0",
    "state": "I was charged twice, refund please",
    "questions": {"is_refund": {"type": "noul", "instructions": "Is this a refund request?"}}
  }'`,
    response: `{ "model": "typesafe/jev-1.14.0", "answers": { "is_refund": { "type": "noul", "noul": 0.98 } }, "usage": { "input_tokens": 279, "output_tokens": 22, "cost": 0.000012 } }`,
  },
  {
    id: 'models',
    method: 'GET',
    path: '/models',
    title: 'Models',
    summary: 'Every model you can call, with prices per token and what it supports (mode: chat, embedding or decision; vision; thinking). Send anthropic-version to get the Anthropic list shape.',
    compat: 'OpenAI Models',
    example: (base) => `curl ${base}/models -H "Authorization: Bearer $API_KEY"`,
  },
]

const ERRORS: [string, string][] = [
  ['400', 'Invalid request, e.g. a missing field or a model used on the wrong endpoint.'],
  ['401', 'Missing, wrong or revoked API key.'],
  ['402', 'Out of credits, or the key reached its credit limit.'],
  ['403', 'The key is not allowed to use this model.'],
  ['404', 'Unknown model.'],
  ['413', 'Request body over 32 MB.'],
  ['429', 'Rate limit: per key, and per account across all keys.'],
  ['502', 'The model provider is unavailable; retry later.'],
]

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-3">
      <Text variant="heading" as="h2">{title}</Text>
      {children}
    </section>
  )
}

function MethodBadge({ method }: { method: string }) {
  return (
    <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${method === 'GET' ? 'bg-kumo-success/15 text-kumo-success' : 'bg-kumo-brand/15 text-kumo-brand'}`}>
      {method}
    </span>
  )
}

export default function ApiDocs() {
  const { t } = useI18n()
  const { base, origin } = useApiBase()
  const toc = [
    { id: 'auth', title: t('docs.auth') },
    { id: 'errors', title: t('docs.errors') },
    ...ENDPOINTS.map((e) => ({ id: e.id, title: e.title })),
  ]

  return (
    <div className="flex gap-10">
      <div className="min-w-0 max-w-3xl flex-1 space-y-10">
        <PageHeader title={t('nav.apiDocs')} description={t('docs.subtitle')} />

        <Section id="auth" title={t('docs.auth')}>
          <Text variant="secondary">{t('docs.authDesc')}</Text>
          <LayerCard className="rounded-2xl">
            <LayerCard.Primary className="space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2"><span className="text-kumo-subtle">{t('docs.baseUrl')}</span><code className="font-mono text-kumo-strong">{base}</code></div>
              <div className="flex flex-wrap items-center gap-2"><span className="text-kumo-subtle">{t('docs.headers')}</span><code className="font-mono text-kumo-strong">Authorization: Bearer sk-…</code><span className="text-kumo-subtle">·</span><code className="font-mono text-kumo-strong">x-api-key: sk-…</code></div>
            </LayerCard.Primary>
          </LayerCard>
          <Text variant="secondary" size="sm">{t('docs.costNote')}</Text>
        </Section>

        <Section id="errors" title={t('docs.errors')}>
          <LayerCard className="rounded-2xl">
            <LayerCard.Primary className="divide-y divide-kumo-hairline p-0">
              {ERRORS.map(([code, desc]) => (
                <div key={code} className="flex gap-4 px-4 py-2.5 text-sm">
                  <span className="w-10 shrink-0 font-mono font-medium text-kumo-strong">{code}</span>
                  <span className="text-kumo-subtle">{desc}</span>
                </div>
              ))}
            </LayerCard.Primary>
          </LayerCard>
        </Section>

        {ENDPOINTS.map((e) => (
          <Section key={e.id} id={e.id} title={e.title}>
            <div className="flex flex-wrap items-center gap-2">
              <MethodBadge method={e.method} />
              <code className="font-mono text-sm text-kumo-strong">/v1{e.path}</code>
              <span className="rounded-full border border-kumo-hairline px-2 py-0.5 text-[11px] text-kumo-subtle">{e.compat}</span>
            </div>
            <Text variant="secondary">{e.summary}</Text>
            {e.fields && (
              <LayerCard className="rounded-2xl">
                <LayerCard.Primary className="divide-y divide-kumo-hairline p-0">
                  {e.fields.map((f) => (
                    <div key={f.name} className="grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[14rem_1fr] sm:gap-4">
                      <div>
                        <code className="font-mono text-kumo-strong">{f.name}</code>
                        {f.type && <span className="ml-1.5 text-xs text-kumo-subtle">{f.type}</span>}
                      </div>
                      <span className="text-kumo-subtle">{f.desc}</span>
                    </div>
                  ))}
                </LayerCard.Primary>
              </LayerCard>
            )}
            <CodeSample lang="bash" code={e.example(base, origin)} />
            {e.response && <CodeSample lang="json" code={e.response} />}
            {e.notes && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-kumo-subtle">
                {e.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </Section>
        ))}
      </div>

      {/* Table of contents, desktop only. */}
      <nav className="sticky top-6 hidden h-fit w-48 shrink-0 space-y-1 text-sm xl:block" aria-label={t('docs.onThisPage')}>
        <div className="pb-1 text-[11px] font-medium uppercase tracking-wide text-kumo-subtle">{t('docs.onThisPage')}</div>
        {toc.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="block rounded px-2 py-1 text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-strong">{s.title}</a>
        ))}
      </nav>
    </div>
  )
}
