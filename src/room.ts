import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'

/** غرفة Supabase: قناة مستقلة لكل دور، ومفتاح الدور جزء من اسمها فلا تصل إجابات المقدّم إلى الفرق. */
type Role = 'host' | 'ahli' | 'nassr'
export interface Room { room: string; keys: Record<Role, string>; at: number }
type Message = { type: string; body?: unknown }

const STORE = 'ramadan-room'
const HOURS_12 = 12 * 60 * 60 * 1000

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')

/** غرفة هذا المتصفح إن وُجدت، وتبقى صالحة بعد تحديث الصفحة. */
export function savedRoom(): Room | null {
  if (!supabase) return null
  try {
    const r = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Room | null
    return r && Date.now() - r.at < HOURS_12 ? r : null
  } catch {
    return null
  }
}

export function openRoom(): Room | null {
  if (!supabase) return null
  const saved = savedRoom()
  if (saved) return saved
  const r: Room = { room: newKey(), keys: { host: newKey(), ahli: newKey(), nassr: newKey() }, at: Date.now() }
  try {
    localStorage.setItem(STORE, JSON.stringify(r))
  } catch { /* التخزين معطّل: تعمل الغرفة حتى إغلاق الصفحة */ }
  return r
}

interface Link { channel: RealtimeChannel; onMessage: (m: Message) => void; onStatus: (on: boolean) => void; on: boolean }
const links = new Map<string, Link>()

/** قناة واحدة لكل مفتاح طوال عمر الصفحة، وتعيد الاتصال وحدها. */
export function joinRoom(room: string, key: string, onMessage: Link['onMessage'], onStatus: Link['onStatus']) {
  const topic = `ramadan-${room}-${key}`
  const old = links.get(topic)
  if (old) {
    Object.assign(old, { onMessage, onStatus })
    if (old.on) onStatus(true)
    return
  }
  const channel = supabase!.channel(topic, { config: { broadcast: { ack: true } } })
  const link: Link = { channel, onMessage, onStatus, on: false }
  links.set(topic, link)
  channel
    .on('broadcast', { event: 'message' }, ({ payload }) => link.onMessage(payload as Message))
    .subscribe((status) => {
      link.on = status === 'SUBSCRIBED'
      link.onStatus(link.on)
    })
}

export async function sendRoom(room: string, key: string, message: Message) {
  const link = links.get(`ramadan-${room}-${key}`)
  if (!link?.on || link.channel.state !== 'joined') throw new Error('offline')
  const result = await link.channel.send({ type: 'broadcast', event: 'message', payload: message })
  if (result !== 'ok') throw new Error(result)
}
