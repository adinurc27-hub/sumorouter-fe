import { DEFAULT_PARAMS, newConversation, type Conversation, type Msg, type Params } from './types'

/** Chats are kept per account, so whoever signs in next on this browser never sees them. */
const storageKey = (userId: string) => `sumorouter.playground.v3:${userId}`
/** Unscoped keys from older versions; their owner is unknown, so they are deleted rather than migrated. */
const UNSCOPED_KEYS = ['sumorouter.playground.v3', 'sumorouter.playground.v2']
/** Oldest chats are dropped beyond this, and again if the browser's storage fills up. */
export const MAX_CONVERSATIONS = 50

export interface PlaygroundState {
  conversations: Conversation[]
  activeId: string
  params: Params
  showParams: boolean
  showHistory: boolean
}

/** First line of the first message, as a chat title. */
export const titleFrom = (text: string) => text.trim().split('\n')[0].slice(0, 80)

/** Replies cut off by a reload are marked as stopped. */
const settle = (messages: Msg[]): Msg[] => messages.map((m) => (m.pending ? { ...m, pending: false, stopped: true } : m))

export function loadState(userId: string): PlaygroundState {
  UNSCOPED_KEYS.forEach((k) => localStorage.removeItem(k))
  const fresh = newConversation(null)
  const fallback: PlaygroundState = { conversations: [fresh], activeId: fresh.id, params: DEFAULT_PARAMS, showParams: false, showHistory: true }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(userId)) ?? 'null') as PlaygroundState | null
    if (!saved?.conversations?.length) return fallback
    const conversations = saved.conversations.map((c) => ({ ...c, messages: settle(c.messages) }))
    return {
      ...fallback,
      ...saved,
      conversations,
      activeId: conversations.some((c) => c.id === saved.activeId) ? saved.activeId : conversations[0].id,
      params: { ...DEFAULT_PARAMS, ...saved.params },
    }
  } catch {
    return fallback
  }
}

/** Saves newest-first; empty chats other than the open one are not kept. */
export function saveState(state: PlaygroundState, userId: string) {
  let conversations = state.conversations
    .filter((c) => c.messages.length > 0 || c.id === state.activeId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CONVERSATIONS)
  // On quota errors keep dropping the oldest chat until it fits.
  while (conversations.length > 0) {
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify({ ...state, conversations }))
      return
    } catch {
      if (conversations.length === 1) return
      conversations = conversations.slice(0, -1)
    }
  }
}

export type Bucket = 'today' | 'yesterday' | 'week' | 'older'

export function bucketOf(ts: number, now = new Date()): Bucket {
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const day = 86_400_000
  if (ts >= startToday) return 'today'
  if (ts >= startToday - day) return 'yesterday'
  if (ts >= startToday - 7 * day) return 'week'
  return 'older'
}
