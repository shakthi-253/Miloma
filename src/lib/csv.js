// Builds a CSV that Excel opens correctly (UTF-8 with BOM so Tamil text shows properly).
const esc = (v) => {
  if (v == null) return ''
  let s = String(v)
  if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s // stop spreadsheet formula injection
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
export function downloadCsv(filename, header, rows) {
  const text = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
