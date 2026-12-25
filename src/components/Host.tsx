import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUp, Bell, Check, Eye, EyeOff, GripVertical, ListOrdered, MessageSquareText, Minus, Pause, Play, Plus, QrCode, RotateCcw, Trophy, Undo2, X } from 'lucide-react'
import { BOARD_POINTS, MATCHES, ROUNDS, TEAMS, other, type Question, type Team } from '../data'
import { SHUFFLE, STEAL, allSeen, answersOnBoard, canBuzz, canGuess, canJudge, canPrev, isLive, kindOf, questionNo, questionOf, questionsOf, nearest, rushStarted, toDigits, valueOf, type Command } from '../game'
import { localHostKey, post, useFeed, type PlayerState, type HostState, type Status } from '../remote'

const URL_KEY = new URLSearchParams(location.search).get('key')
const PAIR: Team[] = ['ahli', 'nassr']

const btn = 'flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl border-2 px-2 py-1 text-center font-display text-base leading-tight font-bold transition active:scale-95 disabled:opacity-35 [&>svg]:size-5 [&>svg]:shrink-0'
const plain = `${btn} border-white/20 bg-white/10`
const gold = `${btn} border-gold bg-gold/20`
const green = `${btn} border-ahli bg-ahli/25`
const red = `${btn} border-danger bg-danger/25`

function Panel({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-gold/35 bg-black/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-gold-light">{title}</h2>
        {side}
      </div>
      {children}
    </section>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div dir="rtl" className="stage relative grid h-dvh place-items-center p-8 text-center text-xl leading-relaxed">
      <p className="relative">{children}</p>
    </div>
  )
}

function answerLines(q: Question): string[] {
  if (q.answer) return [q.answer]
  if (q.target !== undefined) return [String(q.target)]
  if (q.items) return q.items.map((t, i) => `${i + 1}. ${t}`)
  return []
}

