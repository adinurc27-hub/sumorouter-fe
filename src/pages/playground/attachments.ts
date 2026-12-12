import type { Attachment } from './types'

/** Longest image side sent to the model; larger photos are scaled down in the browser. */
const MAX_IMAGE_SIDE = 2048
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_PDF_BYTES = 10 * 1024 * 1024
const MAX_TEXT_BYTES = 512 * 1024
export const MAX_ATTACHMENTS = 6
/**
 * Images one request may carry, matching the server's playground limit. The
 * whole chat is resent each turn, so older images beyond this are left out.
 */
export const MAX_CHAT_IMAGES = 20
/** PDFs and text files are built but hidden for now; images are offered to vision models. */
export const FILES_ENABLED = false

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const TEXT_EXTENSIONS = /\.(txt|md|markdown|csv|tsv|json|jsonl|ya?ml|toml|xml|html?|css|js|jsx|ts|tsx|py|rb|go|rs|java|kt|swift|c|h|cpp|hpp|cs|php|sh|sql|log|ini|env|vue|svelte)$/i

/** `accept` for the file picker. */
export const ACCEPT = (FILES_ENABLED
  ? [...IMAGE_TYPES, 'application/pdf', 'text/*', '.md,.csv,.json,.jsonl,.yaml,.yml,.toml,.xml,.log,.sql,.py,.ts,.tsx,.js,.jsx,.go,.rs,.java,.rb,.php,.sh']
  : IMAGE_TYPES
).join(',')

export class AttachmentError extends Error {}

export function kindOf(file: File): Attachment['kind'] | null {
  if (IMAGE_TYPES.includes(file.type)) return 'image'
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf'
  if (file.type.startsWith('text/') || file.type === 'application/json' || TEXT_EXTENSIONS.test(file.name)) return 'text'
  return null
}

const readAs = (file: Blob, how: 'dataURL' | 'text') =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    if (how === 'dataURL') r.readAsDataURL(file)
    else r.readAsText(file)
  })

/** Scales big images down (keeping the aspect ratio) and re-encodes them as JPEG/PNG. */
async function prepareImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
  if (scale === 1 && file.size <= 1.5 * 1024 * 1024 && file.type !== 'image/gif') {
    bitmap.close()
    return readAs(file, 'dataURL')
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // PNG keeps transparency (screenshots, diagrams); photos are smaller as JPEG.
  return file.type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88)
}

/** Reads a picked/pasted/dropped file into an attachment plus its data. */
export async function readAttachment(file: File): Promise<{ attachment: Attachment; data: string }> {
  const kind = kindOf(file)
  if (!kind || (!FILES_ENABLED && kind !== 'image')) throw new AttachmentError(file.name)
  const limit = kind === 'image' ? MAX_IMAGE_BYTES : kind === 'pdf' ? MAX_PDF_BYTES : MAX_TEXT_BYTES
  if (file.size > limit) throw new AttachmentError(file.name)
  const data = kind === 'image' ? await prepareImage(file) : kind === 'pdf' ? await readAs(file, 'dataURL') : await readAs(file, 'text')
  const mime = kind === 'image' ? data.slice(5, data.indexOf(';')) : file.type || (kind === 'pdf' ? 'application/pdf' : 'text/plain')
  return { attachment: { id: crypto.randomUUID(), name: file.name || `${kind}`, mime, size: file.size, kind }, data }
}

// ---------- storage: IndexedDB, so chat history (localStorage) stays small ----------

const DB = 'sumorouter-playground'
const STORE = 'attachments'
/** The signed-in user; each account gets its own database. */
let scope: string | null = null

/** Points attachment storage at one user's database (and drops the old shared one). */
export function setAttachmentScope(userId: string) {
  if (scope === userId) return
  scope = userId
  indexedDB.deleteDatabase(DB)
}

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!scope) return reject(new Error('attachment storage used before sign-in'))
    const req = indexedDB.open(`${DB}:${scope}`, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const conn = await db()
  return new Promise((resolve, reject) => {
    const t = conn.transaction(STORE, mode)
    const req = run(t.objectStore(STORE))
    t.oncomplete = () => resolve(req ? req.result : undefined)
    t.onerror = () => reject(t.error)
  })
}

export const saveAttachmentData = (id: string, data: string) => tx('readwrite', (s) => s.put(data, id))

export async function loadAttachmentData(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  await Promise.all(
    ids.map(async (id) => {
      const v = await tx<string>('readonly', (s) => s.get(id)).catch(() => undefined)
      if (v) out.set(id, v)
    }),
  )
  return out
}

export const deleteAttachmentData = (ids: string[]) =>
  ids.length ? tx('readwrite', (s) => ids.forEach((id) => s.delete(id))).catch(() => undefined) : Promise.resolve(undefined)

// ---------- request content ----------

/**
 * OpenAI chat content for a user message: the text (with text files inlined),
 * then images as `image_url` and PDFs as `file` parts. Missing data (e.g. for
 * "View code") is shown as a placeholder. `allowMedia` is either all-or-nothing
 * or the ids of the images/PDFs to include.
 */
export function messageContent(
  text: string,
  attachments: Attachment[] | undefined,
  data: Map<string, string>,
  allowMedia: boolean | Set<string> = true,
) {
  if (!attachments?.length) return text
  const files = attachments
    .filter((a) => a.kind === 'text')
    .map((a) => `\n\n--- ${a.name} ---\n${data.get(a.id) ?? '<file contents>'}`)
    .join('')
  const parts: Record<string, unknown>[] = [{ type: 'text', text: text + files }]
  for (const a of attachments) {
    // Models without vision get a note instead, e.g. after switching models mid-chat.
    if (a.kind !== 'text' && !(allowMedia === true || (allowMedia instanceof Set && allowMedia.has(a.id)))) {
      parts.push({ type: 'text', text: `[${a.kind === 'image' ? 'Image' : 'PDF'} omitted: ${a.name}]` })
      continue
    }
    const d = data.get(a.id) ?? `data:${a.mime};base64,<${a.name}>`
    if (a.kind === 'image') parts.push({ type: 'image_url', image_url: { url: d } })
    if (a.kind === 'pdf') parts.push({ type: 'file', file: { filename: a.name, file_data: d } })
  }
  return parts
}

/** Removes stored data no saved chat refers to any more (e.g. chats dropped from history). */
export async function pruneAttachmentData(keep: Set<string>) {
  const keys = await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).catch(() => undefined)
  const stale = (keys ?? []).map(String).filter((k) => !keep.has(k))
  await deleteAttachmentData(stale)
}

export const needsVision = (attachments: Attachment[]) => attachments.some((a) => a.kind !== 'text')
