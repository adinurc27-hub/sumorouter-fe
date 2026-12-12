import { Button, Input, Select, Text } from '@cloudflare/kumo'
import { PlayIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { CodeSample, useApiBase } from '../../components/CodeSample'
import { ErrorBanner } from '../../components/ui'
import { useI18n } from '../../i18n'
import { post } from '../../lib/api'
import { formatNumber } from '../../lib/format'
import { formatCost } from './Message'

type QType = 'predicate' | 'choice' | 'score'

interface Question {
  id: string
  type: QType
  name: string
  instructions: string
  /** Comma-separated choices or levels (lowest first). */
  options: string
}

interface Answer {
  type: string
  name?: string
  probability?: number
  choice?: string | boolean
  score?: number
  confidence?: number
  probabilities?: { value: string | number | boolean; label?: string; probability: number }[]
}

interface DecisionResult {
  answers: Answer[]
  usage?: { input_tokens?: number; output_tokens?: number; cost?: number }
}

const uid = () => crypto.randomUUID()
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

/** A ready-to-run example so the page shows something useful on first open. */
const EXAMPLE_INPUT = 'Customer wrote: I was charged twice for order #4411 and want one of the charges refunded today. This is the second time!'
const EXAMPLE_QUESTIONS: Question[] = [
  { id: uid(), type: 'predicate', name: 'is_refund', instructions: 'Is the customer asking for a refund?', options: '' },
  { id: uid(), type: 'choice', name: 'urgency', instructions: 'How urgent is this?', options: 'low, medium, high' },
  { id: uid(), type: 'score', name: 'frustration', instructions: 'How frustrated is the customer?', options: 'calm, annoyed, angry' },
]

function toPayload(model: string, input: string, questions: Question[]) {
  return {
    model,
    input,
    questions: questions.map((q) => {
      const base = { type: q.type, name: q.name || undefined, instructions: q.instructions }
      if (q.type === 'choice') return { ...base, choices: split(q.options).map((value) => ({ value })) }
      if (q.type === 'score') return { ...base, levels: split(q.options).map((label) => ({ label })) }
      return base
    }),
  }
}

function Bar({ label, value, strong }: { label: ReactNode; value: number; strong?: boolean }) {
  const pct = Math.round(value * 100)
  return (
    <div className="grid grid-cols-[minmax(0,8rem)_1fr_3rem] items-center gap-3 text-sm">
      <span className={`truncate ${strong ? 'font-medium text-kumo-strong' : 'text-kumo-default'}`}>{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-kumo-tint">
        <span className={`block h-full rounded-full ${strong ? 'bg-kumo-brand' : 'bg-kumo-brand/40'}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="text-right font-mono text-xs text-kumo-subtle">{pct}%</span>
    </div>
  )
}

function AnswerCard({ q, a }: { q: Question | undefined; a: Answer }) {
  const { t } = useI18n()
  const title = q?.instructions || a.name || a.type
  if (a.type === 'refusal') {
    return (
      <div className="rounded-lg border border-kumo-hairline p-3">
        <Text size="sm" bold>{title}</Text>
        <Text variant="secondary" size="sm">{t('dec.refused')}</Text>
      </div>
    )
  }
  return (
    <div className="space-y-2 rounded-lg border border-kumo-hairline p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Text size="sm" bold>{title}</Text>
        {a.confidence != null && <span className="font-mono text-xs text-kumo-subtle">{t('dec.confidence', { pct: Math.round(a.confidence * 100) })}</span>}
      </div>
      {a.type === 'predicate' && a.probability != null && <Bar label={t('dec.yes')} value={a.probability} strong={a.probability >= 0.5} />}
      {a.probabilities?.map((p) => (
        <Bar
          key={String(p.value)}
          label={p.label ?? String(p.value)}
          value={p.probability}
          strong={a.type === 'choice' ? p.value === a.choice : a.score != null && Math.round(a.score) === p.value}
        />
      ))}
      {a.type === 'score' && a.score != null && <Text variant="secondary" size="xs">{t('dec.score', { score: a.score.toFixed(2) })}</Text>}
    </div>
  )
}

/** Playground for decision models (e.g. jev): typed questions in, probabilities out. */
export function DecisionsPanel({ model, toolbar }: { model: string; toolbar: ReactNode }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { base } = useApiBase()
  const [input, setInput] = useState(EXAMPLE_INPUT)
  const [questions, setQuestions] = useState<Question[]>(EXAMPLE_QUESTIONS)
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [showCode, setShowCode] = useState(false)
  const update = (id: string, patch: Partial<Question>) => setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)))
  const valid =
    input.trim() !== '' &&
    questions.length > 0 &&
    questions.every((q) => q.instructions.trim() && (q.type === 'predicate' || split(q.options).length >= 2))

  const run = useMutation({
    mutationFn: async () => {
      const started = performance.now()
      const res = await post<DecisionResult>('/playground/decisions', toPayload(model, input, questions))
      setElapsed(performance.now() - started)
      return res
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['me'] }),
  })
  const payload = toPayload(model, input, questions)

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">{toolbar}</div>
          <Text variant="secondary" size="sm">{t('dec.intro')}</Text>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-kumo-strong">{t('dec.input')}</span>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={5}
              className="block w-full resize-y rounded-lg border border-kumo-line bg-kumo-base px-3 py-2 text-sm text-kumo-default outline-none focus:border-kumo-brand/60 focus:ring-2 focus:ring-kumo-brand/15"
            />
          </label>

          <div className="space-y-3">
            <Text size="sm" bold>{t('dec.questions')}</Text>
            {questions.map((q, i) => (
              <div key={q.id} className="space-y-2 rounded-lg border border-kumo-hairline bg-kumo-recessed/40 p-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-kumo-subtle">{i + 1}</span>
                  <Select
                    aria-label={t('dec.type')}
                    className="w-40"
                    value={q.type}
                    onValueChange={(v) => update(q.id, { type: v as QType })}
                    items={{ predicate: t('dec.typePredicate'), choice: t('dec.typeChoice'), score: t('dec.typeScore') }}
                  />
                  <Input aria-label={t('dec.name')} placeholder={t('dec.name')} value={q.name} onChange={(e) => update(q.id, { name: e.target.value })} className="min-w-0 flex-1 font-mono" />
                  <Button size="sm" variant="ghost" shape="square" icon={<TrashIcon />} aria-label={t('dec.remove')} disabled={questions.length === 1} onClick={() => setQuestions((qs) => qs.filter((x) => x.id !== q.id))} />
                </div>
                <Input aria-label={t('dec.instructions')} placeholder={t('dec.instructions')} value={q.instructions} onChange={(e) => update(q.id, { instructions: e.target.value })} className="w-full" />
                {q.type !== 'predicate' && (
                  <Input
                    aria-label={t(q.type === 'choice' ? 'dec.choices' : 'dec.levels')}
                    placeholder={t(q.type === 'choice' ? 'dec.choices' : 'dec.levels')}
                    value={q.options}
                    onChange={(e) => update(q.id, { options: e.target.value })}
                    className="w-full"
                  />
                )}
              </div>
            ))}
            <Button
              size="sm"
              variant="secondary"
              icon={<PlusIcon />}
              disabled={questions.length >= 20}
              onClick={() => setQuestions((qs) => [...qs, { id: uid(), type: 'predicate', name: `q${qs.length + 1}`, instructions: '', options: '' }])}
            >
              {t('dec.add')}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" icon={<PlayIcon weight="fill" />} loading={run.isPending} disabled={!valid} onClick={() => run.mutate()}>
              {t('dec.run')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowCode((v) => !v)}>{t(showCode ? 'dec.hideCode' : 'dec.showCode')}</Button>
          </div>
          {showCode && (
            <CodeSample
              lang="bash"
              code={`curl ${base}/decisions \\\n  -H "Authorization: Bearer $API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(payload, null, 2).replace(/'/g, "'\\''")}'`}
            />
          )}
        </div>

        <div className="space-y-3">
          <Text size="sm" bold>{t('dec.answers')}</Text>
          <ErrorBanner error={run.error} />
          {run.data ? (
            <>
              {run.data.answers.map((a, i) => (
                <AnswerCard key={i} q={questions[i]} a={a} />
              ))}
              <p className="font-mono text-xs text-kumo-subtle">
                {formatNumber(run.data.usage?.input_tokens ?? 0)} in · {formatNumber(run.data.usage?.output_tokens ?? 0)} out
                {run.data.usage?.cost != null && ` · ${formatCost(run.data.usage.cost)}`}
                {elapsed != null && ` · ${(elapsed / 1000).toFixed(2)} s`}
              </p>
            </>
          ) : (
            !run.error && <div className="rounded-lg border border-dashed border-kumo-line p-6 text-center text-sm text-kumo-subtle">{t('dec.empty')}</div>
          )}
        </div>
      </div>
    </div>
  )
}
