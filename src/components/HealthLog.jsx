import { useCallback, useEffect, useState } from 'react'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtDate } from '../lib/format'
import Icon from './Icon'

export const HEALTH_KINDS = ['illness', 'treatment', 'vaccination', 'deworming', 'checkup', 'heat', 'ai', 'pregnancy_check', 'other']
export const healthLabel = (t, k) => t['rk_' + k] || t['hk_' + k]

export default function HealthLog({ cowId }) {
  const { me, isOwner } = useAuth()
  const { t, lang } = useLang()
  const [rows, setRows] = useState([])
  const [f, setF] = useState({ date: localDate(), kind: 'illness', note: '' })
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('health_logs').select('id, log_on, kind, note').eq('cow_id', cowId).order('log_on', { ascending: false }).limit(30)
    setRows(data || [])
  }, [cowId])
  useEffect(() => {
    load()
  }, [load])

  const add = async () => {
    setErr('')
    if (!f.date) return setErr(t.needFields)
    const { error } = await supabase.from('health_logs').insert({ farm_id: me.farm_id, cow_id: cowId, log_on: f.date, kind: f.kind, note: f.note.trim() || null })
    if (error) return setErr(error.message)
    setF({ ...f, note: '' })
    load()
  }
  const del = async (id) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('health_logs').delete().eq('id', id)
    if (error) return setErr(error.message)
    load()
  }

  return (
    <section className="health">
      <h3>{t.healthLog}</h3>
      <div className="grid2">
        <div>
          <label htmlFor="hd">{t.date}</label>
          <input id="hd" type="date" value={f.date} max={localDate()} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </div>
        <div>
          <label htmlFor="hk">{t.category}</label>
          <select id="hk" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {HEALTH_KINDS.map((k) => <option key={k} value={k}>{healthLabel(t, k)}</option>)}
          </select>
        </div>
      </div>
      <label htmlFor="hn">{t.note}</label>
      <div className="inline-form">
        <input id="hn" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <button className="btn primary small" onClick={add}>{t.addEntry}</button>
      </div>
      {err && <div className="msg err small" role="alert">{err}</div>}
      {rows.length === 0 && <p className="muted">{t.noHealth}</p>}
      <ul className="plain">
        {rows.map((r) => (
          <li key={r.id} className="line">
            <span>
              <b>{healthLabel(t, r.kind)}</b> · {fmtDate(r.log_on, lang, { day: 'numeric', month: 'short', year: 'numeric' })}
              {r.note && <div className="muted">{r.note}</div>}
            </span>
            {isOwner && <button className="icon-btn small" onClick={() => del(r.id)} aria-label={t.delete}><Icon name="trash" size={18} /></button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
