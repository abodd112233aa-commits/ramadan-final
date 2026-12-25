import { BOARD_POINTS, MATCHES, ROUNDS, other, type Question, type Team } from './data'

/** نقاط السرقة بعد خطأ الفريق صاحب الدور. */
export const STEAL = 50

export interface Game {
  screen: 'menu' | 'lobby' | 'game' | 'victory'
  match: number
  round: number
  q: number // ‎-1 = بانتظار اختيار فانوس
  done: number[]
  scores: Record<Team, number>
  starter: Team // صاحب الدور الأصلي للسؤال
  active: Team
  card: 'listen' | 'question' | 'answer' // محتوى بطاقة السؤال على شاشة العرض
  revealed: boolean
  time: number
  running: boolean
  intro: boolean
  hidden: boolean // إخفاء شاشة العرض
  buzzQr: boolean // عرض باركود جرس اللاعبين
  guessQr: boolean // عرض باركود «من الأقرب»
  lanterns: number[] // رقم السؤال داخل كل فانوس، مخلوط عشوائياً
  // تقدّم السؤال الحالي
  opening: boolean // أنيميشن فتح الفانوس
  tries: number
  closed: boolean
  buzzed: Team | null
  picks: number[] // خيارات خاطئة، أو إجابات مكشوفة في الخمسة الأكثر شيوعاً
  seen: number[] // ما كشفه المقدّم من خيارات «اختر الصح» أو عناصر «رتّبها» المخلوطة أو إجابات الدقيقة الذهبية
  step: number // السؤال الحالي في الدقيقة الذهبية
  results: (boolean | null)[] // حكم كل سؤال في الدقيقة الذهبية، وnull لم يُحكم عليه
  guesses: Record<Team, string> // من الأقرب أو رتّبها، والفارغ لم يُرسل بعد
  shown: boolean // عُرضت تقديرات الفرق على الشاشة
  fx: { id: number; team: Team; kind: 'ok' | 'bad' }
}

const FRESH = { card: 'listen' as Game['card'], opening: false, revealed: false, running: false, tries: 0, closed: false, buzzed: null, picks: [], seen: [], step: 0, results: [], guesses: { ahli: '', nassr: '' }, shown: false }

export const INITIAL: Game = {
  screen: 'menu', match: 0, round: 0, q: -1, done: [], scores: { ahli: 0, nassr: 0 },
  starter: 'ahli', active: 'ahli', time: 45, intro: false, hidden: false, buzzQr: false, guessQr: false, lanterns: [], ...FRESH,
  fx: { id: 0, team: 'ahli', kind: 'ok' },
}

/* ---------- قراءة الحالة ---------- */
export const kindOf = (g: Game) => ROUNDS[g.round].kind
export const questionsOf = (g: Game) => MATCHES[g.match].rounds[g.round]
export const questionOf = (g: Game): Question | undefined => questionsOf(g)[g.q]
export const isLive = (g: Game) => g.screen === 'game' && !g.intro && !g.opening && g.q >= 0
export const questionNo = (g: Game) =>
  kindOf(g) === 'vault' ? Math.min(g.done.length + 1, questionsOf(g).length) : g.q + 1
/** جولات تظهر إجاباتها في لوحتها الخاصة لا في بطاقة السؤال. */
export const answersOnBoard = (g: Game) => ['order', 'top5', 'rush'].includes(kindOf(g))
const revealedCard = (g: Game): Game['card'] => (answersOnBoard(g) ? 'question' : 'answer')
export const canPrev = (g: Game) => isLive(g) && (kindOf(g) === 'vault' || g.q > 0)
export const canBuzz = (g: Game) =>
  isLive(g) && kindOf(g) === 'buzzer' && !g.buzzed && !g.revealed && !g.closed && !g.hidden && !g.buzzQr
/** بدأت الدقيقة الذهبية، ولو كان المؤقت متوقفاً أو منتهياً. */
export const rushStarted = (g: Game) => g.running || g.time < ROUNDS[g.round].seconds
/** في «رتّبها» تُحتسب النقاط آلياً متى أرسل فريق من الجوال، والحكم اليدوي لمن يجيب شفهياً. */
export const canJudge = (g: Game) =>
  isLive(g) && !g.closed && !(kindOf(g) === 'order' && anySent(g)) && (kindOf(g) === 'rush' ? rushStarted(g) && g.results[g.step] == null : kindOf(g) !== 'top5' || !g.revealed)

