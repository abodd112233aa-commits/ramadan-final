import { QRCodeSVG } from 'qrcode.react'
import { MATCHES, TEAMS } from '../data'
import { urlFor, type Info } from '../remote'

interface Props { match: number; info: Info | null; onIp: (ip: string) => void; onStart: () => void; onBack: () => void }

/** شاشة دخول المقدّم قبل الجولة الأولى. */
export default function Lobby({ match, info, onIp, onStart, onBack }: Props) {
  const url = urlFor(info, 'host')

  return (
    <main className="relative flex h-full flex-col items-center justify-center gap-7 text-center">
      <header className="anim-rise">
        <h1 className="flex items-center justify-center gap-4 font-display text-7xl leading-tight font-extrabold">
          <span className="text-white">FINAL</span>
          <span className="gold-text px-1">رمضان</span>
        </h1>
        <p className="font-display text-3xl font-bold text-gold-light">مباراة {MATCHES[match].title}</p>
      </header>

      <h2 className="font-display text-5xl font-extrabold">دخول المقدّم</h2>

      {url && info ? (
        <>
          <div className="question-card anim-rise rounded-[2rem] p-10">
            <QRCodeSVG value={url} level="M" marginSize={2} fgColor="#1E112A" bgColor="#FFFFFF" className="size-88" />
          </div>
          <p className="text-2xl">امسح الباركود بجوال متصل بنفس شبكة الواي فاي</p>
          <p dir="ltr" className="glass rounded-full border-2 border-gold/50 px-8 py-2 font-display text-2xl font-bold text-gold-light select-text">{url}</p>
          {info.ips.length > 1 && (
            <div className="flex items-center gap-3 text-xl">
              <span>لم يفتح الرابط؟ جرّب عنواناً آخر:</span>
              {[...info.ips].sort().map((a) => (
                <button key={a} dir="ltr" onClick={() => onIp(a)} className={`rounded-full border-2 px-4 ${a === info.ips[0] ? 'border-gold bg-gold/25' : 'border-white/25'}`}>{a}</button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="glass max-w-4xl rounded-3xl border-2 border-gold/50 px-12 py-10 text-3xl leading-relaxed">
          التحكم من الجوال غير متاح الآن. افتح شاشة العرض عبر localhost على الجهاز المشغّل، وتأكد من اتصاله بالشبكة.
        </p>
      )}

      <button onClick={onStart} className="gold-fill rounded-full px-14 py-4 font-display text-4xl font-bold transition hover:scale-105 active:scale-95">
        دخول مباشر / ابدأ الجولة الأولى
      </button>
      <button onClick={onBack} className="text-xl text-alabaster/70 hover:text-white">العودة لاختيار المباراة</button>
    </main>
  )
}

/** باركود الفريقين فوق شاشة العرض: للجرس أو لإدخال التقدير. */
export function TeamCodes({ info, page, onClose }: { info: Info | null; page: 'buzz' | 'closest'; onClose: () => void }) {
  return (
    <div className="stage absolute inset-0 z-50 flex flex-col items-center justify-center gap-12 text-center">
      <h2 className="gold-text relative font-display text-7xl leading-tight font-extrabold">امسح باركود فريقك</h2>
      <div className="relative flex gap-32">
        {(['ahli', 'nassr'] as const).map((t) => {
          const url = urlFor(info, t, page)
          return (
            <div key={t} className="flex flex-col items-center gap-6">
              <span className="font-display text-5xl font-extrabold" style={{ color: TEAMS[t].color }}>{page === 'buzz' ? 'جرس' : 'تقدير'} {TEAMS[t].name}</span>
              <div className="question-card rounded-[2rem] p-10">
                {url ? <QRCodeSVG value={url} level="M" marginSize={2} fgColor="#1E112A" bgColor="#FFFFFF" className="size-88" /> : <p className="text-3xl">الشبكة غير متاحة</p>}
              </div>
            </div>
          )
        })}
      </div>
      <button onClick={onClose} className="relative rounded-full border-2 border-gold/60 px-10 py-2 text-2xl font-bold hover:bg-gold/20">إغلاق</button>
    </div>
  )
}