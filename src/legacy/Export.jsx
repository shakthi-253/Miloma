import { useState } from 'react'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { downloadCsv } from '../lib/csv'
import Icon from '../components/Icon'
import BackBar from '../components/BackBar'
import { healthLabel } from '../components/HealthLog'

const ALL = 20000

export default function Export({ back }) {
  const { t } = useLang()
  const today = localDate()
  const [from, setFrom] = useState(addDays(today, -365))
  const [to, setTo] = useState(today)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')

  const sets = {
    milk: async () => {
      const [m, b] = await Promise.all([
        supabase.from('milk_entries').select('entry_date, session, litres, cows_milked, buyer_id').gte('entry_date', from).lte('entry_date', to).order('entry_date').limit(ALL),
        supabase.from('buyers').select('id, name'),
      ])
      if (m.error) throw m.error
      const nm = Object.fromEntries((b.data || []).map((x) => [x.id, x.name]))
      return [[t.date, t.session, t.litres, t.cowsMilkedCount, t.buyer], (m.data || []).map((r) => [r.entry_date, t[r.session], r.litres, r.cows_milked, nm[r.buyer_id] || ''])]
    },
    income: async () => {
      const [s, b] = await Promise.all([supabase.rpc('buyer_summary', { p_from: from, p_to: to }), supabase.from('buyers').select('id, name')])
      if (s.error) throw s.error
      const nm = Object.fromEntries((b.data || []).map((x) => [x.id, x.name]))
      return [[t.buyer, t.litresSold, t.periodIncome, t.balanceDue], (s.data || []).map((r) => [nm[r.buyer_id] || '', r.period_litres, r.period_income, Number(r.total_income) - Number(r.total_paid)])]
    },
    payments: async () => {
      const [p, b] = await Promise.all([
        supabase.from('buyer_payments').select('buyer_id, paid_on, amount, note, confirmed').gte('paid_on', from).lte('paid_on', to).order('paid_on').limit(ALL),
        supabase.from('buyers').select('id, name'),
      ])
      if (p.error) throw p.error
      const nm = Object.fromEntries((b.data || []).map((x) => [x.id, x.name]))
      return [[t.paymentDate, t.buyer, t.amount, t.note, t.status], (p.data || []).map((r) => [r.paid_on, nm[r.buyer_id] || '', r.amount, r.note, r.confirmed ? t.confirmedBadge : t.pendingPayment])]
    },
    receipts: async () => {
      const [m, b] = await Promise.all([
        supabase.from('buyer_receipts').select('buyer_id, entry_date, session, litres').gte('entry_date', from).lte('entry_date', to).order('entry_date').limit(ALL),
        supabase.from('buyers').select('id, name'),
      ])
      if (m.error) throw m.error
      const nm = Object.fromEntries((b.data || []).map((x) => [x.id, x.name]))
      return [[t.date, t.session, t.buyer, t.litresReceived], (m.data || []).map((r) => [r.entry_date, t[r.session], nm[r.buyer_id] || '', r.litres])]
    },
    feed: async () => {
      const [p, it] = await Promise.all([
        supabase.from('feed_purchases').select('item_id, bought_on, qty, total_price, retailer').gte('bought_on', from).lte('bought_on', to).order('bought_on').limit(ALL),
        supabase.from('feed_items').select('id, name, unit'),
      ])
      if (p.error) throw p.error
      const nm = Object.fromEntries((it.data || []).map((x) => [x.id, x]))
      return [[t.boughtOn, t.feedName, t.qty, t.unit, t.totalPrice, t.retailer], (p.data || []).map((r) => [r.bought_on, nm[r.item_id]?.name || '', r.qty, nm[r.item_id] ? t['u_' + nm[r.item_id].unit] : '', r.total_price, r.retailer])]
    },
    investment: async () => {
      const [v, i] = await Promise.all([
        supabase.from('investments').select('investor_id, invested_on, amount, product, note').gte('invested_on', from).lte('invested_on', to).order('invested_on').limit(ALL),
        supabase.from('investors').select('id, name'),
      ])
      if (v.error) throw v.error
      const nm = Object.fromEntries((i.data || []).map((x) => [x.id, x.name]))
      return [[t.date, t.investor, t.amount, t.product, t.note], (v.data || []).map((r) => [r.invested_on, nm[r.investor_id] || '', r.amount, r.product, r.note])]
    },
    cows: async () => {
      const [c, br] = await Promise.all([supabase.from('cows').select('id, tag_no, name, breed, status, gender, health_status, weight_kg').order('tag_no'), supabase.from('breedings').select('cow_id, breeding_date, calf_birth_date, calf_gender').order('breeding_date').limit(ALL)])
      if (c.error) throw c.error
      const nm = Object.fromEntries((c.data || []).map((x) => [x.id, x]))
      return [[t.cowId, t.cowName, t.breed, t.status, t.breedingDate, t.calfDate, t.gender], (br.data || []).map((r) => {
        const cw = nm[r.cow_id] || {}
        return [cw.tag_no, cw.name, cw.breed, t['st_' + cw.status] || cw.status, r.breeding_date, r.calf_birth_date, r.calf_gender ? t[r.calf_gender] : '']
      })]
    },
    health: async () => {
      const [h, c] = await Promise.all([supabase.from('health_logs').select('cow_id, log_on, kind, note, title, severity, status').gte('log_on', from).lte('log_on', to).order('log_on').limit(ALL), supabase.from('cows').select('id, tag_no, name')])
      if (h.error) throw h.error
      const nm = Object.fromEntries((c.data || []).map((x) => [x.id, x]))
      return [[t.date, t.cow, t.category, t.title, t.severity, t.status, t.note], (h.data || []).map((r) => [r.log_on, nm[r.cow_id] ? `${nm[r.cow_id].name} #${nm[r.cow_id].tag_no}` : '', healthLabel(t, r.kind), r.title, r.severity, r.status, r.note])]
    },
  }
  const list = ['milk', 'income', 'receipts', 'payments', 'feed', 'investment', 'cows', 'health']

  const run = async (key) => {
    setErr('')
    setBusy(key)
    try {
      const [header, rows] = await sets[key]()
      downloadCsv(`miloma-${key}-${from}-to-${to}.csv`, header, rows)
    } catch (ex) {
      setErr(ex.message || t.loadFailed)
    }
    setBusy('')
  }

  return (
    <div className="stack">
      <BackBar title={t.exportTitle} onBack={back} />
      <p className="muted">{t.exportNote}</p>
      <div className="grid2">
        <div><label htmlFor="xf">{t.from}</label><input id="xf" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></div>
        <div><label htmlFor="xt">{t.to}</label><input id="xt" type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} /></div>
      </div>
      {err && <div className="msg err" role="alert">{err}</div>}
      <ul className="plain">
        {list.map((k) => (
          <li key={k}>
            <button className="more-row" disabled={Boolean(busy)} onClick={() => run(k)}>
              <span className="chip-ico leaf"><Icon name="download" size={22} /></span>
              <span className="more-main"><b>{t['x_' + k]}</b></span>
              <span className="muted">{busy === k ? t.wait : 'CSV'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
