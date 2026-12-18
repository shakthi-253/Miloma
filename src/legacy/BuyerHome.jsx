import { useCallback, useEffect, useState } from 'react'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate, toNum, decimalOnly } from '../lib/format'
import { fmtMoney, periodOf, shiftPeriod, periodLabel } from '../lib/money'
import { downloadCsv } from '../lib/csv'
import Icon from '../components/Icon'
import Sheet from '../components/Sheet'
import PeriodBar from '../components/PeriodBar'

// The only screen a buyer sees: their own milk account.
export default function BuyerHome() {
  const { me } = useAuth()
  const { t, lang } = useLang()
  const today = localDate()
  const [kind, setKind] = useState('ten')
  const [period, setPeriod] = useState(() => periodOf(today, 'ten'))
  const [acct, setAcct] = useState(null)
  const [rows, setRows] = useState(null)
  const [pays, setPays] = useState([])
  const [sheet, setSheet] = useState(null) // {type:'litres', row?} | {type:'pay'}
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const [a, r, p] = await Promise.all([
      supabase.rpc('buyer_account'),
      supabase.rpc('buyer_portal', { p_from: period.from, p_to: period.to }),
      supabase.rpc('buyer_my_payments', { p_from: period.from, p_to: period.to }),
    ])
    if (a.error || r.error || p.error) return setErr(t.loadFailed)
    setErr('')
    setAcct((a.data || [])[0] || {})
    setRows(r.data || [])
    setPays(p.data || [])
  }, [period, t.loadFailed])
  useEffect(() => {
    load()
  }, [load])

  const changeKind = (k) => {
    setKind(k)
    setPeriod(periodOf(today, k))
  }

  if (err && !rows) return <div className="msg err">{err}</div>
  if (!rows || !acct) return <div className="muted pad">{t.wait}</div>

  const farm = rows.reduce((a, r) => a + Number(r.farm_litres || 0), 0)
  const mine = rows.reduce((a, r) => a + Number(r.my_litres || 0), 0)
  const amount = rows.reduce((a, r) => a + Number(r.farm_litres || 0) * Number(r.price || 0), 0)
  const paidPeriod = pays.reduce((a, p) => a + Number(p.amount), 0)
  const balance = Number(acct.total_billed || 0) - Number(acct.paid_confirmed || 0)
  const isCurrent = period.to >= today

  const download = () => {
    const body = rows.map((r) => [r.entry_date, t[r.session], r.farm_litres ?? '', r.my_litres ?? '', r.price ?? '', r.farm_litres != null && r.price != null ? Number(r.farm_litres) * Number(r.price) : ''])
    body.push([t.totalRow, '', farm, mine, '', amount])
    downloadCsv(`miloma-milk-${period.from}-to-${period.to}.csv`, [t.date, t.session, t.farmSent, t.youReceived, t.pricePerLitre, t.amount], body)
  }

  return (
    <div className="stack">
      <section className="card buyer-hero">
        <div className="buyer-hero-top">
          <div>
            <small>{acct.farm_name}</small>
            <h1>{acct.buyer_name}</h1>
          </div>
          <img src="/t-truck.png" alt="" aria-hidden="true" className="buyer-art" />
        </div>
        <div className="grid2">
          <div><small>{t.balanceToPay}</small><b className={'big-num' + (balance > 0 ? ' due' : '')}>{fmtMoney(balance)}</b></div>
          <div><small>{t.currentPrice}</small><b className="big-num sm">{acct.current_price == null ? '–' : `${fmtMoney(acct.current_price)}${t.perL}`}</b></div>
        </div>
        {Number(acct.paid_pending) > 0 && <div className="msg small">{fmtMoney(acct.paid_pending)} · {t.awaitingFarm}</div>}
      </section>

      <div className="seg wide" role="group">
        <button className={kind === 'ten' ? 'on' : ''} onClick={() => changeKind('ten')}>{t.period10}</button>
        <button className={kind === 'month' ? 'on' : ''} onClick={() => changeKind('month')}>{t.periodMonth}</button>
      </div>
      <PeriodBar label={periodLabel(period, kind, lang)} onPrev={() => setPeriod(shiftPeriod(period, kind, -1))} onNext={() => setPeriod(shiftPeriod(period, kind, 1))} nextDisabled={isCurrent} />

      <section className="card money">
        <div className="profit"><span>{t.amountPeriod}</span><b>{fmtMoney(amount)}</b></div>
        <dl className="breakdown">
          <div><dt>{t.farmSent}</dt><dd>{fmtL(farm)} {t.litres}</dd></div>
          <div><dt>{t.youReceived}</dt><dd>{fmtL(mine)} {t.litres}</dd></div>
          <div><dt>{t.paidPeriod}</dt><dd className="plus">{fmtMoney(paidPeriod)}</dd></div>
        </dl>
      </section>

      <div className="actions buyer-actions">
        <button className="btn primary" onClick={() => setSheet({ type: 'litres' })}><Icon name="drop" size={18} /> {t.addReceived}</button>
        <button className="btn ghost" onClick={() => setSheet({ type: 'pay' })}><Icon name="rupee" size={18} /> {t.addPayment}</button>
      </div>
      <button className="btn ghost block" style={{ marginTop: 0 }} onClick={download}><Icon name="download" size={18} /> {t.downloadReport}</button>

      <section className="card">
        <h2>{t.milkRecords}</h2>
        {rows.length === 0 && <p className="muted">{t.noRows}</p>}
        <ul className="plain">
          {rows.map((r) => (
            <li key={r.entry_date + r.session}>
              <button className="brow" onClick={() => setSheet({ type: 'litres', row: r })}>
                <span className="brow-l">
                  <b>{fmtDate(r.entry_date, lang, { day: 'numeric', month: 'short', weekday: 'short' })} · {t[r.session]}</b>
                  <small>
                    {r.farm_litres == null
                      ? `${t.notRecordedByFarm} · ${t.youReceived}: ${fmtL(r.my_litres)}`
                      : `${t.farmSent}: ${fmtL(r.farm_litres)} · ${t.youReceived}: ${r.my_litres == null ? '–' : fmtL(r.my_litres)}`}
                  </small>
                </span>
                <b>{r.farm_litres != null && r.price != null ? fmtMoney(Number(r.farm_litres) * Number(r.price)) : '–'}</b>
              </button>
            </li>
          ))}
        </ul>
              </section>

      <section className="card">
        <h2>{t.payments}</h2>
        {pays.length === 0 && <p className="muted">{t.noPayments}</p>}
        <ul className="plain">
          {pays.map((p) => <PayRow key={p.id} p={p} lang={lang} onChanged={load} />)}
        </ul>
      </section>

      {sheet?.type === 'litres' && (
        <Sheet title={t.addReceived} onClose={() => setSheet(null)}>
          <LitresForm row={sheet.row} onDone={() => { setSheet(null); load() }} onCancel={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet?.type === 'pay' && (
        <Sheet title={t.addPayment} onClose={() => setSheet(null)}>
          <PayForm onDone={() => { setSheet(null); load() }} onCancel={() => setSheet(null)} />
        </Sheet>
      )}
    </div>
  )
}

function PayRow({ p, lang, onChanged }) {
  const { t } = useLang()
  const del = async () => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.rpc('buyer_delete_payment', { p_id: p.id })
    if (!error) onChanged()
  }
  return (
    <li className="line">
      <span>
        {fmtDate(p.paid_on, lang, { day: 'numeric', month: 'short', year: 'numeric' })}{p.note ? ` · ${p.note}` : ''}{' '}
        <span className={'badge ' + (p.confirmed ? 'milking' : 'dry')}>{p.confirmed ? t.confirmedBadge : t.pendingPayment}</span>
      </span>
      <b>{fmtMoney(p.amount)}</b>
      {!p.confirmed && p.source === 'buyer' && <button className="icon-btn small" onClick={del} aria-label={t.delete}><Icon name="trash" size={18} /></button>}
    </li>
  )
}

