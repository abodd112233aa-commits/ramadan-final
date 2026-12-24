import { useEffect, useRef, useState } from 'react'
import type { Team } from './data'
import { canBuzz, canGuess, questionOf, type Command, type Game } from './game'

type Role = 'host' | Team
export interface Info { keys: Record<Role, string>; ips: string[]; port: number }

/** ما يصل إلى لوحة المقدّم. */
export interface HostState { g: Game; canUndo: boolean; links: Record<'buzz' | 'closest', Record<Team, string>> | null }
/** ما يصل إلى جوال اللاعب، من دون أسئلة أو إجابات. */
export interface PlayerState {
  team: Team
  open: boolean
  first: Team | null
  guess: { open: boolean; id: string; question: string; sent: Record<Team, boolean> }
}

export const post = (path: 'state' | 'command' | 'buzz' | 'guess', key: string, body: unknown) =>
  fetch(`/api/${path}?key=${encodeURIComponent(key)}`, { method: 'POST', body: JSON.stringify(body) })

export const urlFor = (info: Info | null, role: Role, page: 'buzz' | 'closest' = 'buzz') =>
  info?.ips.length ? `http://${info.ips[0]}:${info.port}/${role === 'host' ? 'host' : page}?key=${info.keys[role]}` : null

export type Status = 'wait' | 'on' | 'retry' | 'denied'

/** اتصال الجوال (المقدّم أو اللاعب) بالخادم. */
export function useFeed<T>(key: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [status, setStatus] = useState<Status>('wait')
  useEffect(() => {
    if (key === null) return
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
  const [info, setInfo] = useState<Info | null>(null)
  const latest = useRef(run)
  useEffect(() => {
    latest.current = run
  })

  useEffect(() => {
    fetch('/api/info').then((r) => r.json()).then(setInfo).catch(() => {}) // بدون الخادم تعمل اللعبة بلا جوال
  }, [])

  const key = info?.keys.host
  useEffect(() => {
    if (!key) return
    const source = new EventSource(`/api/events?role=tv&key=${key}`)
    source.onmessage = (e) => latest.current(JSON.parse(e.data))
    return () => source.close()
  }, [key])

  useEffect(() => {
    if (!info) return
    const pair = (page: 'buzz' | 'closest') => ({ ahli: urlFor(info, 'ahli', page)!, nassr: urlFor(info, 'nassr', page)! })
    const host: HostState = { g, canUndo, links: info.ips.length ? { buzz: pair('buzz'), closest: pair('closest') } : null }
    const open = canGuess(g)
    // قيم التقديرات لا تُرسل إلى جوالات الفرق، بل حالة الإرسال فقط
    const guess = {
      open, id: `${g.match}-${g.round}-${g.q}`, question: open && g.card === 'question' ? questionOf(g)!.text : '',
      sent: { ahli: g.guesses.ahli !== '', nassr: g.guesses.nassr !== '' },
    }
    post('state', info.keys.host, { host, player: { open: canBuzz(g), first: g.buzzed, guess } }).catch(() => {})
  }, [info, g, canUndo])

  const chooseIp = (ip: string) => setInfo((i) => i && { ...i, ips: [ip, ...i.ips.filter((x) => x !== ip)] })
  return { info, chooseIp }
}
