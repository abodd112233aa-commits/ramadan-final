import { useEffect, useRef, useState } from 'react'
import type { Team } from './data'
import { SHUFFLE, allSeen, canBuzz, canGuess, kindOf, questionOf, type Command, type Game } from './game'
import { joinRoom, openRoom, savedRoom, sendRoom } from './room'
import { supabase } from './supabaseClient'

type Role = 'host' | Team
export type Page = 'buzz' | 'closest' | 'order'
export interface Info { keys: Record<Role, string>; ips: string[]; port: number; room?: string }

/** ما يصل إلى لوحة المقدّم. */
export interface HostState { g: Game; canUndo: boolean; links: Record<Page, Record<Team, string>> | null }
/** ما يصل إلى جوال اللاعب، من دون أسئلة أو إجابات. */
export interface PlayerState {
  team: Team
  open: boolean
  first: Team | null
  guess: { open: boolean; kind: string; id: string; question: string; items: string[]; sent: Record<Team, boolean> }
}

const ROLES: Role[] = ['host', 'ahli', 'nassr']
const URL_ROOM = new URLSearchParams(location.search).get('room')
/** غرفة الجوال من الرابط، أو من شاشة العرض المفتوحة في المتصفح نفسه. */
const roomOf = (key: string) => {
  const saved = savedRoom()
  return URL_ROOM ?? (key && saved?.keys.host === key ? saved.room : null)
}

/** مفتاح المقدّم على الجهاز المشغّل نفسه، بلا مسح للباركود. */
export const localHostKey = async (): Promise<string> =>
  savedRoom()?.keys.host ?? (await fetch('/api/info').then((r) => r.json())).keys.host

export const post = (path: 'state' | 'command' | 'buzz' | 'guess', key: string, body: unknown): Promise<{ status: number }> => {
  const room = roomOf(key)
  if (room) return sendRoom(room, key, { type: path, body }).then(() => ({ status: 204 }))
  return postLocal(path, key, body)
}

const postLocal = (path: string, key: string, body: unknown) =>
  fetch(`/api/${path}?key=${encodeURIComponent(key)}`, { method: 'POST', body: JSON.stringify(body) })

/** عنوان الشبكة المحلية إن كان الخادم على هذا الجهاز، وإلا عنوان الموقع المنشور مع الغرفة. */
export const urlFor = (info: Info | null, role: Role, page: Page = 'buzz') => {
  const base = info?.ips.length ? `http://${info.ips[0]}:${info.port}/` : info?.room ? new URL('.', location.href.split(/[?#]/)[0]).href : null
  // الصفحة في الاستعلام لا في المسار، فتعمل على أي استضافة ثابتة
  return info && base ? `${base}?page=${role === 'host' ? 'host' : page}${info.room ? `&room=${info.room}` : ''}&key=${info.keys[role]}` : null
}

export type Status = 'wait' | 'on' | 'retry' | 'denied'

/** اتصال الجوال (المقدّم أو اللاعب) بالخادم. */
export function useFeed<T>(key: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [status, setStatus] = useState<Status>('wait')
  useEffect(() => {
    if (key === null) return
    const room = roomOf(key)
    if (room) {
      if (!supabase || !key) return setStatus('denied')
      return joinRoom(room, key, (m) => {
        if (m.type !== 'state') return
        setData(m.body as T)
        setStatus('on')
      }, (on) => {
        setStatus(on ? 'on' : 'retry')
        if (on) sendRoom(room, key, { type: 'hello' }).catch(() => setStatus('retry')) // طلب الحالة الحالية
      })
    }
    const source = new EventSource(`/api/events?key=${encodeURIComponent(key)}`)
    source.onopen = () => setStatus('on')
    source.onerror = () => setStatus(source.readyState === EventSource.CLOSED ? 'denied' : 'retry')
    source.onmessage = (e) => setData(JSON.parse(e.data))
    return () => source.close()
  }, [key])
  return { data, status, setStatus }
}

/** طرف شاشة العرض: يبث الحالة وينفّذ الأوامر. */
export function useRemote(g: Game, canUndo: boolean, run: (c: Command) => void) {
  const [info, setInfo] = useState<Info | null>(() => {
    const r = openRoom()
    return r && { room: r.room, keys: r.keys, ips: [], port: 0 }
  })
  const states = useRef<Partial<Record<Role, string>>>({})
  const latest = useRef(run)
  useEffect(() => {
    latest.current = run
  })

  useEffect(() => {
    fetch('/api/info').then((r) => r.json()).then((i: Info) => setInfo((old) => (old?.room ? { ...old, ips: i.ips, port: i.port } : i))).catch(() => {}) // بدون الخادم تعمل اللعبة بلا جوال
  }, [])

  const room = info?.room
  const key = info?.keys.host
  const publish = (role: Role) => {
    const text = states.current[role]
    if (room && text) sendRoom(room, info!.keys[role], { type: 'state', body: JSON.parse(text) }).catch(() => {}) // تُعاد عند عودة الاتصال
  }
  useEffect(() => {
    if (!room) return
    for (const role of ROLES)
      joinRoom(room, info!.keys[role], ({ type, body }) => {
        if (type === 'hello') publish(role)
        else if (role === 'host') type === 'command' && body && latest.current(body as Command)
        else if (type === 'buzz') latest.current({ type: 'buzz', team: role })
        else if (type === 'guess') latest.current({ type: 'guess', team: role, value: String((body as { value?: unknown })?.value ?? ''), player: true })
      }, (on) => on && publish(role))
  }, [room])

  useEffect(() => {
    if (!key || room) return
    const source = new EventSource(`/api/events?role=tv&key=${key}`)
    source.onmessage = (e) => latest.current(JSON.parse(e.data))
    return () => source.close()
  }, [key, room])

  useEffect(() => {
    if (!info) return
    const pair = (page: Page) => ({ ahli: urlFor(info, 'ahli', page)!, nassr: urlFor(info, 'nassr', page)! })
    const host: HostState = { g, canUndo, links: urlFor(info, 'host') ? { buzz: pair('buzz'), closest: pair('closest'), order: pair('order') } : null }
    const open = canGuess(g) && (kindOf(g) !== 'order' || allSeen(g))
    // قيم التقديرات لا تُرسل إلى جوالات الفرق، بل حالة الإرسال فقط
    const guess = {
      open, kind: kindOf(g), items: open ? SHUFFLE.flatMap((i) => questionOf(g)!.items?.[i] ?? []) : [], id: `${g.match}-${g.round}-${g.q}`, question: open && g.card === 'question' ? questionOf(g)!.text : '',
      sent: { ahli: g.guesses.ahli !== '', nassr: g.guesses.nassr !== '' },
    }
    const player = { open: canBuzz(g), first: g.buzzed, guess }
    if (!info.room) return void postLocal('state', info.keys.host, { host, player }).catch(() => {})
    for (const role of ROLES) {
      const text = JSON.stringify(role === 'host' ? host : { team: role, ...player })
      if (states.current[role] === text) continue
      states.current[role] = text
      publish(role)
    }
  }, [info, g, canUndo])

  const chooseIp = (ip: string) => setInfo((i) => i && { ...i, ips: [ip, ...i.ips.filter((x) => x !== ip)] })
  return { info, chooseIp }
}
