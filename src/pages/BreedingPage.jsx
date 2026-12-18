import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { fmtDate } from '../lib/format'
import { breedingAlerts } from '../lib/alerts'
import { PageHeader, Card, Btn, IconBtn, Badge, Stat, Spinner, ErrorBox, Empty, Modal, inputCls } from '../components/ui'
import BreedingForm, { BREEDING_TYPES } from '../components/BreedingForm'
import { HeartHandshake, Baby, Stethoscope } from 'lucide-react'

const tone = { heat_observed: 'red', inseminated: 'blue', pregnancy_check: 'violet', calving: 'green', dry_off: 'slate' }

export default function BreedingPage() {
  const { t, lang } = useLang()
  const [rows, setRows] = useState(null)
  const [cows, setCows] = useState([])
  const [type, setType] = useState('')
  const [adding, setAdding] = useState(false)
  const [err, setErr] = useState('')
  const today = localDate()

  const load = useCallback(async () => {
    const [b, c] = await Promise.all([
      supabase.from('breedings').select('id, cow_id, breeding_date, event_type, semen_bull, expected_calving_date, result, calf_gender, notes').order('breeding_date', { ascending: false }).limit(500),
      supabase.from('cows').select('id, tag_no, name, status').in('status', ['milking', 'dry', 'pregnant', 'heifer']).eq('gender', 'female').order('tag_no'),
    ])
    if (b.error || c.error) return setErr(t.loadFailed)
    setRows(b.data || [])
    setCows(c.data || [])
  }, [t.loadFailed])
  useEffect(() => { load() }, [load])

  const del = async (id) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('breedings').delete().eq('id', id)
    if (error) return setErr(error.message)
    load()
  }

  if (!rows && !err) return <Spinner />
  if (!rows) return <ErrorBox>{err}</ErrorBox>

  const byId = Object.fromEntries(cows.map((c) => [c.id, c]))
  const shown = rows.filter((r) => !type || r.event_type === type)
  const alerts = breedingAlerts(rows.filter((r) => r.breeding_date >= addDays(today, -330)), cows, today)
  const preg = cows.filter((c) => c.status === 'pregnant').length

  return (
    <div className="space-y-6">
      <PageHeader title={t.breeding} subtitle={t.breedingSub} actions={<Btn icon={Plus} onClick={() => setAdding(true)} disabled={cows.length === 0}>{t.addBreeding}</Btn>} />
      <ErrorBox>{err}</ErrorBox>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat icon={HeartHandshake} tone="violet" label={t.st_pregnant} value={preg} />
        <Stat icon={Baby} tone="green" label={t.alertCalving} value={alerts.filter((a) => a.type === 'calving_soon').length} />
        <Stat icon={Stethoscope} tone="amber" label={t.alertPregCheck} value={alerts.filter((a) => a.type === 'pregnancy_check').length} />
      </div>

      <div className="flex gap-3">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t.eventType} className={inputCls + ' sm:w-60'}>
          <option value="">{t.allTypes}</option>
          {BREEDING_TYPES.map((x) => <option key={x} value={x}>{t['bt_' + x]}</option>)}
        </select>
      </div>

      <Card>
        {shown.length === 0 ? <Empty>{t.noBreeding}</Empty> : (
          <ul className="divide-y divide-slate-100">
            {shown.map((r) => {
              const cow = byId[r.cow_id]
              return (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={tone[r.event_type]}>{t['bt_' + r.event_type]}</Badge>
                      {r.result && <Badge tone={r.result === 'pregnant' ? 'green' : 'slate'}>{t['res_' + r.result]}</Badge>}
                      <Link to={`/cattle/${r.cow_id}`} className="text-sm font-medium text-slate-900 hover:underline">{cow ? `${cow.name} #${cow.tag_no}` : t.cow}</Link>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {fmtDate(r.breeding_date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}
                      {r.semen_bull ? ` · ${r.semen_bull}` : ''}
                      {r.expected_calving_date ? ` · ${t.expectedCalving}: ${fmtDate(r.expected_calving_date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                      {r.notes ? ` · ${r.notes}` : ''}
                    </p>
                  </div>
                  <IconBtn label={t.delete} onClick={() => del(r.id)}><Trash2 className="w-4 h-4" /></IconBtn>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {adding && <Modal title={t.addBreeding} onClose={() => setAdding(false)}><BreedingForm cows={cows} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); load() }} /></Modal>}
    </div>
  )
}