export const canGuess = (g: Game) =>
  isLive(g) && ['closest', 'order'].includes(kindOf(g)) && !g.shown && !g.revealed && !g.closed

/** ترتيب عرض عناصر «رتّبها» مخلوطةً على الشاشة والجوال. */
export const SHUFFLE = [3, 0, 4, 2, 1]
/** ترتيب الفريق المُرسل. الجوال يرسل مواقع العناصر المخلوطة فلا يصله الترتيب الصحيح. */
export const orderOf = (g: Game, team: Team): number[] | null =>
  g.guesses[team] ? [...g.guesses[team]].map((d) => SHUFFLE[Number(d)]) : null
/** الفرق التي رتّبت كل العناصر صحيحة، وقد يكسب الفريقان معاً. */
export const orderWinners = (g: Game) =>
  (['ahli', 'nassr'] as const).filter((t) => orderOf(g, t)?.every((v, i) => v === i))
const anySent = (g: Game) => g.guesses.ahli !== '' || g.guesses.nassr !== ''
/** يبدأ الترتيب على الجوال بعد كشف كل العناصر على الشاشة. */
export const allSeen = (g: Game) => g.seen.length === SHUFFLE.length

/** أرقام فقط، مع قبول الأرقام العربية. */
export const toDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/\D/g, '').slice(0, 9)

/** الفريق الأقرب، أو الفريقان عند التعادل. */
export function nearest(g: Game): Team[] {
  const target = questionOf(g)?.target
  if (target === undefined) return []
  const sent = (['ahli', 'nassr'] as const).filter((t) => g.guesses[t] !== '')
  const diff = (t: Team) => Math.abs(Number(g.guesses[t]) - target)
  const best = Math.min(...sent.map(diff))
  return sent.filter((t) => diff(t) === best)
}

/** قيمة الإجابة الصحيحة الآن. */
export function valueOf(g: Game): number {
  const points = questionOf(g)?.points ?? STEAL
  if (kindOf(g) === 'rush') {
    // السلسلة: الإجابات الصحيحة المتصلة قبل السؤال الحالي مباشرة
    let streak = 0
    while (g.results[g.step - 1 - streak]) streak++
    return points * (streak + 1)
  }
  return g.tries > 0 ? STEAL : points
}

/* ---------- الانتقالات (دوال نقية) ---------- */
const loadQuestion = (g: Game, q: number): Game => ({
  ...g, ...FRESH, q, active: g.starter, time: ROUNDS[g.round].seconds,
})