/** لوحة تحكم المقدّم: /host أو ?host=1 */
export default function Host() {
  const [key, setKey] = useState(URL_KEY)
  const [view, setView] = useState<'control' | 'cup' | 'questions'>('control')
  const { data, status, setStatus } = useFeed<HostState>(key)

  // على الجهاز المشغّل نفسه لا حاجة إلى مسح الباركود
  useEffect(() => {
    if (!URL_KEY) localHostKey().then(setKey).catch(() => setStatus('denied'))
  }, [])

  if (status === 'denied') return <Notice>انتهت صلاحية الرابط. امسح الباركود من شاشة العرض من جديد.</Notice>
  if (!data) return <Notice>جارٍ الاتصال. تأكد من أن شاشة العرض مفتوحة.</Notice>

  const { g, canUndo, links } = data
  const q = questionOf(g)
  const kind = kindOf(g)
  const live = isLive(g)
  const chain = kind === 'rush' ? q?.chain : undefined
  const seenNow = chain ? g.seen.includes(g.step) : g.revealed // كُشفت إجابة السؤال الحالي
  const playing = g.screen === 'game'
  const rival = other(g.active)
  const run = (c: Command) => () => {
    navigator.vibrate?.(25)
    post('command', key!, c).then((r) => r.status === 403 && setStatus('denied')).catch(() => setStatus('retry'))
  }
  const go = (c: Command) => () => {
    run(c)()
    setView('control')
  }

  const title = playing ? ROUNDS[g.round].name : { menu: 'اختر مباراة', lobby: MATCHES[g.match].title, victory: 'التتويج' }[g.screen as 'menu']
  const nextLabel = g.screen === 'lobby' ? 'ابدأ الجولة الأولى' : g.intro ? 'تخطي المقدمة' : g.opening ? 'اعرض السؤال الآن' : playing && !q ? 'افتح التالية' : !chain ? 'التالي' : g.q < questionsOf(g).length - 1 ? 'دقيقة الفريق التالي' : 'إنهاء الجولة'
  const wrongLabel =
    kind === 'rush' ? 'خطأ - تنقطع السلسلة'
      : kind === 'top5' ? `ليست في القائمة - الدور لـ ${TEAMS[rival].name}`
        : g.tries === 0 && !g.revealed ? `خطأ - فرصة سرقة لـ ${TEAMS[rival].name} (+${STEAL})`
          : 'خطأ - إغلاق السؤال'
  const idle = g.screen === 'victory' ? 'انتهت البطولة' : g.screen === 'lobby' ? 'جاهز للبدء' : g.intro ? 'مقدمة الجولة على الشاشة' : g.opening ? `يُفتح الفانوس ${g.lanterns.indexOf(g.q) + 1}...` : `${TEAMS[g.active].name} يختار فانوساً`

  const control = (
    <>
      {/* السؤال والدور */}
      <section className="flex flex-col gap-3 rounded-2xl border-2 border-gold bg-alabaster p-3 text-ink">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full px-4 py-1 font-display font-bold" style={{ background: TEAMS[g.active].color }}>الدور: {TEAMS[g.active].name}</span>
          <button disabled={!playing} onClick={run({ type: 'turn' })} className={`${btn} min-h-10 border-ink/40`}><ArrowLeftRight /> تبديل الدور</button>
        </div>
        <p className="font-display text-xl leading-snug font-bold">{live && q ? (chain ? chain[g.step][0] : q.text) : idle}</p>
        {live && q && (
          <div className="rounded-xl bg-ink/8 p-3">
            <p className="text-sm font-bold">الإجابة الصحيحة • {seenNow ? 'مكشوفة للجمهور' : 'مخفية عن الجمهور'}</p>
            {answerLines(q).map((a) => <p key={a} className="font-display text-xl font-extrabold">{a}</p>)}
            {q.options && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {q.options.map((o, i) => (
                  <button key={o} disabled={g.revealed || g.seen.includes(i)} onClick={run({ type: 'option', i })} className={`${btn} border-ink bg-ink text-alabaster`}>كشف {'أبجد'[i]}</button>
                ))}
                <button disabled={g.revealed || g.seen.length === q.options.length} onClick={run({ type: 'optionsAll' })} className={`${btn} gold-fill col-span-2 border-transparent`}><Eye /> كشف الكل</button>
                <button disabled={g.revealed || !g.seen.length} onClick={run({ type: 'optionsHide' })} className={`${btn} col-span-2 border-ink/40`}><EyeOff /> إخفاء الخيارات</button>
              </div>
            )}
            {q.options?.map((o, i) => (
              <button key={o} disabled={!canJudge(g) || g.revealed || !g.seen.includes(i) || g.picks.includes(i)} onClick={run({ type: 'pick', i })}
                className={`${btn} mt-2 w-full justify-start px-4 text-start ${i === q.correct ? 'border-ahli bg-ahli/25' : 'border-ink/25'}`}>
                {'أبجد'[i]}. {o} {i === q.correct && <Check />}{g.picks.includes(i) && <X />}
              </button>
            ))}
            {q.board?.map((b, i) => (
              <button key={b} disabled={!canJudge(g) || g.picks.includes(i)} onClick={run({ type: 'pick', i })}
                className={`${btn} mt-2 w-full justify-between px-4 text-start ${g.picks.includes(i) ? 'border-ahli bg-ahli/25' : 'border-ink/25'}`}>
                <span>{i + 1}. {b}</span><span className="tabular-nums">+{BOARD_POINTS[i]}</span>
              </button>
            ))}
            {chain && (
              <>
                <p className="font-display text-xl font-extrabold">{chain[g.step][1]}</p>
                <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <button disabled={g.step === 0} onClick={run({ type: 'stepPrev' })} className={`${btn} border-ink/40`}><ArrowRight /> السابق</button>
                  <span className="px-2 text-center font-display font-bold tabular-nums">
                    {g.step + 1} من {chain.length}
                    {g.results[g.step] != null && <b className="block text-sm">{g.results[g.step] ? '✓ صحيحة' : '✗ خاطئة'}</b>}
                  </span>
                  <button disabled={g.step === chain.length - 1} onClick={run({ type: 'stepNext' })} className={`${btn} border-ink bg-ink text-alabaster`}>التالي <ArrowLeft /></button>
                </div>
              </>
            )}
          </div>
        )}
        {live && (
          <p className="text-sm font-bold">
            على الشاشة الآن: {chain && seenNow ? 'إجابة السؤال الحالي' : { listen: 'لافتة «استمع للسؤال من المقدم»', question: 'نص السؤال', answer: 'الإجابة الصحيحة' }[g.card]}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button disabled={!live || (g.revealed && answersOnBoard(g))} onClick={run({ type: 'question' })} className={`${btn} min-h-14 border-ink bg-ink text-alabaster`}>
            {g.card === 'question' && !g.revealed ? <EyeOff /> : <MessageSquareText />}
            {g.card === 'answer' ? 'الرجوع إلى السؤال' : g.card === 'listen' ? 'عرض السؤال على الشاشة' : g.revealed ? 'العودة إلى الإجابة' : 'إخفاء السؤال'}
          </button>
          <button disabled={!live || (chain ? seenNow || !rushStarted(g) : g.revealed && (g.card === 'answer' || answersOnBoard(g)))} onClick={run({ type: 'reveal' })} className={`${btn} gold-fill min-h-14 border-transparent`}><Eye /> كشف الإجابة</button>
        </div>
      </section>

      {/* الفانوس */}
      {playing && kind === 'vault' && (
        <Panel title="لوحة الفوانيس">
          <div className="grid grid-cols-4 gap-2">
            {g.lanterns.map((qi, n) => {
              const used = g.done.includes(qi)
              const now = g.q === qi
              return (
                <button key={n} aria-label={`الفانوس ${n + 1}`} disabled={used || now || g.intro || g.opening} onClick={run({ type: 'open', i: qi })} className={`${now ? green : used ? plain : gold} text-xl`}>
                  {n + 1} {used && <Check />}
                </button>
              )
            })}
          </div>
          <p className="text-sm">أي فريق يختار أي فانوس. لتغيير الفريق استخدم «تبديل الدور».</p>
        </Panel>
      )}

      {/* الحكم والمؤقت */}
      <Panel title="الحكم" side={<span dir="ltr" className={`font-display text-2xl font-extrabold tabular-nums ${g.time <= 10 ? 'text-danger' : ''}`}>{String(Math.floor(g.time / 60)).padStart(2, '0')}:{String(g.time % 60).padStart(2, '0')}</span>}>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={!live} onClick={run({ type: 'timer' })} className={gold}>{g.running ? <Pause /> : <Play />} {g.running ? 'إيقاف المؤقت' : 'تشغيل المؤقت'}</button>
          <button disabled={!live} onClick={run({ type: 'timerReset' })} className={plain}><RotateCcw /> إعادة ضبط</button>
        </div>
        {kind === 'top5'
          ? <p className="text-sm">للإجابة الصحيحة اضغط عليها في القائمة أعلاه.</p>
          : <button disabled={!canJudge(g)} onClick={run({ type: 'judge', ok: true })} className={`${green} min-h-14 text-lg`}><Check /> {g.tries > 0 ? 'سرقة ناجحة' : 'إجابة صحيحة'} لـ {TEAMS[g.active].name} (+{valueOf(g)})</button>}
        <button disabled={!canJudge(g)} onClick={run({ type: 'judge', ok: false })} className={`${red} min-h-14 text-lg`}><X /> {wrongLabel}</button>
      </Panel>

      {/* النقاط */}
      <div className="grid grid-cols-2 gap-3">
        {PAIR.map((t) => (
          <section key={t} className="flex min-w-0 flex-col gap-2 rounded-2xl border-2 bg-black/30 p-3 text-center" style={{ borderColor: g.active === t ? TEAMS[t].color : 'rgb(255 255 255 / .15)' }}>
            <h2 className="font-display text-lg font-bold">{TEAMS[t].name}</h2>
            <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
              <button disabled={g.screen === 'menu'} aria-label={`خصم 10 من ${TEAMS[t].name}`} onClick={run({ type: 'adjust', team: t, points: -10 })} className={plain}><Minus /></button>
              <output className="font-display text-3xl font-extrabold tabular-nums" style={{ color: TEAMS[t].color }}>{g.scores[t]}</output>
              <button disabled={g.screen === 'menu'} aria-label={`إضافة 10 إلى ${TEAMS[t].name}`} onClick={run({ type: 'adjust', team: t, points: 10 })} className={plain}><Plus /></button>
            </div>
            <button disabled={!playing} onClick={run({ type: 'award', team: t, points: 100 })} className={green}>+100 صح</button>
            <button disabled={!playing} onClick={run({ type: 'award', team: t, points: STEAL })} className={gold}>+{STEAL} سرقة</button>
          </section>
        ))}
      </div>

      {/* من الأقرب: تقديرات الفرق */}
      {playing && kind === 'closest' && (
        <Panel title="تقديرات الفرق" side={<span className="text-sm font-bold">{g.shown || g.revealed ? 'معروضة على الشاشة' : 'مخفية عن الشاشة'}</span>}>
          {PAIR.map((t) => (
            <form
              key={`${t}-${g.q}-${g.guesses[t]}`}
              className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                run({ type: 'guess', team: t, value: toDigits(String(new FormData(e.currentTarget).get('guess'))) })()
              }}
            >
              <span className="font-display font-bold" style={{ color: TEAMS[t].color }}>{TEAMS[t].name}</span>
              <input name="guess" dir="ltr" inputMode="numeric" autoComplete="off" aria-label={`تقدير ${TEAMS[t].name}`} placeholder="لم يُرسل" defaultValue={g.guesses[t]} readOnly={!canGuess(g)}
                className={`min-h-12 w-full min-w-0 rounded-xl border-2 bg-black/40 px-3 text-center font-display text-2xl font-extrabold tabular-nums placeholder:text-base placeholder:text-white/50 ${nearest(g).includes(t) ? 'border-ahli' : 'border-white/20'}`} />
              <button disabled={!canGuess(g)} className={plain}>حفظ</button>
            </form>
          ))}
          <p className="text-sm">الإطار الأخضر للأقرب. امسح الرقم ثم احفظ ليرسل الفريق من جديد.</p>
          <button disabled={!canGuess(g) || !nearest(g).length} onClick={run({ type: 'showGuesses' })} className={`${btn} gold-fill min-h-14 border-transparent text-lg`}><Eye /> عرض إجابات الفرق</button>
          <button onClick={run({ type: 'guessQr' })} className={g.guessQr ? red : gold}><QrCode /> {g.guessQr ? 'إيقاف باركود من الأقرب' : 'تشغيل باركود من الأقرب على الشاشة'}</button>
          {links && (
            <div className="grid grid-cols-2 gap-2">
              {PAIR.map((t) => <a key={t} href={links.closest[t]} target="_blank" rel="noreferrer" className={`${plain} text-sm`}>رابط تقدير {TEAMS[t].name}</a>)}
            </div>
          )}
        </Panel>
      )}

      {/* رتّبها: ترتيب الفريقين من الجوال */}
      {playing && kind === 'order' && (
        <Panel title="العناصر المخلوطة" side={<span className="text-sm font-bold">ظهر {g.seen.length} من {SHUFFLE.length}</span>}>
          <div className="grid grid-cols-3 gap-2">
            <button disabled={!live || g.revealed || allSeen(g)} onClick={run({ type: 'optionNext' })} className={gold}><Eye /> كشف التالي</button>
            <button disabled={!live || g.revealed || allSeen(g)} onClick={run({ type: 'optionsAll' })} className={gold}>كشف الكل</button>
            <button disabled={!live || g.revealed || !g.seen.length} onClick={run({ type: 'optionsHide' })} className={plain}><RotateCcw /> إعادة ضبط</button>
          </div>
          <p className="text-sm">يفتح الترتيب على جوالات الفريقين بعد كشف كل العناصر.</p>
        </Panel>
      )}
      {playing && kind === 'order' && (
        <Panel title="ترتيب الفرق">
          <p className="text-sm">عند عرض الإجابات تُضاف {q?.points} نقطة تلقائياً لكل فريق رتّبها كاملة.</p>
          <div className="grid grid-cols-2 gap-2">
            {PAIR.map((t) => (
              <button key={t} disabled={!canGuess(g) || !g.guesses[t]} onClick={run({ type: 'guess', team: t, value: '' })} className={btn} style={{ borderColor: TEAMS[t].color }}>
                {g.guesses[t] ? <><RotateCcw /> {TEAMS[t].name} أرسل - مسح</> : `${TEAMS[t].name}: لم يُرسل`}
              </button>
            ))}
            {links && PAIR.map((t) => <a key={t} href={links.order[t]} target="_blank" rel="noreferrer" className={`${plain} text-sm`}>رابط ترتيب {TEAMS[t].name}</a>)}
          </div>
          <button disabled={!canGuess(g)} onClick={run({ type: 'showGuesses' })} className={`${btn} gold-fill min-h-14 border-transparent text-lg`}><Eye /> عرض الإجابات</button>
          <button onClick={run({ type: 'guessQr' })} className={g.guessQr ? red : gold}><QrCode /> {g.guessQr ? 'إيقاف باركود الترتيب' : 'تشغيل باركود الترتيب على الشاشة'}</button>
        </Panel>
      )}

      {/* جرس اللاعبين */}
      {kind !== 'closest' && kind !== 'order' && <Panel title="جرس اللاعبين" side={
        <span className="text-sm font-bold" style={{ color: g.buzzed ? TEAMS[g.buzzed].color : undefined }}>
          {g.buzzed ? `${TEAMS[g.buzzed].name} ضغط أولاً` : canBuzz(g) ? 'مفتوح، بانتظار الضغط' : kind === 'buzzer' && playing ? 'مغلق' : 'يعمل في جولة الجرس'}
        </span>}>
        <button onClick={run({ type: 'buzzQr' })} className={g.buzzQr ? red : gold}><QrCode /> {g.buzzQr ? 'إيقاف باركود الجرس' : 'تشغيل باركود الجرس على الشاشة'}</button>
        <div className="grid grid-cols-2 gap-2">
          {PAIR.map((t) => (
            <button key={t} disabled={!canBuzz(g)} onClick={run({ type: 'buzz', team: t })} className={btn} style={{ borderColor: TEAMS[t].color }}><Bell /> جرس {TEAMS[t].name}</button>
          ))}
          {links && PAIR.map((t) => (
            <a key={t} href={links.buzz[t]} target="_blank" rel="noreferrer" className={`${plain} text-sm`}>رابط لاعب {TEAMS[t].name}</a>
          ))}
        </div>
        {kind === 'buzzer' && <button disabled={!g.buzzed || g.closed} onClick={run({ type: 'buzzReset' })} className={plain}><RotateCcw /> إعادة فتح الجرس</button>}
      </Panel>}
    </>
  )

  const cup = (
    <Panel title="البطولة">
      <p className="text-sm">اختيار مباراة أو العودة للقائمة يصفّر النقاط، ويمكن التراجع عنه.</p>
      {MATCHES.map((m, i) => (
        <button key={m.title} onClick={go({ type: 'match', i })} className={g.screen !== 'menu' && g.match === i ? green : gold}>مباراة {m.title}</button>
      ))}
      <button disabled={g.screen === 'menu'} onClick={go({ type: 'crown' })} className={`${btn} gold-fill border-transparent`}><Trophy /> شاشة التتويج</button>
      <button onClick={go({ type: 'home' })} className={red}>القائمة الرئيسية</button>
    </Panel>
  )

  const questions = (
    <Panel title={`أسئلة ${ROUNDS[g.round].name}`}>
      {!playing && <p>ابدأ جولة لعرض أسئلتها.</p>}
      {playing && questionsOf(g).map((x, i) => (
        <button key={i} onClick={go({ type: 'open', i })} className={`${g.q === i ? green : g.done.includes(i) ? plain : gold} justify-between px-4 text-start`}>
          <span>{i + 1}. {x.text}{x.chain && ` (${i + 1})`}</span>{g.done.includes(i) && <Check />}
        </button>
      ))}
    </Panel>
  )

  const tab = 'flex min-w-0 flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-bold disabled:opacity-35 [&>svg]:size-5'

  return (
    <div dir="rtl" className="stage relative h-dvh overflow-hidden">
      <div className="relative mx-auto flex h-full max-w-5xl flex-col">
        <header className="flex shrink-0 flex-col gap-2 border-b border-gold/40 bg-black/30 p-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="truncate font-display text-lg font-bold">
              <span className="text-gold-light">{title}</span>
              {playing && ` • السؤال ${questionNo(g)} من ${questionsOf(g).length}`}
            </h1>
            <span className="flex shrink-0 items-center gap-1.5 text-xs">
              <i className={`size-2.5 rounded-full ${status === 'on' ? 'bg-ahli' : 'anim-live bg-danger'}`} />
              {status === 'on' ? 'متصل' : 'يعيد الاتصال'}
            </span>
          </div>
          <nav aria-label="الجولات" className="grid grid-cols-8 gap-1.5">
            {ROUNDS.map((r, i) => (
              <button key={r.kind} title={r.name} aria-label={`${r.ordinal}: ${r.name}`} disabled={g.screen === 'menu'} onClick={go({ type: 'round', i })}
                className={`${btn} min-h-11 px-0 ${playing && g.round === i ? 'gold-fill border-transparent' : 'border-gold/40 bg-white/5'}`}>ج{i + 1}</button>
            ))}
            <button title="التتويج" aria-label="ج8: التتويج" disabled={g.screen === 'menu'} onClick={go({ type: 'crown' })}
              className={`${btn} min-h-11 gap-0.5 px-0 ${g.screen === 'victory' ? 'gold-fill border-transparent' : 'border-gold/40 bg-white/5'}`}>ج8</button>
          </nav>
          <div className="grid grid-cols-2 gap-2">
            <button disabled={!canPrev(g)} onClick={run({ type: 'prev' })} className={plain}><ArrowRight /> {chain ? 'الدقيقة السابقة' : 'السابق'}</button>
            <button disabled={!playing && g.screen !== 'lobby'} onClick={run({ type: 'next' })} className={`${btn} gold-fill border-transparent`}>{nextLabel} <ArrowLeft /></button>
          </div>
        </header>

        <main className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-3 lg:grid-cols-2">
          {view === 'cup' || (g.screen === 'menu' && view === 'control') ? cup : view === 'questions' ? questions : control}
        </main>

        <footer className="flex shrink-0 flex-col gap-2 border-t border-gold/40 bg-black/40 p-3">
          <div className="grid grid-cols-2 gap-2">
            <button disabled={!canUndo} onClick={run({ type: 'undo' })} className={plain}><Undo2 /> تراجع</button>
            <button onClick={run({ type: 'hide' })} className={g.hidden ? red : plain}>{g.hidden ? <Eye /> : <EyeOff />} {g.hidden ? 'إظهار الشاشة' : 'إخفاء الشاشة'}</button>
          </div>
          <nav className="grid grid-cols-4 gap-1">
            <button disabled={!playing || g.round === 0} onClick={go({ type: 'round', i: g.round - 1 })} className={tab}><ArrowRight /> الجولة السابقة</button>
            <button onClick={() => setView(view === 'cup' ? 'control' : 'cup')} className={`${tab} ${view === 'cup' ? 'bg-gold/30' : ''}`}><Trophy /> البطولة</button>
            <button onClick={() => setView(view === 'questions' ? 'control' : 'questions')} className={`${tab} ${view === 'questions' ? 'bg-gold/30' : ''}`}><ListOrdered /> الأسئلة</button>
            <button disabled={!playing} onClick={go(g.round < ROUNDS.length - 1 ? { type: 'round', i: g.round + 1 } : { type: 'crown' })} className={tab}><ArrowLeft /> الجولة التالية</button>
          </nav>
        </footer>
      </div>
    </div>
  )
}

