import { TEAMS, type Team } from '../data'

function Cup() {
  return (
    <svg viewBox="0 0 200 220" className="anim-float relative h-80 drop-shadow-[0_0_3rem_rgb(230_194_88/0.7)]">
      <defs>
        <linearGradient id="cup" x1="0" x2="1">
          <stop offset="0" stopColor="#A67C1A" />
          <stop offset=".35" stopColor="#FFF3C4" />
          <stop offset=".6" stopColor="#E6C258" />
          <stop offset="1" stopColor="#9A7015" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#cup)" strokeWidth="11">
        <path d="M52 38C10 30 12 98 66 102" />
        <path d="M148 38c42-8 40 60-14 64" />
      </g>
      <g fill="url(#cup)">
        <path d="M46 18h108c0 66-14 108-54 114-40-6-54-48-54-114z" />
        <rect x="40" y="10" width="120" height="13" rx="6" />
        <path d="M91 130h18l5 34H86z" />
        <rect x="68" y="162" width="64" height="13" rx="5" />
      </g>
      <rect x="54" y="175" width="92" height="34" rx="6" fill="#2B1748" stroke="#D4AF37" strokeWidth="3" />
      <path d="M108 45a26 26 0 1 0 14 40 21 21 0 1 1-14-40z" fill="#5B3A08" opacity=".75" />
    </svg>
  )
}

export default function Victory({ scores, onRestart }: { scores: Record<Team, number>; onRestart: () => void }) {
  const tie = scores.ahli === scores.nassr
  const winner: Team = scores.ahli > scores.nassr ? 'ahli' : 'nassr'
  return (
    <main className="relative flex h-full flex-col items-center justify-center gap-6 text-center">
      <div className="absolute inset-0 grid place-items-center overflow-hidden">
        <div className="anim-spin size-[130rem] shrink-0 rounded-full bg-[repeating-conic-gradient(rgb(230_194_88/0.1)_0_10deg,transparent_10deg_24deg)] mask-radial-from-10% mask-radial-to-70%" />
      </div>
      <Cup />
      <p className="anim-drop relative font-display text-4xl font-bold text-gold-light">
        {tie ? 'نهاية البطولة الرمضانية الكبرى' : 'بطل البطولة الرمضانية الكبرى'}
      </p>
      <h1 className="anim-zoom relative font-display text-[10rem] leading-[1.15] font-extrabold">
        <span className="title-3d">
          <span aria-hidden>{tie ? 'تعادل!' : TEAMS[winner].name}</span>
          <span>{tie ? 'تعادل!' : TEAMS[winner].name}</span>
        </span>
      </h1>
      <div className="relative flex gap-8">
        {(['ahli', 'nassr'] as const).map((t) => {
          const won = tie || t === winner
          return (
            <div
              key={t}
              style={{ borderColor: won ? TEAMS[t].color : 'rgb(255 255 255 / .2)', boxShadow: won ? `0 0 3rem ${TEAMS[t].color}66` : undefined }}
              className="glass flex min-w-96 items-center justify-between gap-10 rounded-3xl border-[0.2rem] px-10 py-4 font-display font-extrabold"
            >
              <span className="text-4xl">{TEAMS[t].name}</span>
              <span className="text-7xl tabular-nums" style={{ color: TEAMS[t].color }}>{scores[t]}</span>
            </div>
          )
        })}
      </div>
      <button onClick={onRestart} className="gold-fill relative mt-4 rounded-full px-14 py-3 font-display text-3xl font-bold transition hover:scale-105">
        إعادة البطولة
      </button>
    </main>
  )
}