function shuffle(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const loadRound = (g: Game, round: number): Game => ({
  ...loadQuestion({ ...g, round }, ROUNDS[round].kind === 'vault' ? -1 : 0), screen: 'game', done: [], intro: true,
  lanterns: ROUNDS[round].kind === 'vault' ? shuffle(MATCHES[g.match].rounds[round].length) : [],
})

export function next(g: Game): Game {
  if (g.screen === 'lobby') return loadRound(g, 0)
  if (g.screen !== 'game') return g
  if (g.intro) return { ...g, intro: false }
  if (g.opening) return { ...g, opening: false }
  const done = g.q < 0 ? g.done : [...new Set([...g.done, g.q])]
  const left = questionsOf(g).map((_, i) => i).filter((i) => !done.includes(i))
  if (g.q < 0 && left.length) return open(g, g.lanterns.find((i) => left.includes(i)) ?? left[0])
  const s: Game = { ...g, done, starter: other(g.starter) }
  if (left.length && kindOf(g) === 'vault') return loadQuestion(s, -1)
  if (left.length) return loadQuestion(s, left[0])
  if (g.round < ROUNDS.length - 1) return loadRound(s, g.round + 1)
  return { ...s, screen: 'victory', running: false }
}

export function prev(g: Game): Game {
  if (!canPrev(g)) return g
  if (kindOf(g) === 'vault') return loadQuestion(g, -1)
  return loadQuestion({ ...g, done: g.done.filter((i) => i !== g.q - 1), starter: other(g.starter) }, g.q - 1)
}

export function open(g: Game, q: number): Game {
  if (g.screen !== 'game' || g.opening || !questionsOf(g)[q]) return g
  const finished = g.q >= 0 && g.q !== q && (g.revealed || g.closed)
  const done = (finished ? [...new Set([...g.done, g.q])] : g.done).filter((i) => i !== q)
  const starter = finished ? other(g.starter) : g.starter
  return { ...loadQuestion({ ...g, done, intro: false, starter }, q), opening: kindOf(g) === 'vault' }
}

const effect = (g: Game, team: Team, kind: 'ok' | 'bad'): Game => ({ ...g, fx: { id: g.fx.id + 1, team, kind } })

export const adjust = (g: Game, team: Team, delta: number): Game => ({
  ...g, scores: { ...g.scores, [team]: Math.max(0, g.scores[team] + delta) },
})

export const award = (g: Game, team: Team, points: number): Game => effect(adjust(g, team, points), team, 'ok')

/** الحكم على إجابة الفريق صاحب الدور. */
export function judge(g: Game, ok: boolean): Game {
  if (!canJudge(g)) return g
  const kind = kindOf(g)

  if (kind === 'top5') // الإجابة الصحيحة هنا تُختار من اللوحة عبر pick
    return ok ? g : { ...effect(g, g.active, 'bad'), active: other(g.active) }

  if (kind === 'rush') {
    // الحكم يخص السؤال الحالي وحده، والانتقال بيد المقدّم فلا تصيب ضغطة مكررة السؤال التالي
    const results = questionOf(g)!.chain!.map((_, i) => (i === g.step ? ok : g.results[i] ?? null))
    const closed = !results.includes(null)
    const s = ok ? award(g, g.active, valueOf(g)) : effect(g, g.active, 'bad')
    return { ...s, results, closed, running: g.running && !closed }
  }

  const finish = { card: revealedCard(g), revealed: true, closed: true, running: false }
  if (ok) return { ...award(g, g.active, valueOf(g)), ...finish }
  const s = effect(g, g.active, 'bad')
  return g.tries === 0 && !g.revealed ? { ...s, tries: 1, active: other(g.active) } : { ...s, ...finish }
}

/** اختيار خيار في «اختر الصح» أو كشف إجابة في «الخمسة الأكثر شيوعاً». */
export function pick(g: Game, i: number): Game {
  if (kindOf(g) === 'choice' && !g.seen.includes(i)) return g
  if (!canJudge(g) || g.revealed || g.picks.includes(i)) return g
  const picks = [...g.picks, i]
  if (kindOf(g) === 'choice') return i === questionOf(g)!.correct ? judge(g, true) : judge({ ...g, picks }, false)
  if (kindOf(g) !== 'top5' || BOARD_POINTS[i] === undefined) return g
  const closed = picks.length === BOARD_POINTS.length
  return { ...award(g, g.active, BOARD_POINTS[i]), picks, closed, running: g.running && !closed, active: other(g.active) }
}

/** تحديد خيارات «اختر الصح» أو عناصر «رتّبها» الظاهرة على شاشة العرض. */
export const showOptions = (g: Game, seen: number[]): Game =>
  isLive(g) && ['choice', 'order'].includes(kindOf(g)) && !g.revealed ? { ...g, seen } : g

/** إرسال الفريق نهائي، والمقدّم وحده يعدّله أو يمسحه. */
export function guess(g: Game, team: Team, value: string, player = false): Game {
  if (!canGuess(g) || (player && g.guesses[team] !== '')) return g
  const digits = toDigits(String(value))
  // ترتيب «رتّبها» يُقبل كاملاً وبلا تكرار فقط
  if (kindOf(g) === 'order' && digits && [...digits].sort().join('') !== SHUFFLE.map((_, i) => i).join('')) return g
  return { ...g, guesses: { ...g.guesses, [team]: digits } }
}

export const buzz = (g: Game, team: Team): Game =>
  canBuzz(g) ? { ...g, buzzed: team, active: team, running: false } : g

export function reveal(g: Game): Game {
  if (!isLive(g)) return g
  if (kindOf(g) === 'rush') return rushStarted(g) && !g.seen.includes(g.step) ? { ...g, seen: [...g.seen, g.step] } : g
  // تُحتسب النقاط مع كشف الإجابة: للأقرب في «من الأقرب»، ولكل فريق أصاب في «رتّبها»
  const order = kindOf(g) === 'order'
  const winners = g.closed || g.revealed ? [] : order ? orderWinners(g) : nearest(g)
  const s = winners.reduce((x, t) => award(x, t, questionOf(g)!.points), g)
  return { ...s, card: revealedCard(g), revealed: true, running: false, closed: g.closed || winners.length > 0 || (order && anySent(g)) }
}

/** التنقل بين أسئلة الدقيقة الذهبية. */
export function goStep(g: Game, delta: number): Game {
  const step = g.step + delta
  return isLive(g) && questionOf(g)?.chain?.[step] ? { ...g, step } : g
}

/** عرض نص السؤال، أو العودة إلى ما كان قبله (اللافتة أو الإجابة). */
export const toggleQuestion = (g: Game): Game =>
  isLive(g) ? { ...g, card: g.card !== 'question' ? 'question' : g.revealed ? revealedCard(g) : 'listen' } : g

export const toggleTimer = (g: Game): Game =>
  isLive(g) ? { ...g, running: !g.running, time: g.time === 0 ? ROUNDS[g.round].seconds : g.time } : g

/* ---------- أوامر المقدّم ---------- */
export type Command =
  | { type: 'next' | 'prev' | 'question' | 'reveal' | 'turn' | 'timer' | 'timerReset' | 'buzzReset' | 'buzzQr' | 'guessQr' | 'showGuesses' | 'stepNext' | 'stepPrev' | 'optionNext' | 'optionsAll' | 'optionsHide' | 'opened' | 'hide' | 'crown' | 'home' | 'undo' }
  | { type: 'round' | 'open' | 'pick' | 'option' | 'match'; i: number }
  | { type: 'judge'; ok: boolean }
  | { type: 'award' | 'adjust'; team: Team; points: number }
  | { type: 'buzz'; team: Team }
  | { type: 'guess'; team: Team; value: string; player?: boolean }

/** أوامر العرض والمؤقت لا تدخل في سجل التراجع. */
export const UNTRACKED: Command['type'][] = ['timer', 'timerReset', 'buzzQr', 'guessQr', 'guess', 'opened', 'hide', 'stepNext', 'stepPrev']

export function apply(g: Game, c: Command): Game {
  switch (c.type) {
    case 'next': return next(g)
    case 'prev': return prev(g)
    case 'opened': return g.opening ? { ...g, opening: false } : g
    case 'question': return toggleQuestion(g)
    case 'reveal': return reveal(g)
    case 'turn': return g.screen === 'game' ? { ...g, active: other(g.active), starter: g.q < 0 ? other(g.starter) : g.starter } : g
    case 'timer': return toggleTimer(g)
    case 'timerReset': return isLive(g) ? { ...g, running: false, time: ROUNDS[g.round].seconds } : g
    case 'buzz': return buzz(g, c.team)
    case 'buzzReset': return isLive(g) && !g.closed ? { ...g, buzzed: null, tries: 0, active: g.starter } : g
    case 'buzzQr': return { ...g, buzzQr: !g.buzzQr, guessQr: false, running: false }
    case 'guessQr': return { ...g, guessQr: !g.guessQr, buzzQr: false, running: false }
    case 'guess': return guess(g, c.team, c.value, c.player)
    case 'showGuesses':
      if (kindOf(g) === 'order') return canGuess(g) ? reveal(g) : g
      return canGuess(g) && nearest(g).length ? { ...g, shown: true, running: false } : g
    case 'hide': return { ...g, hidden: !g.hidden, running: false }
    case 'crown': return g.screen === 'menu' ? g : { ...g, screen: 'victory', running: false, intro: false }
    case 'home': return { ...INITIAL, fx: { ...g.fx, kind: 'bad' } }
    case 'match': return MATCHES[c.i] ? { ...INITIAL, match: c.i, screen: 'lobby' } : g
    case 'round': return g.screen === 'menu' || !ROUNDS[c.i] ? g : loadRound(g, c.i)
    case 'open': return open(g, c.i)
    case 'pick': return pick(g, c.i)
    case 'option': return questionOf(g)?.options?.[c.i] === undefined || g.seen.includes(c.i) ? g : showOptions(g, [...g.seen, c.i])
    case 'stepNext': return goStep(g, 1)
    case 'stepPrev': return goStep(g, -1)
    case 'optionNext': return kindOf(g) === 'order' && !allSeen(g) ? showOptions(g, [...g.seen, g.seen.length]) : g
    case 'optionsAll': return showOptions(g, (questionOf(g)?.options ?? questionOf(g)?.items)?.map((_, i) => i) ?? [])
    case 'optionsHide': return showOptions(g, [])
    case 'judge': return judge(g, c.ok)
    case 'award': return g.screen === 'game' ? award(g, c.team, c.points) : g
    case 'adjust': return g.screen === 'menu' ? g : adjust(g, c.team, c.points)
    default: return g
  }
}
