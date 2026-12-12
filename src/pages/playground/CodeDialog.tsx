import { Button, Dialog, Tabs, Text } from '@cloudflare/kumo'
import { CodeIcon, XIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { CodeSample, useApiBase } from '../../components/CodeSample'
import { useI18n } from '../../i18n'

type Lang = 'curl' | 'python' | 'typescript'

function render(lang: Lang, body: Record<string, unknown>, API_BASE: string) {
  const json = JSON.stringify(body, null, 2)
  const { model, messages, ...params } = body
  if (lang === 'curl') {
    return `curl ${API_BASE}/chat/completions \\
  -H "Authorization: Bearer sk-..." \\
  -H "Content-Type: application/json" \\
  -d '${json.replace(/'/g, "'\\''")}'`
  }
  const msgs = JSON.stringify(messages, null, 2).replace(/\n/g, '\n  ')
  const extra = Object.entries(params)
  if (lang === 'python') {
    const kwargs = extra.map(([k, v]) => `\n    ${k}=${JSON.stringify(v)},`).join('')
    return `from openai import OpenAI

client = OpenAI(base_url="${API_BASE}", api_key="sk-...")

resp = client.chat.completions.create(
    model=${JSON.stringify(model)},
    messages=${msgs.replace(/\n {2}/g, '\n    ')},${kwargs}
)
print(resp.choices[0].message.content)`
  }
  const opts = extra.map(([k, v]) => `\n  ${k}: ${JSON.stringify(v)},`).join('')
  return `import OpenAI from 'openai'

const client = new OpenAI({ baseURL: '${API_BASE}', apiKey: 'sk-...' })

const resp = await client.chat.completions.create({
  model: ${JSON.stringify(model)},
  messages: ${msgs},${opts}
})
console.log(resp.choices[0].message.content)`
}

/** Shows the current conversation and parameters as ready-to-run API code. */
export function CodeDialog({ body, disabled, compact }: { body: Record<string, unknown>; disabled?: boolean; compact?: boolean }) {
  const { t } = useI18n()
  const [lang, setLang] = useState<Lang>('curl')
  const { base } = useApiBase()
  return (
    <Dialog.Root>
      <Dialog.Trigger
        render={(p) =>
          compact ? (
            <Button {...p} size="sm" variant="ghost" shape="square" icon={<CodeIcon />} disabled={disabled} aria-label={t('pg.viewCode')} />
          ) : (
            <Button {...p} size="sm" variant="ghost" icon={<CodeIcon />} disabled={disabled}>{t('pg.viewCode')}</Button>
          )
        }
      />
      <Dialog className="p-6" size="xl">
        <div className="mb-2 flex items-start justify-between gap-4">
          <Dialog.Title className="text-lg font-semibold">{t('pg.viewCodeTitle')}</Dialog.Title>
          <Dialog.Close render={(p) => <Button {...p} variant="ghost" shape="square" size="sm" icon={<XIcon />} aria-label={t('common.close')} />} />
        </div>
        <Text variant="secondary" size="sm">{t('pg.viewCodeDesc')}</Text>
        <div className="mt-4 space-y-3">
          <Tabs
            variant="underline"
            value={lang}
            onValueChange={(v) => setLang(v as Lang)}
            tabs={[
              { value: 'curl', label: 'cURL' },
              { value: 'python', label: 'Python' },
              { value: 'typescript', label: 'TypeScript' },
            ]}
          />
          <div className="max-h-[60vh] overflow-y-auto">
            <CodeSample code={render(lang, body, base)} lang={lang === 'curl' ? 'bash' : lang} />
          </div>
        </div>
      </Dialog>
    </Dialog.Root>
  )
}
