import { useEffect, useState } from 'react'
import { MATCHES, TEAMS } from './data'
import { INITIAL, UNTRACKED, apply, kindOf, questionOf, questionsOf, valueOf, type Command, type Game } from './game'
import { useRemote } from './remote'
import Menu from './components/Menu'
import Lobby, { TeamCodes } from './components/Lobby'
import RoundIntro from './components/RoundIntro'
import Confetti from './components/Confetti'
import Victory from './components/Victory'
import { BottomBar, Header, Scoreboard } from './components/Hud'
import RoundStage from './components/Rounds'

export type { Game }

export interface Actions {
  run: (c: Command) => void
}

export default function App() {
  const [h, setH] = useState({ g: INITIAL, past: [] as Game[], at: 0 })
  const g = h.g

  /** track=false للتغييرات التي لا معنى للتراجع عنها، مثل عدّ الثواني. */
  const update = (change: (s: Game) => Game, track = true) => {
    const at = performance.now()
    setH((p) => {
      const next = change(p.g)
      if (next === p.g) return p
      if (!track) return { ...p, g: next }
      // التغييرات المتلاصقة (كشف ثم احتساب) خطوة تراجع واحدة
      return { g: next, at, past: at - p.at < 150 ? p.past : [...p.past.slice(-29), p.g] }
    })
  }
  const undo = () =>
    setH((p) => {
      const last = p.past.at(-1)
      if (!last) return p
      const { fx, hidden, buzzQr, guessQr } = p.g // إبقاء fx يمنع إعادة تشغيل المؤثرات
      // التراجع لا يمسح ما أرسلته الفرق للسؤال نفسه
      const same = last.match === p.g.match && last.round === p.g.round && last.q === p.g.q
      const guesses = same ? p.g.guesses : last.guesses
      return { g: { ...last, fx, hidden, buzzQr, guessQr, guesses, running: false, intro: false, opening: false }, past: p.past.slice(0, -1), at: 0 }
    })

  const run = (c: Command) =>
    c.type === 'undo' ? undo() : update((s) => apply(s, c), !UNTRACKED.includes(c.type) && !(c.type === 'next' && (g.intro || g.opening)))
  const act: Actions = { run }

  const { info, chooseIp } = useRemote(g, h.past.length > 0, run)
  const points = valueOf(g)

  useEffect(() => {
    if (!g.running) return
    const id = setInterval(
      () => update((s) => (s.running ? { ...s, time: Math.max(0, s.time - 1), running: s.time > 1 } : s), false),
      1000,
    )
    return () => clearInterval(id)
  }, [g.running])

  // اختصارات لوحة المفاتيح للمقدّم (code يعمل مع التخطيط العربي والإنجليزي)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (e.code === 'KeyF') return toggleFullscreen()
      if (g.screen !== 'game' || g.intro) return
      const keys: Record<string, Command> = {
        Space: { type: 'timer' },
        KeyQ: { type: 'question' },
        KeyR: { type: 'reveal' },
        KeyN: { type: 'next' },
        KeyZ: { type: 'undo' },
        KeyT: { type: 'turn' },
        KeyL: { type: 'buzz', team: 'ahli' },
        KeyA: { type: 'buzz', team: 'nassr' },
        Digit1: { type: 'award', team: 'ahli', points },
        Digit2: { type: 'award', team: 'nassr', points },
      }
      if (keys[e.code]) {
        e.preventDefault()
        run(keys[e.code])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div dir="rtl" className="stage relative h-screen w-screen overflow-hidden">
      {g.screen === 'menu' && <Menu onStart={(i) => run({ type: 'match', i })} />}
      {g.screen === 'lobby' && (
        <Lobby match={g.match} info={info} onIp={chooseIp} onStart={() => run({ type: 'next' })} onBack={() => run({ type: 'home' })} />
      )}

      {g.screen === 'game' && (
        <main className="relative grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr_auto] gap-4 px-10 py-5">
          <Header g={g} total={questionsOf(g).length} />
          <Scoreboard g={g} onTimer={() => run({ type: 'timer' })} />
          <RoundStage
            key={`${g.match}-${g.round}-${g.q}-${g.intro}`}
            g={g}
            act={act}
            question={questionOf(g)}
            questions={questionsOf(g)}
            category={MATCHES[g.match].category}
          />
          <BottomBar g={g} act={act} points={points} onFullscreen={toggleFullscreen} />
        </main>
      )}

      {g.screen === 'game' && g.intro && (
        <RoundIntro key={g.round} round={g.round} onDone={() => update((s) => ({ ...s, intro: false }), false)} />
      )}
      {g.screen === 'victory' && <Victory scores={g.scores} onRestart={() => run({ type: 'home' })} />}

      {g.screen !== 'menu' && (
        <Confetti
          burst={g.fx.kind === 'ok' ? g.fx.id : 0}
          side={g.fx.team === 'ahli' ? 0.8 : 0.2}
          color={TEAMS[g.fx.team].color}
          continuous={g.screen === 'victory'}
        />
      )}

      {g.buzzQr && <TeamCodes info={info} page={kindOf(g) === 'order' ? 'order' : 'buzz'} onClose={() => run({ type: 'buzzQr' })} />}
      {g.guessQr && <TeamCodes info={info} page={kindOf(g) === 'order' ? 'order' : 'closest'} onClose={() => run({ type: 'guessQr' })} />}
      {g.hidden && (
        <div className="stage absolute inset-0 z-60 grid place-items-center">
          <h1 className="anim-float relative flex gap-8 font-display text-[10rem] leading-[1.2] font-extrabold">
            <span className="text-white">FINAL</span>
            <span className="gold-text px-2">رمضان</span>
          </h1>
        </div>
      )}
    </div>
  )
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen()
}
