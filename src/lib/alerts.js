import { addDays } from './supabase'

export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000)

const GESTATION_DAYS = 283
const ACTIVE = ['milking', 'dry', 'pregnant', 'heifer', 'calf']

// Breeding alerts worked out from the breeding events (no separate reminders table needed).
//  - pregnancy_check: inseminated 45+ days ago, no pregnancy check or calving recorded since
//  - calving_soon: confirmed pregnant, calving due within 21 days (or overdue by up to 30 days)
export function breedingAlerts(breedings, cows, today) {
  const live = new Map(cows.filter((c) => ACTIVE.includes(c.status)).map((c) => [c.id, c]))
  const byCow = {}
  for (const b of breedings) (byCow[b.cow_id] ||= []).push(b)
  const out = []
  for (const [cowId, rows] of Object.entries(byCow)) {
    const cow = live.get(cowId)
    if (!cow) continue
    rows.sort((x, y) => x.breeding_date.localeCompare(y.breeding_date))
    let ai = null
    let idx = -1
    rows.forEach((r, i) => { if (r.event_type === 'inseminated') { ai = r; idx = i } })
    if (!ai) continue
    const after = rows.slice(idx + 1)
    if (after.some((r) => r.event_type === 'calving')) continue
    const check = [...after].reverse().find((r) => r.event_type === 'pregnancy_check')
    const sinceAi = daysBetween(ai.breeding_date, today)
    if (!check && sinceAi >= 45 && sinceAi <= 150) {
      out.push({ type: 'pregnancy_check', cow, days: sinceAi, date: ai.breeding_date, level: 'warning' })
    }
    if (check?.result === 'pregnant' || (!check && ai.result === 'pregnant')) {
      const due = check?.expected_calving_date || ai.expected_calving_date || addDays(ai.breeding_date, GESTATION_DAYS)
      const left = daysBetween(today, due)
      if (left <= 21 && left >= -30) out.push({ type: 'calving_soon', cow, days: left, date: due, level: left <= 7 ? 'critical' : 'warning' })
    }
  }
  return out.sort((a, b) => a.days - b.days)
}

export function healthAlerts(openLogs, cows) {
  const byId = new Map(cows.map((c) => [c.id, c]))
  return openLogs
    .filter((h) => h.severity !== 'info' && byId.has(h.cow_id))
    .map((h) => ({ type: 'health', cow: byId.get(h.cow_id), title: h.title || h.kind, date: h.log_on, level: h.severity }))
    .sort((a, b) => (a.level === 'critical' ? -1 : 1) - (b.level === 'critical' ? -1 : 1))
}
