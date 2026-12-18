import { useCallback, useEffect, useState } from 'react'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate, toNum, decimalOnly } from '../lib/format'
import { fmtMoney, periodOf, shiftPeriod, periodLabel } from '../lib/money'
import Icon from '../components/Icon'
import Sheet from '../components/Sheet'
import PeriodBar from '../components/PeriodBar'
import BackBar from '../components/BackBar'
import BuyerLogin from '../components/BuyerLogin'
import BuyerCompare from '../components/BuyerCompare'
import { downloadCsv } from '../lib/csv'

export default function Income({ back }) {
  const { t, lang } = useLang()
  const today = localDate()
  const [kind, setKind] = useState('ten')
  const [period, setPeriod] = useState(() => periodOf(today, 'ten'))
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState(null)

  const load = useCallback(async () => {
    const [b, s, p, u, q] = await Promise.all([
      supabase.from('buyers').select('id, name').order('name'),
      supabase.rpc('buyer_summary', { p_from: period.from, p_to: period.to }),
      supabase.from('buyer_prices').select('buyer_id, effective_from, price').lte('effective_from', today).order('effective_from', { ascending: false }),
      supabase.from('milk_entries').select('id', { count: 'exact', head: true }).is('buyer_id', null),
      supabase.from('buyer_payments').select('buyer_id').eq('confirmed', false),
    ])
    if (b.error || s.error || p.error) return setFailed(true)
    const sm = Object.fromEntries((s.data || []).map((r) => [r.buyer_id, r]))
    const rows = (b.data || []).map((by) => {
      const r = sm[by.id] || {}
      const cur = (p.data || []).find((x) => x.buyer_id === by.id)
      return {
        ...by,
        litres: Number(r.period_litres || 0),
        income: Number(r.period_income || 0),
        due: Number(r.total_income || 0) - Number(r.total_paid || 0),
        missing: Number(r.missing_litres || 0),
        pending: (q.data || []).filter((x) => x.buyer_id === by.id).length,
        price: cur ? Number(cur.price) : null,
      }
    })
    setData({ rows, unassigned: u.count || 0 })
  }, [period, today])
  useEffect(() => {
    load()
  }, [load])

  const changeKind = (k) => {
    setKind(k)
    setPeriod(periodOf(today, k))
  }

  if (failed) return <div className="msg err">{t.loadFailed}</div>
  if (!data) return <div className="muted pad">{t.wait}</div>

  const total = data.rows.reduce((a, r) => ({ litres: a.litres + r.litres, income: a.income + r.income, due: a.due + r.due }), { litres: 0, income: 0, due: 0 })
  const isCurrent = period.to >= today

  return (
    <div className="stack">
      <BackBar title={t.income} onBack={back} right={
        <button className="btn ghost small" onClick={() => downloadCsv(`miloma-income-${period.from}-to-${period.to}.csv`,
          [t.buyer, t.litresSold, t.pricePerLitre, t.periodIncome, t.balanceDue],
          data.rows.map((r) => [r.name, r.litres, r.price ?? '', r.income, r.due]))}>
          <Icon name="download" size={18} /> {t.downloadReport}
        </button>
      } />

      <div className="seg wide" role="group">
        <button className={kind === 'ten' ? 'on' : ''} onClick={() => changeKind('ten')}>{t.period10}</button>
        <button className={kind === 'month' ? 'on' : ''} onClick={() => changeKind('month')}>{t.periodMonth}</button>
      </div>
      <PeriodBar
        label={periodLabel(period, kind, lang)}
        onPrev={() => setPeriod(shiftPeriod(period, kind, -1))}
        onNext={() => setPeriod(shiftPeriod(period, kind, 1))}
        nextDisabled={isCurrent}
      />

      <section className="card money">
        <div className="profit">
          <span>{t.periodIncome}</span>
          <b>{fmtMoney(total.income)}</b>
        </div>
        <dl className="breakdown">
          <div><dt>{t.litresSold}</dt><dd>{fmtL(total.litres)} {t.litres}</dd></div>
          <div><dt>{t.totalDue}</dt><dd className={total.due > 0 ? 'due' : ''}>{fmtMoney(total.due)}</dd></div>
        </dl>
      </section>

      {data.unassigned > 0 && data.rows.length > 0 && <AssignBanner buyers={data.rows} count={data.unassigned} onDone={load} />}

      <div className="toolbar">
        <h2 className="grow">{t.buyers}</h2>
        <button className="btn primary small" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> {t.addBuyer}</button>
      </div>
      {data.rows.length === 0 && <div className="empty"><p>{t.noBuyers}</p></div>}

      <ul className="plain">
        {data.rows.map((r) => (
          <li key={r.id}>
            <button className="card buyer" onClick={() => setOpenId(r.id)}>
              <div className="buyer-top">
                <b>{r.name}</b>
                {r.pending > 0 && <span className="badge dry">{r.pending} {t.pendingPayment}</span>}
                <span className={'price-pill' + (r.price == null ? ' none' : '')}>
                  {r.price == null ? t.noPrice : `${fmtMoney(r.price)}${t.perL}`}
                </span>
              </div>
              <div className="buyer-stats">
                <div><span>{fmtL(r.litres)} {t.litres}</span><small>{t.thisPeriod}</small></div>
                <div><span>{fmtMoney(r.income)}</span><small>{t.income}</small></div>
                <div><span className={r.due > 0 ? 'due' : ''}>{fmtMoney(r.due)}</span><small>{t.balanceDue}</small></div>
              </div>
              {r.missing > 0 && <div className="msg err small">{t.missingPrice}</div>}
            </button>
          </li>
        ))}
      </ul>

      {adding && (
        <Sheet title={t.addBuyer} onClose={() => setAdding(false)}>
          <AddBuyer onDone={() => { setAdding(false); load() }} onCancel={() => setAdding(false)} />
        </Sheet>
      )}
      {openId && <BuyerDetail period={period} buyer={data.rows.find((r) => r.id === openId)} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  )
}

function AssignBanner({ buyers, count, onDone }) {
  const { t } = useLang()
  const [id, setId] = useState(buyers[0].id)
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    await supabase.from('milk_entries').update({ buyer_id: id }).is('buyer_id', null)
    setBusy(false)
    onDone()
  }
  return (
    <section className="card warn">
      <p><b>{count}</b> {t.unassignedMilk}</p>
      <div className="inline-form">
        <select value={id} onChange={(e) => setId(e.target.value)} aria-label={t.buyer}>
          {buyers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button className="btn marigold small" onClick={go} disabled={busy}>{t.assignAll}</button>
      </div>
    </section>
  )
}

function AddBuyer({ onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!name.trim()) return setErr(t.needFields)
    setBusy(true)
    const { error } = await supabase.from('buyers').insert({ farm_id: me.farm_id, name: name.trim() })
    setBusy(false)
    if (error) return setErr(error.code === '23505' ? t.buyerExists : error.message)
    onDone()
  }
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="bn">{t.buyerName}</label>
      <input id="bn" value={name} onChange={(e) => setName(e.target.value)} />
      {err && <div className="msg err" role="alert">{err}</div>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel}>{t.cancel}</button>
        <button className="btn primary" disabled={busy}>{busy ? t.wait : t.save}</button>
      </div>
    </form>
  )
}