/** جرس اللاعب على جواله: /buzz */
export function BuzzPage() {
  const { data, status, setStatus } = useFeed<PlayerState>(URL_KEY ?? '')
  if (status === 'denied') return <Notice>انتهت صلاحية الرابط. امسح باركود الجرس من جديد.</Notice>
  if (!data) return <Notice>جارٍ الاتصال بشاشة العرض...</Notice>
  if (data.guess.kind === 'order') return <OrderScreen data={data} status={status} setStatus={setStatus} />

  const team = TEAMS[data.team]
  const press = () => {
    if (!data.open) return
    navigator.vibrate?.(80)
    post('buzz', URL_KEY ?? '', {}).catch(() => setStatus('retry'))
  }
  const text = data.first === data.team ? 'أنتم الأسرع!' : data.first ? `سبقكم ${TEAMS[data.first].name}` : data.open ? 'اضغط الآن!' : 'انتظر فتح الجرس'
  return (
    <main dir="rtl" className="stage relative flex h-dvh flex-col items-center justify-center gap-10 overflow-hidden p-6 text-center">
      <h1 className="relative font-display text-4xl font-extrabold" style={{ color: team.color }}>جرس {team.name}</h1>
      {/* pointerdown أسرع من click، وتكرار الضغط لا أثر له */}
      <button onPointerDown={press} onClick={press} disabled={!data.open} aria-label={`جرس ${team.name}`}
        className={`relative grid size-72 touch-manipulation place-items-center rounded-full border-8 border-white/40 text-ink transition active:scale-90 ${data.open || data.first === data.team ? '' : 'opacity-35'}`}
        style={{ background: team.color, boxShadow: data.open || data.first === data.team ? `0 0 4rem ${team.color}` : undefined }}>
        <Bell className="size-32" strokeWidth={2.4} />
      </button>
      <p aria-live="assertive" className="relative font-display text-3xl font-bold">{status === 'retry' ? 'يعيد الاتصال...' : text}</p>
    </main>
  )
}

