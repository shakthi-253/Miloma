import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate } from '../lib/format'

// Owner view: what the farm recorded for this buyer versus what the buyer says they received.
export default function BuyerCompare({ buyer, period }) {
  const { t, lang } = useLang()
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let alive = true
    setRows(null)
    Promise.all([
      supabase.from('milk_entries').select('entry_date, session, litres').eq('buyer_id', buyer.id).gte('entry_date', period.from).lte('entry_date', period.to),
      supabase.from('buyer_receipts').select('entry_date, session, litres').eq('buyer_id', buyer.id).gte('entry_date', period.from).lte('entry_date', period.to),
    ]).then(([m, r]) => {
      if (!alive) return
      const map = {}
      for (const x of m.data || []) map[x.entry_date + x.session] = { d: x.entry_date, s: x.session, farm: Number(x.litres), mine: null }
      for (const x of r.data || []) {
        const k = x.entry_date + x.session
        map[k] ||= { d: x.entry_date, s: x.session, farm: null, mine: null }
        map[k].mine = Number(x.litres)
      }
      setRows(Object.values(map).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.s < b.s ? 1 : -1)))
    })
    return () => { alive = false }
  }, [buyer.id, period.from, period.to])

  if (!rows) return null
  const farm = rows.reduce((a, r) => a + (r.farm || 0), 0)
  const mine = rows.reduce((a, r) => a + (r.mine || 0), 0)
  const entered = rows.some((r) => r.mine != null)
  const diff = rows.filter((r) => (r.farm || 0) !== (r.mine || 0) && r.mine != null || (r.mine == null && entered && r.farm != null))
  return (
    <section>
      <h3>{t.buyerRecords}</h3>
      {!entered ? <p className="muted">{t.noBuyerEntries}</p> : (
        <>
          <div className="grid2 stat-pair">
            <div className="card flat"><small>{t.farmSent}</small><b>{fmtL(farm)} {t.litres}</b></div>
            <div className="card flat"><small>{t.buyerReceived}</small><b>{fmtL(mine)} {t.litres}</b></div>
          </div>
          <div className={'msg small ' + (diff.length ? 'err' : 'ok')}>
            {diff.length ? `${t.difference}: ${fmtL(Math.abs(farm - mine))} ${t.litres} · ${diff.length}` : t.matches}
          </div>
          <ul className="plain list-gap">
            {diff.slice(0, 12).map((r) => (
              <li key={r.d + r.s} className="line">
                <span>{fmtDate(r.d, lang, { day: 'numeric', month: 'short' })} · {t[r.s]}</span>
                <b>{r.farm == null ? '–' : fmtL(r.farm)} / {r.mine == null ? '–' : fmtL(r.mine)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
