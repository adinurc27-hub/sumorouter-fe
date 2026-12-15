import { CaretDownIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { CAPABILITY_GROUPS, type CapabilityKey } from '../lib/capabilities'

export function CapabilitiesFilter({
  selected,
  counts,
  onToggle,
  onClear,
}: {
  selected: Set<CapabilityKey>
  counts: Record<CapabilityKey, number>
  onToggle: (key: CapabilityKey) => void
  onClear: () => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-kumo-line bg-kumo-control px-3 text-sm text-kumo-default outline-none transition hover:border-brand/40 focus:border-brand/40 focus:ring-2 focus:ring-brand/20"
      >
        <span>{t('models.capabilities')}</span>
        {selected.size > 0 && (
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand-soft px-1.5 text-[11px] font-semibold text-brand-strong">
            {selected.size}
          </span>
        )}
        <CaretDownIcon
          size={13}
          className={`text-kumo-subtle transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t('models.capabilities')}
          className="absolute left-0 top-[calc(100%+6px)] z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-kumo-line bg-kumo-base p-2 shadow-lg shadow-black/10"
        >
          <div className="max-h-[min(70vh,32rem)] overflow-y-auto">
            {CAPABILITY_GROUPS.map((group, index) => (
              <div key={group.key} className={index > 0 ? 'mt-2 border-t border-kumo-line pt-2' : ''}>
                <div className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-kumo-subtle">
                  {t(group.labelKey)}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const active = selected.has(item.key)
                    const count = counts[item.key] ?? 0
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={active}
                        onClick={() => onToggle(item.key)}
                        className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition ${
                          active
                            ? 'bg-brand-soft font-medium text-brand-strong'
                            : 'text-kumo-default hover:bg-kumo-tint'
                        } ${count === 0 ? 'opacity-45' : ''}`}
                      >
                        <Icon size={18} weight={active ? 'fill' : 'regular'} className="shrink-0" />
                        <span className="flex-1 truncate">{t(item.labelKey)}</span>
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            active ? 'text-brand-strong' : 'text-kumo-subtle'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            {selected.size > 0 && (
              <div className="mt-2 border-t border-kumo-line pt-2">
                <button
                  type="button"
                  onClick={onClear}
                  className="w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium text-kumo-subtle transition hover:bg-kumo-tint hover:text-kumo-strong"
                >
                  {t('models.capabilitiesClear')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