/** إدخال تقدير الفريق في جولة «من الأقرب»: /closest */
export function ClosestPage() {
  const { data, status, setStatus } = useFeed<PlayerState>(URL_KEY ?? '')
  if (status === 'denied') return <Notice>انتهت صلاحية الرابط. امسح باركود «من الأقرب» من جديد.</Notice>
  if (!data) return <Notice>جارٍ الاتصال بشاشة العرض...</Notice>
  if (data.guess.kind === 'order') return <OrderScreen data={data} status={status} setStatus={setStatus} />

  const team = TEAMS[data.team]
  const { id, question, sent, kind } = data.guess
  const open = data.guess.open && kind === 'closest'
  return (
    <main dir="rtl" className="stage relative flex h-dvh flex-col items-center justify-center gap-6 overflow-hidden p-6 text-center">
      <h1 className="relative font-display text-3xl font-extrabold" style={{ color: team.color }}>تقدير {team.name}</h1>
      {open && question && <p className="question-card relative w-full max-w-md rounded-2xl p-6 font-display text-xl leading-snug font-bold">{question}</p>}
      {kind === 'closest' && sent[data.team] ? (
        <p className="relative flex items-center gap-3 font-display text-3xl font-bold"><Check className="size-9 text-ahli" strokeWidth={4} /> تم إرسال تقديركم</p>
      ) : open ? (
        <form
          key={id}
          className="relative flex w-full max-w-md flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            const value = toDigits(String(new FormData(e.currentTarget).get('guess')))
            if (value) post('guess', URL_KEY ?? '', { value }).then((r) => r.status === 403 && setStatus('denied')).catch(() => setStatus('retry'))
          }}
        >
          <input name="guess" dir="ltr" inputMode="numeric" autoComplete="off" required aria-label="تقديركم بالأرقام" placeholder="؟"
            className="w-full rounded-2xl border-2 bg-black/40 py-3 text-center font-display text-6xl font-extrabold tabular-nums placeholder:text-white/30" style={{ borderColor: team.color }} />
          <button className="gold-fill rounded-2xl py-4 font-display text-2xl font-extrabold transition active:scale-95">إرسال</button>
          <p className="text-sm">لا يمكن تعديل الرقم بعد الإرسال.</p>
        </form>
      ) : (
        <p className="relative font-display text-2xl font-bold">انتظر سؤال «من الأقرب»</p>
      )}
      {status === 'retry' && <p className="relative text-danger">تعذّر الاتصال، تجري إعادة المحاولة...</p>}
    </main>
  )
}