function BuyerDetail({ buyer, period, onClose, onChanged }) {
  const { me } = useAuth()
  const { t, lang } = useLang()
  const today = localDate()
  const [prices, setPrices] = useState([])
  const [pays, setPays] = useState([])
  const [pf, setPf] = useState({ date: today, price: '' })
  const [yf, setYf] = useState({ date: today, amount: '', note: '' })
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const [p, y] = await Promise.all([
      supabase.from('buyer_prices').select('id, effective_from, price').eq('buyer_id', buyer.id).order('effective_from', { ascending: false }),
      supabase.from('buyer_payments').select('id, paid_on, amount, note, confirmed, source').eq('buyer_id', buyer.id).order('paid_on', { ascending: false }).limit(30),
    ])
    setPrices(p.data || [])
    setPays(y.data || [])
  }, [buyer.id])
  useEffect(() => {
    load()
  }, [load])

  const done = () => {
    load()
    onChanged()
  }

  const addPrice = async () => {
    setErr('')
    const price = toNum(pf.price)
    if (price == null || !pf.date) return setErr(t.needFields)
    const { error } = await supabase
      .from('buyer_prices')
      .upsert({ farm_id: me.farm_id, buyer_id: buyer.id, effective_from: pf.date, price }, { onConflict: 'buyer_id,effective_from' })
    if (error) return setErr(error.message)
    setPf({ ...pf, price: '' })
    done()
  }

  const addPayment = async () => {
    setErr('')
    const amount = toNum(yf.amount)
    if (amount == null || amount <= 0 || !yf.date) return setErr(t.needFields)
    const { error } = await supabase.from('buyer_payments').insert({
      farm_id: me.farm_id, buyer_id: buyer.id, paid_on: yf.date, amount, note: yf.note.trim() || null,
    })
    if (error) return setErr(error.message)
    setYf({ ...yf, amount: '', note: '' })
    done()
  }

  const confirmPay = async (id) => {
    const { error } = await supabase.from('buyer_payments').update({ confirmed: true }).eq('id', id)
    if (error) return setErr(error.message)
    done()
  }

  const del = async (table, id) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) return setErr(error.message)
    done()
  }

  const delBuyer = async () => {
    if (!window.confirm(t.confirmDeleteBuyer)) return
    const { error } = await supabase.from('buyers').delete().eq('id', buyer.id)
    if (error) return setErr(error.message)
    onChanged()
    onClose()
  }

  const dateFmt = { day: 'numeric', month: 'short', year: 'numeric' }
  return (
    <Sheet title={buyer.name} onClose={onClose}>
      <div className="grid2 stat-pair">
        <div className="card flat"><small>{t.currentPrice}</small><b>{buyer.price == null ? '–' : `${fmtMoney(buyer.price)}${t.perL}`}</b></div>
        <div className="card flat"><small>{t.balanceDue}</small><b className={buyer.due > 0 ? 'due' : ''}>{fmtMoney(buyer.due)}</b></div>
      </div>

      <h3>{t.recordPayment}</h3>
      <div className="grid2">
        <div><label htmlFor="pd">{t.paymentDate}</label><input id="pd" type="date" value={yf.date} max={today} onChange={(e) => setYf({ ...yf, date: e.target.value })} /></div>
        <div><label htmlFor="pa">{t.amount}</label><input id="pa" inputMode="decimal" value={yf.amount} onChange={(e) => setYf({ ...yf, amount: decimalOnly(e.target.value) })} /></div>
      </div>
      <label htmlFor="pn">{t.note}</label>
      <input id="pn" value={yf.note} onChange={(e) => setYf({ ...yf, note: e.target.value })} />
      <button className="btn primary block" onClick={addPayment}>{t.recordPayment}</button>
      <ul className="plain list-gap">
        {pays.length === 0 && <li className="muted">{t.noPayments}</li>}
        {pays.map((p) => (
          <li key={p.id} className="line">
            <span>
              {fmtDate(p.paid_on, lang, dateFmt)}{p.note ? ` · ${p.note}` : ''}
              {!p.confirmed && <> <span className="badge dry">{t.pendingPayment}</span></>}
            </span>
            <b>{fmtMoney(p.amount)}</b>
            {!p.confirmed && <button className="btn primary small" onClick={() => confirmPay(p.id)}>{t.confirmPayment}</button>}
            <button className="icon-btn small" onClick={() => del('buyer_payments', p.id)} aria-label={t.delete}><Icon name="trash" size={18} /></button>
          </li>
        ))}
      </ul>

      <h3>{t.setPrice}</h3>
      <div className="grid2">
        <div><label htmlFor="pf">{t.priceFrom}</label><input id="pf" type="date" value={pf.date} onChange={(e) => setPf({ ...pf, date: e.target.value })} /></div>
        <div><label htmlFor="pp">{t.pricePerLitre}</label><input id="pp" inputMode="decimal" value={pf.price} onChange={(e) => setPf({ ...pf, price: decimalOnly(e.target.value) })} /></div>
      </div>
      <button className="btn primary block" onClick={addPrice}>{t.setPrice}</button>
      <ul className="plain list-gap">
        {prices.length === 0 && <li className="muted">{t.noPrice}</li>}
        {prices.map((p) => (
          <li key={p.id} className="line">
            <span>{t.from} {fmtDate(p.effective_from, lang, dateFmt)}</span>
            <b>{fmtMoney(p.price)}{t.perL}</b>
            <button className="icon-btn small" onClick={() => del('buyer_prices', p.id)} aria-label={t.delete}><Icon name="trash" size={18} /></button>
          </li>
        ))}
      </ul>

      <BuyerCompare buyer={buyer} period={period} />
      <BuyerLogin buyer={buyer} />

      {err && <div className="msg err" role="alert">{err}</div>}
      <button className="btn danger block" onClick={delBuyer}>{t.deleteBuyer}</button>
    </Sheet>
  )
}
