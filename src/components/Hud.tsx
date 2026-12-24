import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Eye, House, Maximize, MessageSquareText, Pause, Play, StepBack } from 'lucide-react'
import type { Actions, Game } from '../App'
import { questionNo } from '../game'
import { ROUNDS, TEAMS, type Team } from '../data'

/* ---------- الهيدر ---------- */
export function Header({ g, total }: { g: Game; total: number }) {
  const r = ROUNDS[g.round]
  return (
    <header className="gold-fill mx-auto flex items-center gap-5 rounded-full px-10 py-1 font-display text-2xl font-bold">
      <span>{r.ordinal}: {r.name}</span>
      <i className="h-6 w-0.5 bg-ink/40" />
      <span className="tabular-nums">السؤال {questionNo(g)} من {total}</span>
    </header>
  )
}

/* ---------- لوحة الفريقين والمؤقت ---------- */
export function Scoreboard({ g, onTimer }: { g: Game; onTimer: () => void }) {
  return (
    <section className="grid grid-cols-[1fr_auto_1fr] items-center gap-10 px-4">
      <TeamCard team="ahli" g={g} />
      <Timer time={g.time} total={ROUNDS[g.round].seconds} running={g.running} onClick={onTimer} />
      <TeamCard team="nassr" g={g} />
    </section>
  )
}

function useCountUp(target: number) {
  const [value, setValue] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    const from = current.current
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 900))
      current.current = Math.round(from + (target - from) * (1 - (1 - p) ** 3))
      setValue(current.current)
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return value
}

function TeamCard({ team, g }: { team: Team; g: Game }) {
  const t = TEAMS[team]
  const active = g.active === team
  const score = useCountUp(g.scores[team])
  const box = useRef<HTMLDivElement>(null)
  const fx = g.fx.id > 0 && g.fx.team === team ? g.fx : null

  useEffect(() => {
    if (fx?.kind !== 'bad') return
    const x = (v: number) => ({ transform: `translateX(${v}rem)` })
    box.current?.animate([x(0), x(-0.9), x(0.9), x(-0.6), x(0.6), x(0)], { duration: 500 })
  }, [fx?.id])

  const skew = team === 'ahli' ? '-skew-x-4' : 'skew-x-4'
  const unskew = team === 'ahli' ? 'skew-x-4' : '-skew-x-4'

  return (
    <div
      ref={box}
      style={{ '--c': t.color } as CSSProperties}
      className={`relative min-w-0 transition-opacity duration-500 ${active ? '' : 'opacity-70'}`}
    >
      {active && <div className={`anim-glow absolute -inset-2 rounded-3xl bg-(--c) blur-2xl ${skew}`} />}
      <div
        className={`glass relative rounded-3xl border-[0.2rem] bg-royal px-8 py-4 transition-[border-color] duration-500 ${skew} ${active ? 'border-(--c)' : 'border-white/15'}`}
      >
        <div className={`flex items-center gap-6 ${unskew} ${team === 'nassr' ? 'flex-row-reverse' : ''}`}>
          <span className="grid size-24 shrink-0 place-items-center rounded-2xl border-2 border-white/40 bg-(--c) font-display text-6xl leading-none font-extrabold text-ink">
            {t.letter}
          </span>
          <div className={`flex min-w-0 flex-1 flex-col gap-2 ${team === 'nassr' ? 'items-end' : 'items-start'}`}>
            <h2 className="truncate font-display text-5xl leading-tight font-extrabold text-white">{t.name}</h2>
            <p
              className={`flex items-center gap-3 rounded-full px-4 py-0.5 text-xl whitespace-nowrap ${active ? 'bg-(--c) font-bold text-ink' : 'bg-white/10 text-alabaster'}`}
            >
              {active && <i className="anim-live size-3 rounded-full bg-white" />}
              {active ? 'دور الاختيار والإجابة' : 'الفريق المترقب'}
            </p>
          </div>
          <output className="font-display text-8xl leading-none font-extrabold text-(--c) tabular-nums">{score}</output>
        </div>
      </div>
      {fx && (
        <div
          key={fx.id}
          className={`anim-flash pointer-events-none absolute -inset-1 rounded-3xl border-[0.4rem] ${skew} ${
            fx.kind === 'ok'
              ? 'border-gold-light bg-(--c)/20 shadow-[0_0_4rem_1rem_var(--c)]'
              : 'border-danger bg-danger/15 shadow-[0_0_3rem_0.5rem_#ef4444]'
          }`}
        />
      )}
    </div>
  )
}

const RADIUS = 54
const LENGTH = 2 * Math.PI * RADIUS

