import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2, CheckCircle2 } from 'lucide-react'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtDate } from '../lib/format'
import { PageHeader, Card, Btn, IconBtn, Badge, Spinner, ErrorBox, Empty, Modal } from '../components/ui'
import HealthEventForm from '../components/HealthEventForm'

export default function HealthEventsPage() {
  const { isOwner } = useAuth()
  const { t, lang } = useLang()
  const [rows, setRows] = useState(null)
  const [cows, setCows] = useState([])
  const [tab, setTab] = useState('open')
  const [adding, setAdding] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const [h, c] = await Promise.all([
      supabase.from('health_logs').select('id, cow_id, log_on, kind, title, severity, status, note').order('log_on', { ascending: false }).limit(300),
      supabase.from('cows').select('id, tag_no, name').not('status', 'in', '(sold,dead)').order('tag_no'),
    ])
    if (h.error || c.error) return setErr(t.loadFailed)
    setRows(h.data || [])
    setCows(c.data || [])
  }, [t.loadFailed])
  useEffect(() => { load() }, [load])

  const resolve = async (id) => {
    const { error } = await supabase.from('health_logs').update({ status: 'resolved', resolved_on: localDate() }).eq('id', id)
    if (error) return setErr(error.message)
    load()
  }
  const del = async (id) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('health_logs').delete().eq('id', id)
    if (error) return setErr(error.message)
    load()
  }

  if (!rows && !err) return <Spinner />
  if (!rows) return <ErrorBox>{err}</ErrorBox>
  const byId = Object.fromEntries(cows.map((c) => [c.id, c]))
  const shown = rows.filter((r) => (tab === 'open' ? r.status === 'open' : true))

  return (
    <div className="space-y-6">
      <PageHeader title={t.healthEvents} subtitle={t.healthSub} actions={<Btn icon={Plus} onClick={() => setAdding(true)} disabled={cows.length === 0}>{t.addHealthEvent}</Btn>} />
      <ErrorBox>{err}</ErrorBox>
      <div className="inline-flex rounded-xl overflow-hidden border border-slate-300">
        {['open', 'all'].map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`px-4 py-2 text-sm font-medium ${tab === k ? 'bg-brand-600 text-white' : 'bg-white text-slate-600'}`}>{t['tab_' + k]}</button>
        ))}
      </div>
      <Card>
        {shown.length === 0 ? <Empty>{t.noHealth}</Empty> : (
          <ul className="divide-y divide-slate-100">
            {shown.map((h) => {
              const cow = byId[h.cow_id]
              return (
                <li key={h.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{h.title || t['rk_' + h.kind] || t['hk_' + h.kind]}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <Link to={`/cattle/${h.cow_id}`} className="hover:underline">{cow ? `${cow.name} #${cow.tag_no}` : t.cow}</Link>
                      {' · '}{fmtDate(h.log_on, lang, { day: 'numeric', month: 'short', year: 'numeric' })}{h.note ? ` · ${h.note}` : ''}
                    </p>
                  </div>
                  <Badge tone={h.severity === 'critical' ? 'red' : h.severity === 'warning' ? 'amber' : 'blue'}>{t['sev_' + h.severity]}</Badge>
                  {h.status === 'open'
                    ? <IconBtn label={t.markResolved} onClick={() => resolve(h.id)}><CheckCircle2 className="w-4 h-4" /></IconBtn>
                    : <Badge tone="green">{t.resolved}</Badge>}
                  {isOwner && <IconBtn label={t.delete} onClick={() => del(h.id)}><Trash2 className="w-4 h-4" /></IconBtn>}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      {adding && <Modal title={t.addHealthEvent} onClose={() => setAdding(false)}><HealthEventForm cows={cows} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); load() }} /></Modal>}
    </div>
  )
}
