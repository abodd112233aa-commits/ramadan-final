import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Bell, Check, Mic, X } from 'lucide-react'
import type { Actions, Game } from '../App'
import { SHUFFLE, STEAL, anySent, canBuzz, canGuess, nearest, orderOf, valueOf } from '../game'
import { BOARD_POINTS, ROUNDS, TEAMS, type Question, type Team } from '../data'

interface StageProps { g: Game; act: Actions; question?: Question; questions: Question[]; category: string }
interface RoundProps { g: Game; act: Actions; q: Question }

/** يختار واجهة الجولة. يُعاد تركيبه مع كل سؤال فتبدأ حالته المحلية من جديد. */
export default function RoundStage({ g, act, question, questions, category }: StageProps) {
  const kind = ROUNDS[g.round].kind
  if (!question) return <LanternPicker g={g} act={act} questions={questions} />
  if (g.opening) return <LanternReveal g={g} act={act} q={question} />
  if (kind === 'rush') return <Rush g={g} act={act} q={question} />

  const compact = kind === 'order' || kind === 'top5'
  const Round = { vault: OralAnswer, choice: Choice, closest: Closest, order: Order, buzzer: Buzzer, top5: TopFive }[kind]
  const points = kind === 'top5' ? `حتى ${BOARD_POINTS[0]} نقطة` : g.tries > 0 && !g.closed ? `فرصة سرقة ${STEAL} نقطة` : `${question.points} نقطة`
  const body = <CardBody card={g.card} text={question.text} answer={question.answer ?? question.options?.[question.correct!] ?? String(question.target)} />
  return (
    <section className="flex min-h-0 flex-col gap-5 pt-5">
      {kind === 'vault' ? (
        <div className="mx-auto flex min-h-0 w-full max-w-[104rem] flex-1 gap-8">
          <Lantern lit className="h-72 self-center" />
          <QuestionCard badge={`منطقة السؤال • ${points}`}>{body}</QuestionCard>
        </div>
      ) : (
        <QuestionCard badge={`منطقة السؤال • ${category} • ${points}`} compact={compact}>{body}</QuestionCard>
      )}
      <Round g={g} act={act} q={question} />
    </section>
  )
}

/* ---------- عناصر مشتركة ---------- */
function QuestionCard({ badge, compact, children }: { badge: string; compact?: boolean; children: ReactNode }) {
  return (
    <div
      className={`question-card anim-rise relative mx-auto flex w-full max-w-[104rem] items-center justify-center rounded-[2rem] text-center ${compact ? 'shrink-0 px-6 py-3' : 'min-h-0 flex-1 px-16 py-8'}`}
    >
      <span className="gold-fill absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-8 py-1 text-xl font-bold whitespace-nowrap">
        {badge}
      </span>
      <h3
        className={`font-display leading-snug font-extrabold text-balance ${compact ? 'pt-5 pb-2 text-[clamp(1.75rem,2.4vw,2.75rem)]' : 'text-[clamp(1.75rem,3.2vw,3.5rem)]'}`}
      >
        {children}
      </h3>
    </div>
  )
}

/** محتوى البطاقة بتحكم المقدّم: لافتة الاستماع، ثم السؤال، ثم الإجابة مكانه. */
function CardBody({ card, text, answer }: { card: Game['card']; text: string; answer?: string }) {
  if (card === 'listen')
    return (
      <span key="listen" className="anim-rise flex items-center justify-center gap-8">
        <span className="relative grid size-[2em] shrink-0 place-items-center">
          <i className="anim-glow absolute inset-0 rounded-full bg-gold/60" />
          <span className="gold-fill relative grid size-[1.6em] place-items-center rounded-full"><Mic className="size-[0.9em]" strokeWidth={2.4} /></span>
        </span>
        استمع للسؤال من المقدم
      </span>
    )
  if (card === 'answer')
    return (
      <span key="answer" className="anim-rise block">
        <span className="block text-[0.6em] font-bold text-[#7a5b10]">الإجابة الصحيحة</span>
        <span className="block text-[1.5em] leading-tight">{answer}</span>
      </span>
    )
  return <span key="question" className="anim-rise block">{text}</span>
}

