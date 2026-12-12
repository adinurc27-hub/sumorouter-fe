import { BrainIcon, EyeIcon, ScalesIcon, ShieldCheckIcon, VectorThreeIcon } from '@phosphor-icons/react'
import { useI18n } from '../i18n'

/** Small chips for what a model can do beyond text (images in, thinking), its mode, and Zero Data Retention. */
export function CapabilityBadges({ vision, reasoning, compact, mode = 'chat', zdr = false }: { vision: boolean; reasoning: boolean; compact?: boolean; mode?: string; zdr?: boolean }) {
  const { t } = useI18n()
  const chat = mode === 'chat'
  const caps = chat && (vision || reasoning)
  if (chat && !caps && !zdr) return null
  const chip = 'inline-flex items-center gap-1 rounded-full border border-kumo-hairline px-1.5 py-0.5 text-[11px] leading-none text-kumo-subtle'
  return (
    <span className={`inline-flex items-center gap-1 ${compact ? 'shrink-0' : 'flex-wrap'}`}>
      {!chat && (
        <span className="inline-flex items-center gap-1 rounded-full border border-kumo-brand/30 bg-kumo-brand/5 px-1.5 py-0.5 text-[11px] leading-none text-kumo-brand">
          {mode === 'embedding' ? <VectorThreeIcon size={12} /> : <ScalesIcon size={12} />}
          {!compact && t(mode === 'embedding' ? 'cap.embedding' : 'cap.decision')}
        </span>
      )}
      {chat && vision && (
        <span className={chip} title={t('cap.visionHint')}>
          <EyeIcon size={12} />
          {!compact && t('cap.vision')}
        </span>
      )}
      {chat && reasoning && (
        <span className={chip} title={t('cap.thinkingHint')}>
          <BrainIcon size={12} />
          {!compact && t('cap.thinking')}
        </span>
      )}
      {zdr && (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-kumo-success/40 bg-kumo-success/5 px-1.5 py-0.5 text-[11px] font-medium leading-none text-kumo-success"
          title={t('cap.zdrHint')}
        >
          <ShieldCheckIcon size={12} />
          {t('cap.zdr')}
        </span>
      )}
    </span>
  )
}
