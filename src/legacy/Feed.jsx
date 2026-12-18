import { useCallback, useEffect, useState } from 'react'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate, toNum, decimalOnly } from '../lib/format'
import { fmtMoney } from '../lib/money'
import { daysLeft } from '../lib/feed'
import Icon from '../components/Icon'
import Sheet from '../components/Sheet'

export default function Feed() {
  const { me, isOwner } = useAuth()
  const { t } = useLang()
  const today = localDate()
  const [items, setItems] = useState(null)
  const [usage, setUsage] = useState([])
  const [date, setDate] = useState(today)
  const [vals, setVals] = useState({})
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    const [i, u] = await Promise.all([
      supabase.from('feed_items').select('*').order('name'),
      supabase.from('feed_usage').select('item_id, used_on, qty').gte('used_on', addDays(today, -13)),
    ])
    if (i.error || u.error) return setFailed(true)
    setItems(i.data || [])
    setUsage(u.data || [])
  }, [today])
  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const v = {}
    usage.filter((u) => u.used_on === date).forEach((u) => (v[u.item_id] = String(Number(u.qty))))
    setVals(v)
    setMsg({ kind: '', text: '' })
  }, [usage, date])

  if (failed) return <div className="msg err">{t.loadFailed}</div>
  if (!items) return <div className="muted pad">{t.wait}</div>

  const saveUse = async () => {
    setMsg({ kind: '', text: '' })
    const existing = new Set(usage.filter((u) => u.used_on === date).map((u) => u.item_id))
    const rows = []
    const removes = []
    for (const it of items) {
      const q = toNum(vals[it.id] ?? '')
      if (q == null) {
        if (existing.has(it.id)) removes.push(it.id)
        continue
      }
      rows.push({ farm_id: me.farm_id, item_id: it.id, used_on: date, qty: q })
    }
    if (!rows.length && !removes.length) return setMsg({ kind: 'err', text: t.enterQty })
    setBusy(true)
    let error = null
    if (rows.length) ({ error } = await supabase.from('feed_usage').upsert(rows, { onConflict: 'item_id,used_on' }))
    if (!error && removes.length) ({ error } = await supabase.from('feed_usage').delete().eq('used_on', date).in('item_id', removes))
    setBusy(false)
    if (error) return setMsg({ kind: 'err', text: error.message })
    setMsg({ kind: 'ok', text: t.saved })
    load()
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <h2 className="grow">{t.feed}</h2>
        {isOwner && <button className="btn primary small" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> {t.addFeedItem}</button>}
      </div>

      {items.length === 0 && <div className="empty"><p>{isOwner ? t.noFeed : t.noFeedWorker}</p></div>}

      {items.length > 0 && (
        <section className="card">
          <h2>{t.feedUse}</h2>
          <input type="date" value={date} min={addDays(today, -13)} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t.date} />
          <ul className="plain use-list">
            {items.map((it) => (
              <li key={it.id} className="use-row">
                <label htmlFor={'u' + it.id}>{it.name}</label>
                <div className="use-input">
                  <input id={'u' + it.id} className="big sm" inputMode="decimal" value={vals[it.id] ?? ''} placeholder="0"
                    onChange={(e) => setVals({ ...vals, [it.id]: decimalOnly(e.target.value) })} />
                  <span>{t['u_' + it.unit]}</span>
                </div>
              </li>
            ))}
          </ul>
          {msg.text && <div className={'msg ' + msg.kind} role="status">{msg.text}</div>}
          <button className="btn primary block" onClick={saveUse} disabled={busy}>{busy ? t.wait : t.saveUse}</button>
        </section>
      )}

      {items.length > 0 && (
        <>
          <h2>{t.feedStock}</h2>
          <ul className="plain">
            {items.map((it) => {
              const left = daysLeft(it, usage, today)
              const out = Number(it.stock_qty) <= 0
              const low = !out && left !== null && left <= 5
              const Row = isOwner ? 'button' : 'div'
              return (
                <li key={it.id}>
                  <Row className="card stock-row" onClick={isOwner ? () => setOpenId(it.id) : undefined}>
                    <div className="stock-main">
                      <b>{it.name}</b>
                      <span className={'stock-qty' + (out ? ' out' : '')}>{fmtL(it.stock_qty)} {t['u_' + it.unit]}</span>
                    </div>
                    {out ? <span className="badge dead">{t.outOfStock}</span>
                      : left === null ? <span className="badge">–</span>
                      : <span className={'badge ' + (low ? 'dry' : 'milking')}>{left} {t.daysLeft}</span>}
                  </Row>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {adding && (
        <Sheet title={t.addFeedItem} onClose={() => setAdding(false)}>
          <AddItem onDone={() => { setAdding(false); load() }} onCancel={() => setAdding(false)} />
        </Sheet>
      )}
      {openId && <ItemSheet item={items.find((i) => i.id === openId)} onClose={() => setOpenId(null)} onChanged={load} />}
    </div>
  )
}

function AddItem({ onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [f, setF] = useState({ name: '', unit: 'kg', stock: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.name.trim()) return setErr(t.needFields)
    setBusy(true)
    const { error } = await supabase.from('feed_items').insert({
      farm_id: me.farm_id, name: f.name.trim(), unit: f.unit, stock_qty: toNum(f.stock) ?? 0,
    })
    setBusy(false)
    if (error) return setErr(error.code === '23505' ? t.feedExists : error.message)
    onDone()
  }
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="fn">{t.feedName}</label>
      <input id="fn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Cottonseed cake" />
      <div className="grid2">
        <div>
          <label htmlFor="fu">{t.unit}</label>
          <select id="fu" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>
            {['kg', 'bag', 'litre'].map((u) => <option key={u} value={u}>{t['u_' + u]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="fs">{t.currentStock}</label>
          <input id="fs" inputMode="decimal" value={f.stock} onChange={(e) => setF({ ...f, stock: decimalOnly(e.target.value) })} />
        </div>
      </div>
      {err && <div className="msg err" role="alert">{err}</div>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel}>{t.cancel}</button>
        <button className="btn primary" disabled={busy}>{busy ? t.wait : t.save}</button>
      </div>
    </form>
  )
}

function ItemSheet({ item, onClose, onChanged }) {
  const { me } = useAuth()
  const { t, lang } = useLang()
  const today = localDate()
  const [rows, setRows] = useState([])
  const [f, setF] = useState({ date: today, qty: '', price: '', retailer: '' })
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('feed_purchases').select('id, bought_on, qty, total_price, retailer')
      .eq('item_id', item.id).order('bought_on', { ascending: false }).limit(20)
    setRows(data || [])
  }, [item.id])
  useEffect(() => {
    load()
  }, [load])

  const add = async () => {
    setErr('')
    const qty = toNum(f.qty)
    const price = toNum(f.price)
    if (qty == null || qty <= 0 || price == null || !f.date) return setErr(t.needFields)
    const { error } = await supabase.from('feed_purchases').insert({
      farm_id: me.farm_id, item_id: item.id, bought_on: f.date, qty, total_price: price, retailer: f.retailer.trim() || null,
    })
    if (error) return setErr(error.message)
    setF({ ...f, qty: '', price: '' })
    load()
    onChanged()
  }

  const del = async (id) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('feed_purchases').delete().eq('id', id)
    if (error) return setErr(error.message)
    load()
    onChanged()
  }

  const delItem = async () => {
    if (!window.confirm(t.confirmDeleteFeed)) return
    const { error } = await supabase.from('feed_items').delete().eq('id', item.id)
    if (error) return setErr(error.message)
    onChanged()
    onClose()
  }

  const retailers = [...new Set(rows.map((r) => r.retailer).filter(Boolean))]
  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="card flat"><small>{t.feedStock}</small><b>{fmtL(item.stock_qty)} {t['u_' + item.unit]}</b></div>
      <h3>{t.addPurchase}</h3>
      <div className="grid2">
        <div><label htmlFor="bd">{t.boughtOn}</label><input id="bd" type="date" value={f.date} max={today} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
        <div><label htmlFor="bq">{t.qty} ({t['u_' + item.unit]})</label><input id="bq" inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: decimalOnly(e.target.value) })} /></div>
      </div>
      <div className="grid2">
        <div><label htmlFor="bp">{t.totalPrice}</label><input id="bp" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: decimalOnly(e.target.value) })} /></div>
        <div><label htmlFor="br">{t.retailer}</label><input id="br" list="retailers" value={f.retailer} onChange={(e) => setF({ ...f, retailer: e.target.value })} /></div>
      </div>
      <datalist id="retailers">{retailers.map((r) => <option key={r} value={r} />)}</datalist>
      <button className="btn primary block" onClick={add}>{t.addPurchase}</button>

      <h3>{t.purchases}</h3>
      <ul className="plain list-gap">
        {rows.length === 0 && <li className="muted">{t.noPurchases}</li>}
        {rows.map((r) => (
          <li key={r.id} className="line">
            <span>{fmtDate(r.bought_on, lang, { day: 'numeric', month: 'short' })} · {fmtL(r.qty)} {t['u_' + item.unit]}{r.retailer ? ` · ${r.retailer}` : ''}</span>
            <b>{fmtMoney(r.total_price)}</b>
            <button className="icon-btn small" onClick={() => del(r.id)} aria-label={t.delete}><Icon name="trash" size={18} /></button>
          </li>
        ))}
      </ul>
      {err && <div className="msg err" role="alert">{err}</div>}
      <button className="btn danger block" onClick={delItem}>{t.deleteFeed}</button>
    </Sheet>
  )
}
