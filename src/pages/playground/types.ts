import { MAX_CHAT_IMAGES, messageContent } from './attachments'

export interface Stats {
  promptTokens: number
  completionTokens: number
  cachedTokens: number
  /** USD, as billed by the server. */
  cost: number | null
  /** Time to first token (thinking or answer). */
  ttftMs: number | null
  totalMs: number
  /** Output tokens per second, measured from the first token. */
  tps: number | null
}

/** A file sent with a user message. Its data lives in IndexedDB (see attachments.ts). */
export interface Attachment {
  id: string
  name: string
  mime: string
  size: number
  kind: 'image' | 'pdf' | 'text'
}

export interface Msg {
  id: string
  role: 'user' | 'assistant'
  content: string
  attachments?: Attachment[]
  /** Thinking text streamed before the answer, when the model shares it. */
  reasoning?: string
  /** How long the model thought, from first thinking token to first answer token. */
  reasoningMs?: number
  pending?: boolean
  error?: string
  stopped?: boolean
  stats?: Stats
}

/** One saved chat. History lives only in this browser; the server never stores content. */
export interface Conversation {
  id: string
  title: string
  model: string | null
  messages: Msg[]
  updatedAt: number
}

export const EFFORTS = ['low', 'medium', 'high'] as const
export type Effort = (typeof EFFORTS)[number]

/** `null` means "leave it to the model's default" and is not sent. */
export interface Params {
  system: string
  temperature: number | null
  topP: number | null
  maxTokens: number | null
  /** Sent as `reasoning_effort`, only to models that support thinking. */
  reasoningEffort: Effort | null
}

export const DEFAULT_PARAMS: Params = { system: '', temperature: null, topP: null, maxTokens: null, reasoningEffort: null }

export const uid = () => crypto.randomUUID()

export const newConversation = (model: string | null): Conversation => ({ id: uid(), title: '', model, messages: [], updatedAt: Date.now() })

/**
 * Request body for a conversation, shared by the live request and "View code".
 * `data` holds attachment contents by id; missing ones become placeholders.
 */
export function buildRequest(
  conv: Conversation,
  params: Params,
  caps: { reasoning: boolean; vision: boolean },
  data: Map<string, string> = new Map(),
  extraUser?: Pick<Msg, 'content' | 'attachments'>,
) {
  // Thinking text is display-only; only answers go back to the model.
  const turns = [...conv.messages, ...(extraUser ? [{ role: 'user' as const, ...extraUser }] : [])]
  const kept = turns.filter((m) => !('error' in m && m.error) && (m.content || m.attachments?.length))
  // Only the newest images go along (the server caps them per request); older ones become a note.
  const media = new Set(
    caps.vision
      ? kept
          .flatMap((m) => (m.role === 'user' ? (m.attachments ?? []) : []))
          .filter((a) => a.kind !== 'text')
          .slice(-MAX_CHAT_IMAGES)
          .map((a) => a.id)
      : [],
  )
  const history = kept.map((m) => ({ role: m.role, content: m.role === 'user' ? messageContent(m.content, m.attachments, data, media) : m.content }))
  const messages = [...(params.system.trim() ? [{ role: 'system', content: params.system.trim() }] : []), ...history]
  const body: Record<string, unknown> = { model: conv.model, messages }
  if (params.temperature != null) body.temperature = params.temperature
  if (params.topP != null) body.top_p = params.topP
  if (params.maxTokens != null) body.max_tokens = params.maxTokens
  if (caps.reasoning && params.reasoningEffort) body.reasoning_effort = params.reasoningEffort
  return body
}