/** ترتيب عناصر جولة «رتّبها» على جوال الفريق: /order */
export function OrderPage() {
  const { data, status, setStatus } = useFeed<PlayerState>(URL_KEY ?? '')
  if (status === 'denied') return <Notice>انتهت صلاحية الرابط. امسح باركود «رتّبها» من جديد.</Notice>
  if (!data) return <Notice>جارٍ الاتصال بشاشة العرض...</Notice>
  return <OrderScreen data={data} status={status} setStatus={setStatus} />
}

/** تظهر أيضاً لمن مسح باركود الجرس أو التقدير سابقاً، ما دامت جولة «رتّبها» جارية. */
function OrderScreen({ data, status, setStatus }: { data: PlayerState; status: Status; setStatus: (s: Status) => void }) {
  const team = TEAMS[data.team]
  const { id, question, items, sent, kind, open } = data.guess
  const send = (value: string) =>
    post('guess', URL_KEY ?? '', { value }).then((r) => r.status === 403 && setStatus('denied')).catch(() => setStatus('retry'))
  return (
    <main dir="rtl" className="stage relative h-dvh overflow-y-auto">
      <div className="relative mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-4 p-4 text-center">
        <h1 className="font-display text-3xl font-extrabold" style={{ color: team.color }}>ترتيب {team.name}</h1>
        {kind === 'order' && sent[data.team] ? (
          <p className="flex items-center gap-3 font-display text-3xl font-bold"><Check className="size-9 text-ahli" strokeWidth={4} /> تم إرسال ترتيبكم</p>
        ) : kind === 'order' && open ? (
          <>
            {question && <p className="question-card w-full rounded-2xl p-4 font-display text-lg leading-snug font-bold">{question}</p>}
            <OrderForm key={id} items={items} color={team.color} onSend={send} />
          </>
        ) : (
          <p className="font-display text-2xl font-bold">{kind === 'order' ? 'انتظر كشف العناصر على الشاشة' : 'انتظر سؤال «رتّبها»'}</p>
        )}
        {status === 'retry' && <p className="text-danger">تعذّر الاتصال، تجري إعادة المحاولة...</p>}
      </div>
    </main>
  )
}

