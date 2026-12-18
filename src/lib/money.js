import { localDate, addDays } from './supabase'
import { fmtDate } from './format'

export const fmtMoney = (n) =>
  '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Math.round((Number(n) || 0) * 100) / 100)

export const monthStart = (iso) => iso.slice(0, 8) + '01'

export const monthEnd = (iso) => {
  const [y, m] = iso.split('-').map(Number)
  return localDate(new Date(y, m, 0))
}

export const addMonths = (iso, n) => {
  const [y, m] = iso.split('-').map(Number)
  return localDate(new Date(y, m - 1 + n, 1))
}

// kind 'ten': days 1-10, 11-20, 21-end of month. kind 'month': the whole month.
export function periodOf(iso, kind) {
  if (kind === 'month') return { from: monthStart(iso), to: monthEnd(iso) }
  const day = Number(iso.slice(8, 10))
  const ms = monthStart(iso)
  if (day <= 10) return { from: ms, to: ms.slice(0, 8) + '10' }
  if (day <= 20) return { from: ms.slice(0, 8) + '11', to: ms.slice(0, 8) + '20' }
  return { from: ms.slice(0, 8) + '21', to: monthEnd(iso) }
}

export function shiftPeriod(p, kind, dir) {
  if (kind === 'month') return periodOf(addMonths(p.from, dir), 'month')
  return periodOf(dir > 0 ? addDays(p.to, 1) : addDays(p.from, -1), 'ten')
}

export function periodLabel(p, kind, lang) {
  if (kind === 'month') return fmtDate(p.from, lang, { month: 'long', year: 'numeric' })
  const a = fmtDate(p.from, lang, { day: 'numeric' })
  const b = fmtDate(p.to, lang, { day: 'numeric', month: 'short', year: 'numeric' })
  return `${a} – ${b}`
}