function Timer({ time, total, running, onClick }: { time: number; total: number; running: boolean; onClick: () => void }) {
  const danger = time <= 10
  const mmss = `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`
  return (
    <button
      onClick={onClick}
      aria-label={running ? 'إيقاف المؤقت' : 'تشغيل المؤقت'}
      className={`relative grid size-48 place-items-center rounded-full bg-radial from-[#3b1c6b] to-night shadow-[0_0_3rem_rgb(212_175_55/0.35)] ${danger && running ? 'anim-danger' : ''}`}
    >
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="7" />
        <circle
          cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="7" strokeLinecap="round"
          stroke={danger ? '#EF4444' : '#E6C258'}
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - time / total)}
          opacity={time === 0 ? 0 : 1}
          style={{ transition: 'stroke-dashoffset 1s linear, stroke .4s' }}
        />
      </svg>
      <span className="relative flex flex-col items-center">
        <span dir="ltr" className={`font-display text-[3.4rem] leading-none font-extrabold tabular-nums ${danger ? 'text-danger' : 'text-white'}`}>
          {mmss}
        </span>
        <span className="mt-1 text-lg text-gold-light">{time === 0 ? 'انتهى الوقت' : running ? 'الوقت' : 'متوقف'}</span>
      </span>
    </button>
  )
}

/* ---------- شريط الجولات وأدوات المقدّم ---------- */
interface BarProps { g: Game; act: Actions; points: number; onFullscreen: () => void }

export function BottomBar({ g, act, points, onFullscreen }: BarProps) {
  const addPoints = (team: Team) => (e: MouseEvent) =>
    act.run(e.shiftKey ? { type: 'adjust', team, points: -points } : { type: 'award', team, points })

  return (
    <footer className="flex shrink-0 items-center gap-8">
      <nav aria-label="الجولات" className="relative grid min-w-0 flex-1 grid-cols-7">
        <div className="absolute inset-x-[7.14%] top-3 h-1 -translate-y-1/2 rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-gold-light shadow-[0_0_1rem_#E6C258] transition-[width] duration-700"
            style={{ width: `${(g.round / (ROUNDS.length - 1)) * 100}%` }}
          />
        </div>
        {ROUNDS.map((r, i) => (
          <button
            key={r.kind}
            onClick={() => act.run({ type: 'round', i })}
            aria-current={i === g.round ? 'step' : undefined}
            className="relative flex min-w-0 flex-col items-center gap-1"
          >
            <span className="grid h-6 place-items-center">
              <i
                className={`rounded-full border-2 transition-all duration-500 ${
                  i === g.round
                    ? 'size-6 border-white bg-gold-light shadow-[0_0_1.5rem_0.3rem_#E6C258]'
                    : i < g.round
                      ? 'size-4 border-gold-light bg-gold'
                      : 'size-4 border-white/40 bg-royal'
                }`}
              />
            </span>
            <span className={`truncate text-lg ${i === g.round ? 'font-bold text-gold-light' : 'text-alabaster/65'}`}>{r.name}</span>
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-1.5 rounded-full border border-gold/30 bg-black/30 px-3 py-1.5 opacity-35 transition-opacity duration-300 focus-within:opacity-100 hover:opacity-100">
        <Tool label="عرض السؤال أو إخفاؤه (Q)" onClick={() => act.run({ type: 'question' })}><MessageSquareText /></Tool>
        <Tool label="كشف الإجابة (R)" onClick={() => act.run({ type: 'reveal' })}><Eye /></Tool>
        <Tool label={`نقاط للأهلي +${points} (1)، مع Shift للخصم`} onClick={addPoints('ahli')} color={TEAMS.ahli.color}>+{TEAMS.ahli.letter}</Tool>
        <Tool label={`نقاط للنصر +${points} (2)، مع Shift للخصم`} onClick={addPoints('nassr')} color={TEAMS.nassr.color}>+{TEAMS.nassr.letter}</Tool>
        <Tool label="تشغيل/إيقاف المؤقت (مسافة)" onClick={() => act.run({ type: 'timer' })}>{g.running ? <Pause /> : <Play />}</Tool>
        <Tool label="السؤال التالي (N)" onClick={() => act.run({ type: 'next' })}><StepBack /></Tool>
        <i className="mx-1 h-6 w-px bg-white/25" />
        <Tool label="ملء الشاشة (F)" onClick={onFullscreen}><Maximize /></Tool>
        <Tool label="القائمة الرئيسية وتصفير النقاط (نقر مزدوج)" onDoubleClick={() => act.run({ type: 'home' })}><House /></Tool>
      </div>
    </footer>
  )
}

interface ToolProps {
  label: string
  color?: string
  onClick?: (e: MouseEvent) => void
  onDoubleClick?: () => void
  children: ReactNode
}

function Tool({ label, color, children, ...events }: ToolProps) {
  return (
    <button
      {...events}
      title={label}
      aria-label={label}
      style={{ color }}
      className="grid size-10 place-items-center rounded-full font-display text-xl font-bold hover:bg-white/15 [&>svg]:size-5"
    >
      {children}
    </button>
  )
}
