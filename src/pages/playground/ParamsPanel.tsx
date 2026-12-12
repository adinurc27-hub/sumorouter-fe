import { Button, Input, InputArea, LayerCard, Slider, Text } from '@cloudflare/kumo'
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { DEFAULT_PARAMS, type Params } from './types'

function ParamRow({ label, value, onReset, children }: { label: string; value: string; onReset?: () => void; children: ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Text size="sm" bold>{label}</Text>
        <div className="flex items-center gap-1">
          <span className="font-mono text-xs text-kumo-subtle">{value}</span>
          {onReset && (
            <Button size="xs" variant="ghost" shape="square" aria-label={t('pg.reset')} icon={<ArrowCounterClockwiseIcon />} onClick={onReset} />
          )}
        </div>
      </div>
      {children}
    </div>
  )
}

/** Shared generation parameters. Untouched values stay `null` and are not sent. `embedded` drops the card chrome (e.g. inside a dialog). */
export function ParamsPanel({ params, onChange, embedded }: { params: Params; onChange: (p: Params) => void; embedded?: boolean }) {
  const { t } = useI18n()
  const set = <K extends keyof Params>(k: K, v: Params[K]) => onChange({ ...params, [k]: v })
  const changed = JSON.stringify(params) !== JSON.stringify(DEFAULT_PARAMS)
  const reset = changed && (
    <Button size="xs" variant="ghost" icon={<ArrowCounterClockwiseIcon />} onClick={() => onChange(DEFAULT_PARAMS)}>
      {t('pg.reset')}
    </Button>
  )

  const fields = (
    <div className="space-y-5">
      <InputArea
        label={t('pg.systemPrompt')}
        required={false}
        rows={4}
        placeholder={t('pg.systemPlaceholder')}
        value={params.system}
        onChange={(e) => set('system', e.target.value)}
      />
      <ParamRow
        label={t('pg.temperature')}
        value={params.temperature == null ? t('pg.default') : params.temperature.toFixed(1)}
        onReset={params.temperature == null ? undefined : () => set('temperature', null)}
      >
        <Slider
          size="sm"
          getAriaLabel={() => t('pg.temperature')}
          min={0}
          max={2}
          step={0.1}
          value={params.temperature ?? 1}
          onValueChange={(v) => set('temperature', Math.round((v as number) * 10) / 10)}
        />
      </ParamRow>
      <ParamRow
        label={t('pg.topP')}
        value={params.topP == null ? t('pg.default') : params.topP.toFixed(2)}
        onReset={params.topP == null ? undefined : () => set('topP', null)}
      >
        <Slider
          size="sm"
          getAriaLabel={() => t('pg.topP')}
          min={0}
          max={1}
          step={0.05}
          value={params.topP ?? 1}
          onValueChange={(v) => set('topP', Math.round((v as number) * 100) / 100)}
        />
      </ParamRow>
      <Input
        label={t('pg.maxTokens')}
        required={false}
        type="number"
        min={1}
        placeholder={t('pg.default')}
        value={params.maxTokens ?? ''}
        onChange={(e) => set('maxTokens', e.target.value === '' ? null : Math.max(1, Number(e.target.value)))}
      />
      <Text variant="secondary" size="xs">{t('pg.paramsHint')}</Text>
    </div>
  )

  if (embedded) {
    return (
      <div className="space-y-3">
        {reset && <div className="flex justify-end">{reset}</div>}
        {fields}
      </div>
    )
  }
  return (
    <LayerCard>
      <LayerCard.Secondary className="flex items-center justify-between">
        <span className="font-medium">{t('pg.settings')}</span>
        {reset}
      </LayerCard.Secondary>
      <LayerCard.Primary>{fields}</LayerCard.Primary>
    </LayerCard>
  )
}