function Judge({ team, onOk, onBad }: { team: Team; onOk: () => void; onBad: () => void }) {
  const style = 'flex items-center gap-3 rounded-full border-2 px-8 py-2.5 text-2xl font-bold transition hover:scale-105 active:scale-95'
  return (
    <div className="flex items-center gap-5">
      <span className="text-2xl">إجابة <b style={{ color: TEAMS[team].color }}>{TEAMS[team].name}</b></span>
      <button onClick={onOk} className={`${style} border-ahli bg-ahli/20 hover:bg-ahli/40`}><Check className="size-7" /> صحيحة</button>
      <button onClick={onBad} className={`${style} border-danger bg-danger/20 hover:bg-danger/40`}><X className="size-7" /> خاطئة</button>
    </div>
  )
}

/** تحكيم الإجابة الشفهية: الخطأ الأول ينقل الفرصة للفريق الآخر، والثاني يكشف الإجابة. */
function OralAnswer({ g, act }: Omit<RoundProps, 'q'>) {
  return (
    <div className="flex h-24 shrink-0 items-center justify-center gap-12">
      {!g.closed && (
        <Judge team={g.active} onOk={() => act.run({ type: 'judge', ok: true })} onBad={() => act.run({ type: 'judge', ok: false })} />
      )}
    </div>
  )
}