/** قائمة واحدة تُرتَّب بالسحب أو بالسهمين. القيمة المُرسلة هي مواقع العناصر كما وصلت. */
function OrderForm({ items, color, onSend }: { items: string[]; color: string; onSend: (value: string) => void }) {
  const [order, setOrder] = useState(() => items.map((_, i) => i))
  const [drag, setDrag] = useState<{ id: number; from: number; y: number; dy: number; step: number } | null>(null)
  const last = items.length - 1
  const to = drag ? Math.min(last, Math.max(0, drag.from + Math.round(drag.dy / drag.step))) : 0
  const move = (from: number, target: number) => {
    const next = [...order]
    next.splice(target, 0, ...next.splice(from, 1))
    setOrder(next)
  }
  // القائمة لا يُعاد ترتيبها إلا عند الإفلات، وأثناء السحب تتحرك الصفوف بصرياً فقط
  const offset = (i: number) => {
    if (!drag) return 0
    if (i === drag.from) return Math.min((last - i) * drag.step, Math.max(-i * drag.step, drag.dy))
    return i > drag.from && i <= to ? -drag.step : i < drag.from && i >= to ? drag.step : 0
  }
  const arrow = 'grid size-11 shrink-0 place-items-center rounded-lg border-2 border-white/25 bg-white/10 active:scale-90 disabled:opacity-25'
  return (
    <div className="flex w-full flex-col gap-3">
      <p className="text-sm">اسحب العناصر لترتيبها، أو استخدم السهمين.</p>
      <ol className="flex flex-col gap-2">
        {order.map((item, i) => {
          const held = drag?.from === i
          return (
            <li
              key={item}
              onPointerDown={(e) => {
                if (drag || e.button !== 0 || (e.target as Element).closest('button')) return
                const [a, b] = e.currentTarget.parentElement!.children as unknown as HTMLElement[]
                e.currentTarget.setPointerCapture(e.pointerId)
                navigator.vibrate?.(15)
                setDrag({ id: e.pointerId, from: i, y: e.clientY, dy: 0, step: b.offsetTop - a.offsetTop })
              }}
              onPointerMove={(e) => drag?.id === e.pointerId && setDrag({ ...drag, dy: e.clientY - drag.y })}
              onPointerUp={(e) => {
                if (drag?.id !== e.pointerId) return
                move(drag.from, to)
                setDrag(null)
              }}
              onPointerCancel={(e) => drag?.id === e.pointerId && setDrag(null)}
              style={{ borderColor: color, transform: `translateY(${offset(i)}px)` }}
              className={`flex h-16 cursor-grab touch-none items-center gap-2 rounded-xl border-2 px-2 text-start font-display text-base leading-tight font-bold ${held ? 'relative z-10 bg-royal shadow-2xl' : `bg-white/10 ${drag ? 'transition-transform duration-150' : ''}`}`}
            >
              <GripVertical className="size-5 shrink-0 opacity-60" />
              <span className="gold-fill grid size-8 shrink-0 place-items-center rounded-full">{i + 1}</span>
              <span className="min-w-0 flex-1">{items[item]}</span>
              <button aria-label={`رفع ${items[item]}`} disabled={!!drag || i === 0} onClick={() => move(i, i - 1)} className={arrow}><ArrowUp /></button>
              <button aria-label={`إنزال ${items[item]}`} disabled={!!drag || i === last} onClick={() => move(i, i + 1)} className={arrow}><ArrowDown /></button>
            </li>
          )
        })}
      </ol>
      <button disabled={!!drag} onClick={() => onSend(order.join(''))} className={`${btn} gold-fill min-h-14 border-transparent text-2xl`}>إرسال</button>
      <p className="text-sm">لا يمكن تعديل الترتيب بعد الإرسال.</p>
    </div>
  )
}
