import { Badge, Dialog, Text } from '@cloudflare/kumo'
import { useLayoutEffect, useRef, useState, type ButtonHTMLAttributes } from 'react'
import { useI18n } from '../i18n'
import { DIALOG_FIT, DialogShell } from './ui'

/** Space between chips (Tailwind `gap-1`). */
const GAP = 4

function MoreButton({ n, ...props }: { n: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const { t } = useI18n()
  return (
    <button {...props} type="button" className="rounded-full px-2 text-xs font-medium text-kumo-link hover:underline">
      {t('freequota.moreModels', { n })}
    </button>
  )
}

const ModelChip = ({ slug }: { slug: string }) => <Badge variant="outline"><span className="font-mono">{slug}</span></Badge>

/**
 * A package's models, at most two rows of them; the rest open in a dialog.
 * An invisible copy of every chip is laid out at the same width to find how
 * many fit, so it follows the card's width.
 */
export function ModelChips({ name, models }: { name: string; models: string[] }) {
  const { t } = useI18n()
  const measure = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(models.length)
  useLayoutEffect(() => {
    const el = measure.current
    if (!el) return
    const fit = () => {
      const all = Array.from(el.children) as HTMLElement[]
      const more = all.pop()!
      const rows = [...new Set(all.map((c) => c.offsetTop))].sort((a, b) => a - b)
      if (rows.length <= 2) return setShown(models.length)
      const inTwoRows = all.filter((c) => c.offsetTop <= rows[1]).length
      // Keep the last chip of the second row only if the "+N more" button still fits after it.
      const last = all[inTwoRows - 1]
      const fits = last.offsetLeft + last.offsetWidth + GAP + more.offsetWidth <= el.clientWidth
      setShown(Math.max(1, fits ? inTwoRows : inTwoRows - 1))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [models])
  const hidden = models.length - shown
  return (
    <div className="relative">
      <div ref={measure} aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 flex flex-wrap gap-1">
        {models.map((m) => <ModelChip key={m} slug={m} />)}
        <MoreButton n={models.length} />
      </div>
      <div className="flex flex-wrap gap-1">
        {models.slice(0, shown).map((m) => <ModelChip key={m} slug={m} />)}
        {hidden > 0 && (
          <Dialog.Root>
            <Dialog.Trigger
              render={(p) => <MoreButton {...p} n={hidden} />}
            />
            <Dialog className={DIALOG_FIT} size="sm">
              <DialogShell title={name}>
                <div className="space-y-3">
                  <Text variant="secondary" size="sm">{t('freequota.modelsTitle', { n: models.length })}</Text>
                  <div className="flex flex-wrap gap-1">{models.map((m) => <ModelChip key={m} slug={m} />)}</div>
                </div>
              </DialogShell>
            </Dialog>
          </Dialog.Root>
        )}
      </div>
    </div>
  )
}
