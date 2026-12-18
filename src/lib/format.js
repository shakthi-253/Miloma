export const locale = (lang) => (lang === 'ta' ? 'ta-IN' : 'en-IN')

export const fmtDate = (iso, lang, opts = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat(locale(lang), opts).format(new Date(iso + 'T00:00:00'))

export const fmtDay = (iso, lang) =>
  new Intl.DateTimeFormat(locale(lang), { weekday: 'short' }).format(new Date(iso + 'T00:00:00'))

export const fmtL = (n) => {
  const v = Math.round((Number(n) || 0) * 10) / 10
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

export const toNum = (s) => {
  const v = parseFloat(String(s).replace(',', '.'))
  return Number.isFinite(v) ? v : null
}

// Keeps only digits and one decimal point while typing.
export const decimalOnly = (s) => {
  const cleaned = s.replace(/[^\d.]/g, '')
  const i = cleaned.indexOf('.')
  return i === -1 ? cleaned : cleaned.slice(0, i + 1) + cleaned.slice(i + 1).replace(/\./g, '')
}
