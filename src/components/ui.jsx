import { useEffect } from 'react'
import { X, Loader2 } from 'lucide-react'
import { useLang } from '../lib/i18n'

// Small shared UI kit in the CattleCare style (rounded-2xl white cards, slate borders, brand buttons).

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-slate-900 font-display">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ className = '', children, ...rest }) {
  return <div className={`bg-white rounded-2xl border border-slate-200 ${className}`} {...rest}>{children}</div>
}

export function CardTitle({ icon: Icon, children, right }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 font-display">
        {Icon && <Icon className="w-4 h-4 text-brand-600" />} {children}
      </h2>
      {right}
    </div>
  )
}

const BTN = {
  primary: 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm',
  ghost: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300',
  danger: 'bg-red-600 hover:bg-red-700 text-white',
  soft: 'bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200',
}
export function Btn({ variant = 'primary', className = '', busy, children, icon: Icon, ...rest }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || busy}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BTN[variant]} ${className}`}
    >
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4" /> : null}
      {children}
    </button>
  )
}

export function IconBtn({ label, className = '', children, ...rest }) {
  return (
    <button aria-label={label} title={label} {...rest}
      className={`p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors disabled:opacity-40 ${className}`}>
      {children}
    </button>
  )
}

export const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500'

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-slate-600 mb-1">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
      {error && <p role="alert" className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  )
}

const BADGE = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-sky-50 text-sky-700 border-sky-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-100',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
}
export function Badge({ tone = 'slate', children }) {
  return <span className={`inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-full border ${BADGE[tone]}`}>{children}</span>
}

export function Stat({ icon: Icon, label, value, sub, tone = 'brand', to, onClick }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    violet: 'bg-violet-100 text-violet-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-marigold-100 text-marigold-600',
    red: 'bg-red-50 text-red-600',
  }
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 truncate font-display">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
        </div>
        {Icon && <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tones[tone]}`}><Icon className="w-5 h-5" /></span>}
      </div>
    </Card>
  )
}

export function Empty({ children }) {
  return <div className="text-center text-sm text-slate-500 py-10 px-4">{children}</div>
}

export function Spinner({ text }) {
  const { t } = useLang()
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
      <Loader2 className="w-4 h-4 animate-spin" /> {text || t.wait}
    </div>
  )
}

export function ErrorBox({ children }) {
  if (!children) return null
  return <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{children}</div>
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className={`bg-white w-full ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'} rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-xl`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h2 className="font-semibold text-slate-900 font-display">{title}</h2>
          <IconBtn label="Close" onClick={onClose}><X className="w-4 h-4" /></IconBtn>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

// Wraps a retained Miloma screen (legacy markup/CSS) so it sits inside the new layout.
export function Legacy({ children }) {
  return <div className="lg max-w-3xl mx-auto">{children}</div>
}
