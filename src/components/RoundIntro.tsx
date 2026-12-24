import { useEffect, useState } from 'react'
import { ROUNDS } from '../data'

const FADE = 500

export default function RoundIntro({ round, onDone }: { round: number; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const r = ROUNDS[round]

  useEffect(() => {
    const leave = () => setLeaving(true)
    const id = setTimeout(leave, 3500)
    window.addEventListener('keydown', leave)
    return () => {
      clearTimeout(id)
      window.removeEventListener('keydown', leave)
    }
  }, [])

  useEffect(() => {
    if (!leaving) return
    const id = setTimeout(onDone, FADE)
    return () => clearTimeout(id)
    // onDone يتجدد مع كل رسم، والمهم هنا بداية الخروج فقط
  }, [leaving])

  return (
    <div
      onClick={() => setLeaving(true)}
      style={{ transitionDuration: `${FADE}ms` }}
      className={`absolute inset-0 z-40 flex cursor-pointer flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,#3b1c6b,#1d0f33_45%,#0b0615)] transition-opacity ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      <p className="anim-drop gold-fill rounded-full px-12 py-2 font-display text-5xl font-bold">{r.ordinal}</p>
      <div className="anim-line my-10 h-1 w-full bg-linear-to-r from-transparent via-gold-light to-transparent shadow-[0_0_3rem_0.6rem_rgb(230_194_88/0.55)]" />
      <h2 className="anim-zoom font-display text-[10rem] leading-[1.3] font-extrabold whitespace-nowrap">
        <span className="title-3d">
          <span aria-hidden>{r.name}</span>
          <span>{r.name}</span>
        </span>
      </h2>
      <p className="anim-rise mt-4 text-4xl text-alabaster/85 [animation-delay:1.3s]">{r.hint}</p>
    </div>
  )
}
