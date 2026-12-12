import { tokenStore } from '../../lib/api'

export interface UsageEvent {
  prompt_tokens: number
  completion_tokens: number
  cached_tokens: number
  /** Present on the final billing event. */
  cost?: number
}

interface Handlers {
  onDelta: (text: string) => void
  /** Thinking text (LiteLLM's `reasoning_content`). */
  onReasoning: (text: string) => void
  onUsage: (u: UsageEvent) => void
}

/**
 * Streams a chat completion from the playground endpoint. The server sends
 * OpenAI-style SSE chunks, then one `sumorouter.billing` event with the cost
 * that was actually charged.
 */
export async function streamChat(body: object, signal: AbortSignal, h: Handlers) {
  const res = await fetch('/api/playground/chat/completions', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenStore.get() ?? ''}` },
    body: JSON.stringify({ ...body, stream: true }),
  })
  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => null)
    throw new Error(err?.error?.message ?? `HTTP ${res.status}`)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      let obj: Record<string, unknown>
      try {
        obj = JSON.parse(data)
      } catch {
        continue
      }
      if (obj.object === 'sumorouter.billing') {
        h.onUsage(obj.usage as UsageEvent)
        continue
      }
      if (obj.error) throw new Error((obj.error as { message?: string }).message ?? 'stream error')
      const choices = obj.choices as { delta?: { content?: string; reasoning_content?: string; reasoning?: string } }[] | undefined
      const delta = choices?.[0]?.delta
      const thought = delta?.reasoning_content ?? delta?.reasoning
      if (thought) h.onReasoning(thought)
      if (delta?.content) h.onDelta(delta.content)
      const usage = obj.usage as Record<string, unknown> | null | undefined
      if (usage && typeof usage.prompt_tokens === 'number') {
        const details = usage.prompt_tokens_details as { cached_tokens?: number } | undefined
        h.onUsage({
          prompt_tokens: usage.prompt_tokens,
          completion_tokens: (usage.completion_tokens as number) ?? 0,
          cached_tokens: details?.cached_tokens ?? (usage.cache_read_input_tokens as number) ?? 0,
        })
      }
    }
  }
}
