import { useEffect, useRef } from 'react'

interface Piece { x: number; y: number; vx: number; vy: number; size: number; angle: number; spin: number; color: string }

interface Props {
  burst: number // كل تغيّر في الرقم يطلق دفعة
  side: number // الموضع الأفقي للدفعة 0..1
  color: string
  continuous: boolean
}

export default function Confetti({ burst, side, color, continuous }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pieces = useRef<Piece[]>([])
  const wake = useRef<() => void>(() => {})

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    let frame = 0
    let last = 0

    const resize = () => {
      el.width = window.innerWidth
      el.height = window.innerHeight
    }
    const draw = (now: number) => {
      const dt = Math.min(2, (now - last) / 16.7)
      last = now
      const u = el.height / 1080
      if (continuous && Math.random() < 0.5 * dt)
        pieces.current.push(make(Math.random() * el.width, -20 * u, (Math.random() - 0.5) * 3 * u, 2 * u, u))

      ctx.clearRect(0, 0, el.width, el.height)
      pieces.current = pieces.current.filter((p) => p.y < el.height + 40 * u)
      for (const p of pieces.current) {
        p.vy = Math.min(p.vy + 0.28 * u * dt, 6 * u)
        p.vx *= 0.985
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.angle += p.spin * dt
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.scale(1, Math.cos(p.angle * 2))
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6)
        ctx.restore()
      }
      frame = continuous || pieces.current.length ? requestAnimationFrame(draw) : 0
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    resize()
    wake.current()
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [continuous])

  useEffect(() => {
    if (!burst) return
    const { width, height } = canvas.current!
    const u = height / 1080
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * Math.PI * 2
      const v = (4 + Math.random() * 14) * u
      const p = make(width * side, height * 0.18, Math.cos(a) * v * 1.4, Math.sin(a) * v - 5 * u, u)
      if (i % 2) p.color = color
      pieces.current.push(p)
    }
    wake.current()
  }, [burst])

  return <canvas ref={canvas} className="pointer-events-none absolute inset-0 z-50 size-full" />
}

const PALETTE = ['#E6C258', '#D4AF37', '#FFF3C4', '#F5F2EB', '#A78BFA']

function make(x: number, y: number, vx: number, vy: number, u: number): Piece {
  return {
    x, y, vx, vy,
    size: (10 + Math.random() * 10) * u,
    angle: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.25,
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
  }
}
