import { Beef } from 'lucide-react'

export default function CowAvatar({ cow, size = 48 }) {
  const s = { width: size, height: size }
  return cow?.photo_url ? (
    <img src={cow.photo_url} alt="" style={s} className="rounded-2xl object-cover bg-slate-100 shrink-0" />
  ) : (
    <span style={s} className="rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
      <Beef style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  )
}
