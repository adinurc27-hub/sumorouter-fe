import {
  BookOpenIcon,
  BracketsCurlyIcon,
  BrainIcon,
  BroadcastIcon,
  DatabaseIcon,
  EarIcon,
  EyeIcon,
  FileIcon,
  FilmStripIcon,
  GlobeIcon,
  LightningIcon,
  PencilSimpleIcon,
  StackIcon,
  WrenchIcon,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import featuresBySlug from '../data/modelCapabilities.json'
import type { MessageKey } from '../i18n'
import type { PublicModel } from './api'

export type CapabilityKey =
  | 'image-input'
  | 'file-input'
  | 'audio-input'
  | 'video-input'
  | 'reasoning'
  | 'tool-use'
  | 'structured-output'
  | 'web-search'
  | 'implicit-caching'
  | 'explicit-caching'
  | 'websockets'
  | 'realtime'
  | 'image-edit'
  | 'context-128k'
  | 'context-1m'

export interface CapabilityDef {
  key: CapabilityKey
  labelKey: MessageKey
  icon: Icon
}

export interface CapabilityGroup {
  key: 'input' | 'features' | 'context'
  labelKey: MessageKey
  items: CapabilityDef[]
}

export const CAPABILITY_GROUPS: CapabilityGroup[] = [
  {
    key: 'input',
    labelKey: 'models.capInput',
    items: [
      { key: 'image-input', labelKey: 'models.capImageInput', icon: EyeIcon },
      { key: 'file-input', labelKey: 'models.capFileInput', icon: FileIcon },
      { key: 'audio-input', labelKey: 'models.capAudioInput', icon: EarIcon },
      { key: 'video-input', labelKey: 'models.capVideoInput', icon: FilmStripIcon },
    ],
  },
  {
    key: 'features',
    labelKey: 'models.capFeatures',
    items: [
      { key: 'reasoning', labelKey: 'models.capReasoning', icon: BrainIcon },
      { key: 'tool-use', labelKey: 'models.capToolUse', icon: WrenchIcon },
      { key: 'structured-output', labelKey: 'models.capStructuredOutput', icon: BracketsCurlyIcon },
      { key: 'web-search', labelKey: 'models.capWebSearch', icon: GlobeIcon },
      { key: 'implicit-caching', labelKey: 'models.capImplicitCaching', icon: DatabaseIcon },
      { key: 'explicit-caching', labelKey: 'models.capExplicitCaching', icon: StackIcon },
      { key: 'websockets', labelKey: 'models.capWebsockets', icon: LightningIcon },
      { key: 'realtime', labelKey: 'models.capRealtime', icon: BroadcastIcon },
      { key: 'image-edit', labelKey: 'models.capImageEditing', icon: PencilSimpleIcon },
    ],
  },
  {
    key: 'context',
    labelKey: 'models.capContext',
    items: [
      { key: 'context-128k', labelKey: 'models.capContext128k', icon: BookOpenIcon },
      { key: 'context-1m', labelKey: 'models.capContext1m', icon: BookOpenIcon },
    ],
  },
]

export const CAPABILITY_KEYS = CAPABILITY_GROUPS.flatMap((group) => group.items.map((item) => item.key))

const featureSets = new Map<string, Set<string>>(
  Object.entries(featuresBySlug as Record<string, string[]>).map(([slug, features]) => [slug, new Set(features)]),
)

/**
 * Whether a model has a capability. Context thresholds and the two flags the
 * model API already exposes are read from the model itself; the remaining
 * capabilities come from the synced Cheaper Inference feature list.
 */
export function modelHasCapability(m: PublicModel, key: CapabilityKey): boolean {
  if (key === 'context-128k') return m.context_length >= 128_000 && m.context_length < 1_000_000
  if (key === 'context-1m') return m.context_length >= 1_000_000
  if (key === 'image-input') return !!m.supports_vision || !!featureSets.get(m.slug)?.has('image-input')
  if (key === 'reasoning') return !!m.supports_reasoning || !!featureSets.get(m.slug)?.has('reasoning')
  return !!featureSets.get(m.slug)?.has(key)
}

export function countCapabilities(models: PublicModel[]): Record<CapabilityKey, number> {
  const counts = Object.fromEntries(CAPABILITY_KEYS.map((key) => [key, 0])) as Record<CapabilityKey, number>
  for (const model of models) {
    for (const key of CAPABILITY_KEYS) {
      if (modelHasCapability(model, key)) counts[key]++
    }
  }
  return counts
}
