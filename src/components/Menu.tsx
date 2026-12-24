import { BookOpen, MoonStar, Trophy } from 'lucide-react'
import { MATCHES } from '../data'

const ICONS = { sport: Trophy, general: BookOpen, ramadan: MoonStar }
const TILT = ['-7deg', '0deg', '7deg']

function Lantern({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 60 200" className={`absolute top-0 ${className}`} fill="none" stroke="#D4AF37" strokeWidth="2">
      <path d="M30 0v90" />
      <circle cx="30" cy="94" r="4" />
      <path d="M16 112q14-22 28 0z" fill="#D4AF37" />
      <path d="M14 112h32l6 14-8 44H16l-8-44z" fill="#E6C258" fillOpacity=".22" />
      <path d="M30 112v58M14 112l10 58M46 112l-10 58M8 126h44" strokeWidth="1.2" />
      <path d="M14 170h32l-5 8H19z" fill="#D4AF37" />
      <circle cx="30" cy="144" r="8" fill="#FFF3C4" stroke="none" className="anim-glow" />
    </svg>
  )
}

export default function Menu({ onStart }: { onStart: (match: number) => void }) {
  return (
    <main className="relative flex h-full flex-col items-center justify-center gap-14 px-20">
      <Lantern className="right-24 h-80" />
      <Lantern className="right-56 h-56 opacity-70" />
      <Lantern className="left-24 h-80" />
      <Lantern className="left-56 h-56 opacity-70" />

      <header className="anim-rise text-center">
        <h1 className="flex items-center justify-center gap-8 font-display text-[10rem] leading-[1.15] font-extrabold drop-shadow-[0_0_2.5rem_rgb(230_194_88/0.55)]">
          <span className="text-white">FINAL</span>
          <span className="gold-text px-2">رمضان</span>
        </h1>
        <div className="mt-2 flex items-center justify-center gap-6">
          <i className="h-0.5 w-40 bg-linear-to-l from-gold to-transparent" />
          <p className="font-display text-4xl font-bold text-gold-light">البطولة الرمضانية الكبرى</p>
          <i className="h-0.5 w-40 bg-linear-to-r from-gold to-transparent" />
        </div>
      </header>

      <div className="grid w-full max-w-[100rem] grid-cols-3 gap-12">
        {MATCHES.map((m, i) => {
          const Icon = ICONS[m.icon]
          return (
            <article
              key={m.title}
              style={{ '--tilt': TILT[i] } as React.CSSProperties}
              className="match-card group flex flex-col items-center gap-4 rounded-[2rem] border-2 border-gold/70 bg-linear-to-br from-white/15 via-white/5 to-black/30 px-8 py-9 text-center backdrop-blur-md"
            >
              <span className="gold-fill grid size-24 place-items-center rounded-3xl">
                <Icon className="size-13" strokeWidth={2.2} />
              </span>
              <h2 className="font-display text-[2.6rem] leading-tight font-extrabold text-white">
                <span className="block text-2xl font-semibold text-gold-light">مباراة</span>
                {m.title}
              </h2>
              <p className="text-2xl text-alabaster/80">{m.subtitle}</p>
              <button
                onClick={() => onStart(i)}
                className="gold-fill mt-3 rounded-full px-12 py-3 font-display text-3xl font-bold transition-all duration-300 hover:px-18 hover:shadow-[0_0_3rem_rgb(230_194_88/0.8)] active:scale-95"
              >
                ابدأ المباراة
              </button>
            </article>
          )
        })}
      </div>
    </main>
  )
}