/* ---------- 1: الفانوس ---------- */
function Lantern({ lit, label, className }: { lit?: boolean; label?: ReactNode; className: string }) {
  return (
    <svg
      viewBox="0 0 100 160"
      fill="none"
      stroke="#E6C258"
      strokeWidth="3"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 transition duration-500 ${className} ${lit ? 'anim-rise drop-shadow-[0_0_1.8rem_rgb(255_200_80/0.95)]' : 'drop-shadow-[0_0_0.6rem_rgb(230_194_88/0.45)]'}`}
    >
      <circle cx="50" cy="11" r="8" />
      <path d="M50 19v7" />
      <path d="M28 48c0-12 14-14 22-24 8 10 22 12 22 24z" fill="#D4AF37" />
      <path d="M22 48h56v7H22zM26 132h48v7H26zM18 139h64v9H18z" fill="#D4AF37" />
      <path d="M26 55h48l10 34-10 43H26L16 89z" fill={lit ? '#FFD36B' : '#2B1748'} />
      {lit && <ellipse cx="50" cy="92" rx="25" ry="33" fill="#FFF6D6" stroke="none" className="anim-glow" />}
      <path d="M50 55c-16 20-16 57 0 77 16-20 16-57 0-77zM16 89h68" stroke={lit ? '#A67C1A' : '#D4AF37'} strokeWidth="2.2" />
      {label !== undefined ? (
        <>
          <circle cx="50" cy="92" r="20" fill={lit ? '#FFF6D6' : '#1D0F33'} strokeWidth="2.5" />
          <text x="50" y="93" textAnchor="middle" dominantBaseline="central" fontSize="29" fontWeight="800" fill={lit ? '#1E112A' : '#FFF3C4'} stroke="none" className="font-display">{label}</text>
        </>
      ) : <path d="M50 78c9 10 11 15 11 20a11 11 0 0 1-22 0c0-5 2-10 11-20z" fill={lit ? '#F97316' : '#1D0F33'} stroke={lit ? '#FFF3C4' : '#D4AF37'} strokeWidth="2" />}
    </svg>
  )
}

function LanternPicker({ g, act, questions }: Omit<StageProps, 'question' | 'category'>) {
  return (
    <section className="flex min-h-0 flex-col items-center justify-center gap-6">
      <h3 className="font-display text-5xl font-extrabold">
        <span style={{ color: TEAMS[g.active].color }}>{TEAMS[g.active].name}</span>، اختر فانوساً
      </h3>
      <div className="grid grid-cols-4 gap-x-28 gap-y-6">
        {g.lanterns.map((qi, n) => {
          const used = g.done.includes(qi)
          return (
            <button
              key={n}
              disabled={used || !questions[qi]}
              onClick={() => act.run({ type: 'open', i: qi })}
              aria-label={`الفانوس ${n + 1}${used ? '، مستخدم' : ''}`}
              className={`rounded-3xl transition duration-300 ${used ? 'opacity-35' : 'hover:scale-115 hover:drop-shadow-[0_0_2rem_rgb(255_200_80/0.9)] active:scale-95'}`}
            >
              <span className={`block ${used ? '' : 'anim-float'}`} style={{ animationDelay: `${-n * 0.7}s` }}>
                <Lantern lit={used} label={used ? '✓' : n + 1} className="h-64" />
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** ثانيتان: يهتز الفانوس، ثم يضيء وتظهر قيمته، ثم يُعرض السؤال. النقر يتخطى. */
function LanternReveal({ g, act, q }: RoundProps) {
  useEffect(() => {
    const id = setTimeout(() => act.run({ type: 'opened' }), 2000)
    return () => clearTimeout(id)
  }, [])
  return (
    <section onClick={() => act.run({ type: 'opened' })} className="relative flex min-h-0 cursor-pointer flex-col items-center justify-center gap-4">
      <div className="anim-ignite pointer-events-none absolute inset-0 grid place-items-center">
        <div className="size-[60rem] shrink-0 rounded-full bg-radial from-gold-light/45 to-transparent to-65%" />
      </div>
      <div className="relative grid place-items-center *:[grid-area:1/1]">
        <div className="anim-rattle"><Lantern label={g.lanterns.indexOf(g.q) + 1} className="h-96" /></div>
        <div className="anim-ignite"><Lantern lit className="h-96" /></div>
      </div>
      <p className="anim-ignite relative font-display text-[8rem] leading-[1.2] font-extrabold drop-shadow-[0_0_2rem_rgb(230_194_88/0.7)]">
        <span className="gold-text px-3 tabular-nums">{q.points} نقطة</span>
      </p>
    </section>
  )
}

/* ---------- 2: اختر الصح ---------- */
function Choice({ g, act, q }: RoundProps) {
  return (
    <div className="mx-auto grid w-full max-w-[104rem] shrink-0 grid-cols-2 gap-5">
      {q.options!.map((text, i) => {
        const shown = g.revealed || g.seen.includes(i)
        const isWrong = shown && g.picks.includes(i)
        const isRight = g.revealed && i === q.correct
        const look = isRight
          ? 'border-ahli bg-ahli/35 shadow-[0_0_2.5rem_rgb(16_185_129/0.6)]'
          : isWrong
            ? 'anim-shake border-danger bg-danger/25'
            : g.revealed
              ? 'border-white/15 opacity-50'
              : shown
                ? 'border-gold/60 hover:scale-[1.02] hover:border-gold-light hover:bg-gold/15'
                : 'border-gold/25'
        return (
          <button
            key={`${i}-${shown}`} // إعادة التركيب عند الكشف تشغّل حركة الدخول
            disabled={g.revealed || isWrong || !shown}
            onClick={() => act.run({ type: 'pick', i })}
            className={`glass flex items-center gap-6 rounded-3xl border-[0.2rem] px-6 py-4 text-start font-display text-4xl font-bold transition duration-300 ${shown ? 'anim-rise' : ''} ${look}`}
          >
            <span className="gold-fill grid size-16 shrink-0 place-items-center rounded-2xl text-3xl font-extrabold">{'أبجد'[i]}</span>
            {shown ? <span className="min-w-0 flex-1">{text}</span> : <i className="h-2 flex-1 rounded-full bg-gold/20" />}
            {isRight && <Check className="size-10 text-ahli" strokeWidth={4} />}
            {isWrong && <X className="size-10 text-danger" strokeWidth={4} />}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- 3: من الأقرب ---------- */
function Closest({ g, act, q }: RoundProps) {
  const visible = g.shown || g.revealed
  const winners = visible ? nearest(g) : []
  const middle = 'rounded-full px-10 py-4 font-display text-3xl font-bold transition enabled:hover:scale-105 disabled:opacity-40'

  return (
    <div className="mx-auto grid w-full max-w-[104rem] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-10">
      {(['ahli', 'nassr'] as const).map((t, i) => {
        const value = g.guesses[t]
        const won = winners.includes(t)
        return (
          <div
            key={t}
            style={{ '--c': TEAMS[t].color, order: i * 2 } as CSSProperties}
            className={`glass flex min-w-0 flex-col items-center gap-3 rounded-3xl border-[0.2rem] px-8 py-5 transition duration-500 ${
              won ? 'border-(--c) shadow-[0_0_3rem_var(--c)]' : visible ? 'border-white/15 opacity-60' : 'border-(--c)/60'
            }`}
          >
            <span className="font-display text-3xl font-bold text-(--c)">تقدير {TEAMS[t].name}</span>
            <div className="flex h-28 w-full items-center justify-center rounded-2xl border-2 border-white/20 bg-black/40 font-display font-extrabold">
              {visible ? (
                <span className={`anim-rise ${value ? 'text-7xl tabular-nums' : 'text-3xl opacity-70'}`}>{value || 'لم يُرسل'}</span>
              ) : value ? (
                <span className="anim-rise flex items-center gap-4 text-4xl text-(--c)"><Check className="size-12" strokeWidth={4} /> تم الإرسال</span>
              ) : (
                // إدخال احتياطي بلا جوال، والرقم مخفي أثناء الكتابة
                <form
                  className="flex w-full items-center gap-3 px-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    act.run({ type: 'guess', team: t, value: String(new FormData(e.currentTarget).get('guess')) })
                  }}
                >
                  <input
                    name="guess"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    aria-label={`تقدير ${TEAMS[t].name}`}
                    placeholder="بانتظار الإجابة"
                    className="min-w-0 flex-1 bg-transparent text-center text-4xl outline-none [-webkit-text-security:disc] placeholder:text-2xl placeholder:text-white/50"
                  />
                  <button className="rounded-xl border-2 border-(--c) px-5 py-2 text-xl hover:bg-(--c)/30">إرسال</button>
                </form>
              )}
            </div>
            <span className="h-8 text-2xl font-bold">
              {won && (winners.length > 1 ? 'تعادل' : 'الأقرب')}
              {g.revealed && value && ` ${won ? '• ' : ''}الفارق ${Math.abs(Number(value) - q.target!)}`}
            </span>
          </div>
        )
      })}
      <div className="order-1 flex min-w-80 flex-col items-center gap-4">
        {g.revealed ? null : g.shown ? (
          <button onClick={() => act.run({ type: 'reveal' })} className={`gold-fill ${middle}`}>كشف الإجابة</button>
        ) : (
          <>
            <button onClick={() => act.run({ type: 'showGuesses' })} disabled={!g.guesses.ahli && !g.guesses.nassr} className={`gold-fill ${middle}`}>
              عرض إجابات الفرق
            </button>
            <button onClick={() => act.run({ type: 'guessQr' })} className="rounded-full border-2 border-gold/50 px-6 py-1 text-xl font-bold hover:bg-gold/20">
              باركود الفرق
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/* ---------- 4: رتّبها ---------- */
function Order({ g, act, q }: RoundProps) {
  const items = q.items!
  const [slots, setSlots] = useState<(number | null)[]>(() => items.map(() => null))
  const [checking, setChecking] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const shown = g.revealed ? items.map((_, i) => i) : slots
  const full = slots.every((s) => s !== null)
  const locked = g.revealed || checking

  const place = (item: number) => {
    const free = slots.indexOf(null)
    if (free >= 0) setSlots(slots.with(free, item))
  }
  const check = () => {
    if (slots.every((s, i) => s === i)) return act.run({ type: 'judge', ok: true })
    // الخطأ: تبقى العناصر الصحيحة في مكانها، وتعود البقية وينتقل الدور
    setChecking(true)
    timer.current = window.setTimeout(() => {
      setSlots((s) => s.map((v, i) => (v === i ? v : null)))
      setChecking(false)
      act.run({ type: 'judge', ok: false })
    }, 1600)
  }

  const row = 'flex min-h-0 flex-1 items-center gap-5 rounded-2xl border-2 px-5 text-start font-display text-3xl font-bold transition duration-300'
  const panel = 'glass flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 rounded-3xl border-2 border-gold/50 p-4'

  // ثلاثة أعمدة: ترتيب الأهلي يميناً، والصحيح وسطاً، وترتيب النصر يساراً
  if (g.revealed && (g.shown || anySent(g))) {
    const column = (order: number[] | null, team?: Team) => (
      <div className={panel} style={team && { borderColor: TEAMS[team].color }}>
        <h4 className="shrink-0 text-center text-2xl font-bold text-gold-light" style={team && { color: TEAMS[team].color }}>
          {team ? `ترتيب ${TEAMS[team].name}${order ? ` • ${order.filter((v, i) => v === i).length} من ${items.length}` : ''}` : 'الترتيب الصحيح'}
        </h4>
        {order ? order.map((item, i) => (
          <div key={i} className={`${row} anim-rise !gap-4 !px-4 !text-2xl ${!team ? 'border-gold bg-gold/15' : item === i ? 'border-ahli bg-ahli/30' : 'border-danger bg-danger/25'}`} style={{ animationDelay: `${i * 0.12}s` }}>
            <span className="gold-fill grid size-10 shrink-0 place-items-center rounded-full text-xl font-extrabold">{i + 1}</span>
            <span className="min-w-0 flex-1 leading-tight">{items[item]}</span>
            {team && (item === i ? <Check className="size-8 shrink-0 text-ahli" strokeWidth={4} /> : <X className="size-8 shrink-0 text-danger" strokeWidth={4} />)}
          </div>
        )) : <p className="grid flex-1 place-items-center text-3xl opacity-70">لم يُرسل</p>}
      </div>
    )
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-[104rem] flex-1 gap-5">
        {column(orderOf(g, 'ahli'), 'ahli')}
        {column(items.map((_, i) => i))}
        {column(orderOf(g, 'nassr'), 'nassr')}
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[104rem] flex-1 gap-8">
      <div className={panel}>
        <div className="relative flex shrink-0 items-center justify-center">
          <span className="absolute right-0 flex gap-4 text-xl font-bold">
            {(['ahli', 'nassr'] as const).map((t) => g.guesses[t] && (
              <span key={t} className="anim-rise flex items-center gap-1" style={{ color: TEAMS[t].color }}><Check className="size-6" strokeWidth={4} /> {TEAMS[t].name}</span>
            ))}
          </span>
          <h4 className="text-2xl font-bold text-gold-light">العناصر المخلوطة</h4>
          {canGuess(g) && (
            <button onClick={() => act.run({ type: 'guessQr' })} className="absolute left-0 rounded-full border-2 border-gold/50 px-5 text-xl font-bold hover:bg-gold/20">باركود الفرق</button>
          )}
        </div>
        {SHUFFLE.map((item) => {
          const used = shown.includes(item)
          return (
            <button
              key={item}
              disabled={used || locked}
              onClick={() => place(item)}
              className={`${row} ${used ? 'border-dashed border-white/15 text-white/25' : 'border-white/25 bg-white/10 hover:border-gold-light hover:bg-gold/20'}`}
            >
              {items[item]}
            </button>
          )
        })}
      </div>

      <div className={panel}>
        <div className="relative flex shrink-0 items-center justify-center">
          <h4 className="text-2xl font-bold text-gold-light">الترتيب الصحيح</h4>
          {full && !locked && (
            <button onClick={check} className="gold-fill anim-rise absolute left-0 rounded-full px-7 py-0.5 text-xl font-bold hover:brightness-110">
              تحقّق
            </button>
          )}
        </div>
        {shown.map((item, i) => {
          const good = locked && item === i
          const bad = checking && item !== i
          return (
            <button
              key={i}
              disabled={locked || item === null}
              onClick={() => setSlots(slots.with(i, null))}
              className={`${row} ${good ? 'border-ahli bg-ahli/30' : bad ? 'anim-shake border-danger bg-danger/25' : item === null ? 'border-dashed border-gold/40' : 'border-gold bg-gold/15'}`}
            >
              <span className="gold-fill grid size-11 shrink-0 place-items-center rounded-full text-2xl font-extrabold">{i + 1}</span>
              {item !== null && <span className="anim-rise">{items[item]}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ---------- 5: الجرس ---------- */
function Buzzer({ g, act }: RoundProps) {
  const first = g.buzzed
  const open = canBuzz(g)
  const press = (team: Team) => act.run({ type: 'buzz', team })

  const button = (t: Team, key: string) => {
    const won = first === t
    return (
      <div style={{ '--c': TEAMS[t].color } as CSSProperties} className={`flex flex-col items-center gap-2 transition duration-500 ${first && !won ? 'opacity-30' : ''}`}>
        <div className="relative size-44">
          {won && <i className="anim-ripple absolute inset-0 rounded-full border-[0.6rem] border-(--c)" />}
          {won && <i className="anim-ripple absolute inset-0 rounded-full border-[0.6rem] border-(--c) [animation-delay:.4s]" />}
          <button
            onClick={() => press(t)}
            disabled={!open}
            aria-label={`جرس ${TEAMS[t].name}`}
            className={`relative grid size-full place-items-center rounded-full border-[0.6rem] border-white/30 bg-(--c) text-ink shadow-[inset_0_-1rem_1.5rem_rgb(0_0_0/0.35),0_0_2.5rem_var(--c)] transition active:scale-90 ${won ? 'scale-110' : 'enabled:hover:scale-105'}`}
          >
            <Bell className={`size-20 ${won ? 'anim-shake' : ''}`} strokeWidth={2.4} />
          </button>
        </div>
        <span className="font-display text-2xl font-bold">
          {TEAMS[t].name} <kbd className="rounded-md bg-white/15 px-2 font-display text-lg">{key}</kbd>
        </span>
      </div>
    )
  }

  return (
    <div className="mx-auto grid w-full max-w-[104rem] shrink-0 grid-cols-[auto_1fr_auto] items-center gap-6 px-10">
      {button('ahli', 'L')}
      <div className="flex flex-col items-center gap-2 text-center">
        {first ? (
          <>
            <p className="anim-rise font-display text-4xl font-extrabold">
              <span style={{ color: TEAMS[first].color }}>{TEAMS[first].name}</span> ضغط أولاً!
            </p>
            <OralAnswer g={g} act={act} />
          </>
        ) : !g.revealed && (
          <p className="font-display text-4xl font-bold text-gold-light">من يضغط الجرس أولاً؟</p>
        )}
      </div>
      {button('nassr', 'A')}
    </div>
  )
}

/* ---------- 6: الخمسة الأكثر شيوعاً ---------- */
function TopFive({ g, act, q }: RoundProps) {
  const opened = g.picks
  const finished = g.revealed || g.closed

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[84rem] flex-1 flex-col gap-3">
      {q.board!.map((text, i) => {
        const mine = opened.includes(i)
        const show = mine || g.revealed
        return (
          <button
            key={i}
            disabled={show}
            onClick={() => act.run({ type: 'pick', i })}
            className={`glass flex min-h-0 flex-1 items-center gap-6 rounded-2xl border-[0.2rem] px-6 font-display text-4xl font-bold transition duration-300 ${
              mine ? 'border-gold-light bg-gold/25' : show ? 'border-white/20 opacity-70' : 'border-gold/50 hover:scale-[1.01] hover:border-gold-light'
            }`}
          >
            <span className="gold-fill grid size-12 shrink-0 place-items-center rounded-full text-3xl font-extrabold">{i + 1}</span>
            {show ? (
              <>
                <span className="anim-rise flex-1 text-start">{text}</span>
                <span className="anim-rise text-gold-light tabular-nums">{BOARD_POINTS[i]}</span>
              </>
            ) : (
              <span className="h-2 flex-1 rounded-full bg-gold/20" />
            )}
          </button>
        )
      })}
      <div className="flex h-12 shrink-0 items-center justify-center">
        {!finished && (
          <button onClick={() => act.run({ type: 'judge', ok: false })} className="flex items-center gap-2 rounded-full border-2 border-danger/70 bg-danger/15 px-7 py-1 text-xl font-bold hover:bg-danger/40">
            <X className="size-6" /> ليست في القائمة
          </button>
        )}
      </div>
    </div>
  )
}

/* ---------- 7: الدقيقة الذهبية ---------- */
function Rush({ g, act, q }: RoundProps) {
  const chain = q.chain!
  const results = g.results
  const at = results.length
  const value = valueOf(g)
  const streak = value / q.points - 1
  const started = g.running || g.time < ROUNDS[g.round].seconds
  const over = g.revealed || g.closed || g.time === 0
  const answer = (ok: boolean) => act.run({ type: 'judge', ok })

  const dots = (
    <div className="flex shrink-0 items-center justify-center gap-3">
      {chain.map((_, i) => (
        <i
          key={i}
          className={`h-4 rounded-full transition-all duration-300 ${i < at ? (results[i] ? 'w-20 bg-ahli shadow-[0_0_1rem_#10B981]' : 'w-20 bg-danger') : i === at && !over ? 'w-28 bg-gold-light' : 'w-20 bg-white/20'}`}
        />
      ))}
    </div>
  )

  if (over)
    return (
      <section className="flex min-h-0 flex-col gap-5">
        <h3 className="text-center font-display text-4xl font-extrabold text-gold-light">
          {TEAMS[g.active].name}: {results.filter(Boolean).length} إجابات صحيحة من {chain.length}
        </h3>
        <ul className="mx-auto grid min-h-0 w-full max-w-[104rem] flex-1 grid-cols-2 grid-rows-3 gap-4">
          {chain.map(([text, ans], i) => (
            <li
              key={i}
              className={`glass flex min-h-0 flex-col justify-center rounded-2xl border-2 px-8 ${i >= at ? 'border-white/20' : results[i] ? 'border-ahli' : 'border-danger'}`}
            >
              <span className="text-2xl text-alabaster/85">{text}</span>
              <span className="font-display text-4xl font-extrabold text-gold-light">{ans}</span>
            </li>
          ))}
        </ul>
      </section>
    )

  if (!started)
    return (
      <section className="flex min-h-0 flex-col items-center justify-center gap-8 text-center">
        <h3 className="font-display text-6xl font-extrabold">
          دقيقة <span style={{ color: TEAMS[g.active].color }}>{TEAMS[g.active].name}</span> الذهبية
        </h3>
        <p className="text-3xl text-alabaster/85">
          {chain.length} أسئلة متتالية. تبدأ السلسلة من {q.points} نقطة وتزيد مع كل إجابة صحيحة متتالية.
        </p>
        <button onClick={() => act.run({ type: 'timer' })} className="gold-fill rounded-full px-16 py-5 font-display text-5xl font-extrabold transition hover:scale-105">
          انطلق
        </button>
      </section>
    )

  return (
    <section className="flex min-h-0 flex-col gap-5 pt-5">
      <QuestionCard key={at} badge={`السلسلة ×${streak + 1} • ${value} نقطة`}><CardBody card={g.card} text={chain[at][0]} /></QuestionCard>
      {dots}
      <div className={`flex h-20 shrink-0 items-center justify-center ${g.running ? '' : 'pointer-events-none opacity-40'}`}>
        <Judge team={g.active} onOk={() => answer(true)} onBad={() => answer(false)} />
      </div>
    </section>
  )
}
