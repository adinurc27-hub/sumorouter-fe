import logos from '../data/providerLogos.json'

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

const byProvider = new Map<string, string>()
const canonicalByKey = new Map<string, string>()
for (const [name, logo] of Object.entries(logos)) {
  byProvider.set(normalize(name), logo)
  canonicalByKey.set(normalize(name), name)
}

/** Casing and spelling variants the catalog uses for the same provider. */
const ALIASES: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  alibaba: 'Alibaba',
  alibabaqwen: 'Alibaba',
  google: 'Google',
  gemini: 'Google',
  deepseek: 'DeepSeek',
  xai: 'xAI',
  moonshot: 'Moonshot AI',
  moonshoot: 'Moonshot AI',
  mistral: 'Mistral AI',
  minimax: 'MiniMax',
  tencent: 'Tencent',
  zai: 'Z.ai',
  inclusionai: 'inclusionAI (Ant Group)',
  inclusionaiantgroup: 'inclusionAI (Ant Group)',
  typesafe: 'Typesafe AI',
  sakana: 'Sakana AI',
  thinkingmachines: 'Thinking Machines Lab',
  thinkingmachineslab: 'Thinking Machines Lab',
  bytedance: 'ByteDance',
  bytedanceseed: 'ByteDance',
  meta: 'Meta',
  nvidia: 'NVIDIA',
  microsoft: 'Microsoft',
}

/** Canonical display name for a provider from the catalog (`owned_by`). */
export function providerName(provider?: string | null): string | null {
  if (!provider) return null
  const key = normalize(provider)
  return ALIASES[key] ?? canonicalByKey.get(key) ?? provider
}

/** Stable key used to group and filter providers regardless of casing. */
export function providerKey(provider?: string | null): string {
  const name = providerName(provider)
  return name ? normalize(name) : ''
}

/** Logo path for a provider name from the catalog (`owned_by`), or null. */
export function providerLogo(provider?: string | null): string | null {
  const name = providerName(provider)
  if (!name) return null
  return byProvider.get(normalize(name)) ?? null
}