function LitresForm({ row, onDone, onCancel }) {
  const { t } = useLang()
  const today = localDate()
  const [f, setF] = useState({ date: row?.entry_date || today, session: row?.session || 'morning', litres: row?.my_litres != null ? String(Number(row.my_litres)) : '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const call = async (litres) => {
    setBusy(true)
    const { error } = await supabase.rpc('buyer_set_receipt', { p_date: f.date, p_session: f.session, p_litres: litres })
    setBusy(false)
    if (error) return setErr(error.message)
    onDone()
  }
  const submit = (e) => {
    e.preventDefault()
    setErr('')
    const litres = toNum(f.litres)
    if (litres == null || !f.date) return setErr(t.needFields)
    call(litres)
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="grid2">
        <div><label htmlFor="bd">{t.date}</label><input id="bd" type="date" value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
        <div>
          <label htmlFor="bs">{t.session}</label>
          <select id="bs" value={f.session} onChange={(e) => setF({ ...f, session: e.target.value })}>
            <option value="morning">{t.morning}</option>
            <option value="evening">{t.evening}</option>
          </select>
        </div>
      </div>
      <label htmlFor="bl">{t.litresReceived}</label>
      <input id="bl" className="big" inputMode="decimal" value={f.litres} placeholder="0" onChange={(e) => setF({ ...f, litres: decimalOnly(e.target.value) })} />
      {err && <div className="msg err" role="alert">{err}</div>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel}>{t.cancel}</button>
        <button className="btn primary" disabled={busy}>{busy ? t.wait : t.save}</button>
      </div>
      {row?.my_litres != null && <button type="button" className="btn danger block" onClick={() => call(null)}>{t.removeMine}</button>}
    </form>
  )
}

function PayForm({ onDone, onCancel }) {
  const { t } = useLang()
  const today = localDate()
  const [f, setF] = useState({ date: today, amount: '', note: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    const amount = toNum(f.amount)
    if (amount == null || amount <= 0 || !f.date) return setErr(t.needFields)
    setBusy(true)
    const { error } = await supabase.rpc('buyer_add_payment', { p_date: f.date, p_amount: amount, p_note: f.note })
    setBusy(false)
    if (error) return setErr(error.message)
    onDone()
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="grid2">
        <div><label htmlFor="yd">{t.paymentDate}</label><input id="yd" type="date" value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
        <div><label htmlFor="ya">{t.amountPaid}</label><input id="ya" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: decimalOnly(e.target.value) })} /></div>
      </div>
      <label htmlFor="yn">{t.note}</label>
      <input id="yn" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <p className="muted small-note">{t.payWaitNote}</p>
      {err && <div className="msg err" role="alert">{err}</div>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel}>{t.cancel}</button>
        <button className="btn primary" disabled={busy}>{busy ? t.wait : t.save}</button>
      </div>
    </form>
  )
}
