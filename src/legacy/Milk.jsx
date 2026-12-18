import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate, toNum, decimalOnly } from '../lib/format'
import Icon from '../components/Icon'

const SESSIONS = ['morning', 'evening']
const blank = { morning: { litres: '', cows: '', buyer: '' }, evening: { litres: '', cows: '', buyer: '' } }
const lastBuyer = (s) => { try { return localStorage.getItem('milavo_buyer_' + s) || '' } catch { return '' } }

export default function Milk() {
  const { me } = useAuth()
  const { t, lang } = useLang()
  const today = localDate()
  const [date, setDate] = useState(today)
  const [form, setForm] = useState(blank)
  const [existing, setExisting] = useState({})
  const [milkingCows, setMilkingCows] = useState(0)
  const [buyers, setBuyers] = useState([])
  const buyersRef = useRef([])
  buyersRef.current = buyers
  const [history, setHistory] = useState([])
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)

  const loadHistory = useCallback(async () => {
    const { data } = await supabase
      .from('milk_entries')
      .select('entry_date, session, litres, cows_milked')
      .gte('entry_date', addDays(localDate(), -29))
      .order('entry_date', { ascending: false })
    const byDate = {}
    for (const e of data || []) {
      byDate[e.entry_date] ||= { date: e.entry_date, total: 0, morning: null, evening: null }
      byDate[e.entry_date].total += Number(e.litres)
      byDate[e.entry_date][e.session] = Number(e.litres)
    }
    setHistory(Object.values(byDate))
  }, [])

  useEffect(() => {
    supabase.from('buyers').select('id, name').order('name').then(({ data }) => setBuyers(data || []))
    loadHistory()
    supabase
      .from('cows')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'milking')
      .then(({ count }) => setMilkingCows(count || 0))
  }, [loadHistory])

  useEffect(() => {
    let alive = true
    setMsg({ kind: '', text: '' })
    supabase
      .from('milk_entries')
      .select('session, litres, cows_milked, buyer_id')
      .eq('entry_date', date)
      .then(({ data }) => {
        if (!alive) return
        const next = JSON.parse(JSON.stringify(blank))
        const ex = {}
        for (const e of data || []) {
          next[e.session] = { litres: String(Number(e.litres)), cows: String(e.cows_milked), buyer: e.buyer_id || '' }
          ex[e.session] = true
        }
        for (const sn of SESSIONS) {
          if (!next[sn].buyer && !ex[sn]) {
            const only = buyersRef.current.length === 1 ? buyersRef.current[0].id : ''
            const last = lastBuyer(sn)
            next[sn].buyer = buyersRef.current.some((b) => b.id === last) ? last : only
          }
        }
        setForm(next)
        setExisting(ex)
      })
    return () => {
      alive = false
    }
  }, [date, buyers])

  const setField = (s, k) => (e) => {
    const v = k === 'litres' ? decimalOnly(e.target.value) : k === 'buyer' ? e.target.value : e.target.value.replace(/\D/g, '')
    setForm({ ...form, [s]: { ...form[s], [k]: v } })
  }

  const save = async () => {
    setMsg({ kind: '', text: '' })
    const rows = []
    const removes = []
    for (const s of SESSIONS) {
      const litres = toNum(form[s].litres)
      if (litres == null) {
        if (existing[s]) removes.push(s)
        continue
      }
      const cows = parseInt(form[s].cows || milkingCows, 10)
      if (!Number.isInteger(cows) || cows <= 0) return setMsg({ kind: 'err', text: t.cowsRequired })
      rows.push({ farm_id: me.farm_id, entry_date: date, session: s, litres, cows_milked: cows, buyer_id: form[s].buyer || null })
      try { localStorage.setItem('milavo_buyer_' + s, form[s].buyer || '') } catch { /* ignore */ }
    }
    if (!rows.length && !removes.length) return setMsg({ kind: 'err', text: t.enterLitres })

    setBusy(true)
    let error = null
    if (rows.length) ({ error } = await supabase.from('milk_entries').upsert(rows, { onConflict: 'farm_id,entry_date,session' }))
    if (!error && removes.length)
      ({ error } = await supabase.from('milk_entries').delete().eq('entry_date', date).in('session', removes))
    setBusy(false)
    if (error) return setMsg({ kind: 'err', text: error.message })
    setMsg({ kind: 'ok', text: t.saved })
    setExisting(Object.fromEntries(rows.map((r) => [r.session, true])))
    loadHistory()
  }

  const total = SESSIONS.reduce((sum, s) => sum + (toNum(form[s].litres) || 0), 0)

  return (
    <div className="stack">
      <div className="datebar">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
          <Icon name="left" />
        </button>
        <div className="datebar-mid">
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t.date} />
          {date !== today && (
            <button className="btn small ghost" onClick={() => setDate(today)}>
              {t.today}
            </button>
          )}
        </div>
        <button className="icon-btn" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
          <Icon name="right" />
        </button>
      </div>

      {SESSIONS.map((s) => (
        <section key={s} className={'card session ' + s}>
          <h2>
            <span className={'sess-ico ' + s}><Icon name={s === 'morning' ? 'sun' : 'moon'} size={20} /></span>
            {t[s]}
          </h2>
          <div className="grid2">
            <div>
              <label htmlFor={s + 'l'}>{t.totalLitres}</label>
              <input
                id={s + 'l'}
                className="big"
                inputMode="decimal"
                value={form[s].litres}
                onChange={setField(s, 'litres')}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor={s + 'c'}>{t.cowsMilkedCount}</label>
              <input
                id={s + 'c'}
                className="big"
                inputMode="numeric"
                value={form[s].cows}
                onChange={setField(s, 'cows')}
                placeholder={milkingCows ? String(milkingCows) : '0'}
              />
            </div>
          </div>
          {buyers.length > 0 && (
            <>
              <label htmlFor={s + 'b'}>{t.sellTo}</label>
              <select id={s + 'b'} value={form[s].buyer} onChange={setField(s, 'buyer')}>
                <option value="">{t.noBuyerPick}</option>
                {buyers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </>
          )}
        </section>
      ))}

      <div className="totalbar">
        <span className="totalbar-l"><Icon name="drop" size={20} /> {t.dayTotal}</span>
        <b>{fmtL(total)} {t.litres}</b>
      </div>
      {msg.text && <div className={'msg ' + msg.kind} role="status">{msg.text}</div>}
      <button className="btn primary block" onClick={save} disabled={busy}>
        {busy ? t.wait : t.save}
      </button>

      <section className="card">
        <h2>{t.history}</h2>
        {history.length === 0 && <p className="muted">{t.noMilk}</p>}
        <ul className="plain">
          {history.map((h) => (
            <li key={h.date}>
              <button className={'hist' + (h.date === date ? ' on' : '')} onClick={() => setDate(h.date)}>
                <span>{fmtDate(h.date, lang, { day: 'numeric', month: 'short', weekday: 'short' })}</span>
                <span className="hist-split">
                  {h.morning != null ? fmtL(h.morning) : '–'} / {h.evening != null ? fmtL(h.evening) : '–'}
                </span>
                <b>{fmtL(h.total)}</b>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
