import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2, Plus, Droplets, HeartPulse, HeartHandshake, CheckCircle2 } from 'lucide-react'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtDate, fmtL, toNum, decimalOnly } from '../lib/format'
import { healthTone, statusTone } from '../lib/cattle'
import { Card, CardTitle, Btn, IconBtn, Badge, Field, inputCls, Spinner, ErrorBox, Empty, Modal } from '../components/ui'
import CowAvatar from '../components/CowAvatar'
import CowForm from '../components/CowForm'
import BreedingForm from '../components/BreedingForm'
import HealthEventForm from '../components/HealthEventForm'

export default function CowProfilePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const { isOwner, me } = useAuth()
  const { t, lang } = useLang()
  const [cow, setCow] = useState(undefined)
  const [milk, setMilk] = useState([])
  const [health, setHealth] = useState([])
  const [breeding, setBreeding] = useState([])
  const [modal, setModal] = useState('')
  const [err, setErr] = useState('')
  const [lit, setLit] = useState({ litres: '', fat: '', session: 'morning' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [c, m, h, b] = await Promise.all([
      supabase.from('cows').select('*').eq('id', id).maybeSingle(),
      supabase.from('cow_milk_records').select('id, recorded_on, session, litres, fat_percent').eq('cow_id', id).order('recorded_on', { ascending: false }).order('session').limit(20),
      supabase.from('health_logs').select('id, log_on, kind, title, severity, status, note').eq('cow_id', id).order('log_on', { ascending: false }).limit(30),
      supabase.from('breedings').select('id, breeding_date, event_type, semen_bull, expected_calving_date, result, calf_birth_date, calf_gender, notes').eq('cow_id', id).order('breeding_date', { ascending: false }).limit(30),
    ])
    if (c.error) return setErr(t.loadFailed)
    setCow(c.data)
    setMilk(m.data || [])
    setHealth(h.data || [])
    setBreeding(b.data || [])
  }, [id, t.loadFailed])
  useEffect(() => { load() }, [load])

  if (cow === undefined && !err) return <Spinner />
  if (err) return <ErrorBox>{err}</ErrorBox>
  if (!cow) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="font-medium text-slate-800">{t.cowNotFound}</p>
        <Link to="/cattle" className="text-sm text-brand-700 underline">{t.backToCattle}</Link>
      </Card>
    )
  }

  const logMilk = async (e) => {
    e.preventDefault()
    setErr('')
    const litres = toNum(lit.litres)
    const fat = lit.fat === '' ? null : toNum(lit.fat)
    if (litres == null || litres < 0 || (fat != null && (fat < 0 || fat > 15))) return setErr(t.needFields)
    setBusy(true)
    const { error } = await supabase.from('cow_milk_records').upsert(
      { farm_id: me.farm_id, cow_id: id, recorded_on: localDate(), session: lit.session, litres, fat_percent: fat },
      { onConflict: 'cow_id,recorded_on,session' })
    setBusy(false)
    if (error) return setErr(error.message)
    setLit({ ...lit, litres: '', fat: '' })
    load()
  }

  const resolve = async (h) => {
    const { error } = await supabase.from('health_logs').update({ status: 'resolved', resolved_on: localDate() }).eq('id', h.id)
    if (error) return setErr(error.message)
    load()
  }
  const delHealth = async (h) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('health_logs').delete().eq('id', h.id)
    if (error) return setErr(error.message)
    load()
  }
  const delBreeding = async (b) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('breedings').delete().eq('id', b.id)
    if (error) return setErr(error.message)
    load()
  }
  const delCow = async () => {
    if (!window.confirm(t.confirmDeleteCow)) return
    const { error } = await supabase.from('cows').delete().eq('id', id)
    if (error) return setErr(error.message)
    nav('/cattle')
  }
  const closeAndLoad = () => { setModal(''); load() }

  const row = 'flex items-center justify-between gap-3 py-2.5 border-b border-slate-100 last:border-0'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link to="/cattle" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"><ArrowLeft className="w-4 h-4" /> {t.cows}</Link>
        <div className="flex gap-2">
          <Btn variant="ghost" icon={Pencil} onClick={() => setModal('edit')}>{t.edit}</Btn>
          {isOwner && <Btn variant="danger" icon={Trash2} onClick={delCow}>{t.delete}</Btn>}
        </div>
      </div>
      <ErrorBox>{err}</ErrorBox>

      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <CowAvatar cow={cow} size={88} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-slate-900 font-display">{cow.name}</h1>
            <p className="text-sm text-slate-500">#{cow.tag_no}{cow.breed ? ` · ${cow.breed}` : ''} · {t[cow.gender]}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Badge tone={statusTone[cow.status]}>{t['st_' + cow.status]}</Badge>
              <Badge tone={healthTone[cow.health_status]}>{t['hs_' + cow.health_status]}</Badge>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <div><dt className="text-xs text-slate-500">{t.weightKg}</dt><dd className="font-medium">{cow.weight_kg != null ? `${cow.weight_kg} kg` : '–'}</dd></div>
            <div><dt className="text-xs text-slate-500">{t.dob}</dt><dd className="font-medium">{cow.date_of_birth ? fmtDate(cow.date_of_birth, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : '–'}</dd></div>
          </dl>
        </div>
        {cow.notes && <p className="mt-4 text-sm text-slate-600 bg-slate-50 rounded-xl p-3">{cow.notes}</p>}
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="p-6">
          <CardTitle icon={Droplets}>{t.cowMilk}</CardTitle>
          <form onSubmit={logMilk} className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 items-end" noValidate>
            <Field label={t.session} htmlFor="ms">
              <select id="ms" className={inputCls} value={lit.session} onChange={(e) => setLit({ ...lit, session: e.target.value })}>
                <option value="morning">{t.morning}</option><option value="evening">{t.evening}</option>
              </select>
            </Field>
            <Field label={t.litres} htmlFor="ml"><input id="ml" inputMode="decimal" className={inputCls} value={lit.litres} onChange={(e) => setLit({ ...lit, litres: decimalOnly(e.target.value) })} /></Field>
            <Field label={t.fatPercent} htmlFor="mf"><input id="mf" inputMode="decimal" className={inputCls} value={lit.fat} onChange={(e) => setLit({ ...lit, fat: decimalOnly(e.target.value) })} /></Field>
            <Btn busy={busy} icon={Plus}>{t.save}</Btn>
          </form>
          {milk.length === 0 ? <Empty>{t.noMilk}</Empty> : (
            <ul>
              {milk.map((m) => (
                <li key={m.id} className={row}>
                  <span className="text-sm text-slate-700">{fmtDate(m.recorded_on, lang, { day: 'numeric', month: 'short' })} · {t[m.session]}</span>
                  <span className="text-sm font-semibold">{fmtL(m.litres)} {t.litres}{m.fat_percent != null ? ` · ${m.fat_percent}%` : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <CardTitle icon={HeartPulse} right={<Btn variant="soft" icon={Plus} onClick={() => setModal('health')}>{t.addHealthEvent}</Btn>}>{t.healthEvents}</CardTitle>
          {health.length === 0 ? <Empty>{t.noHealth}</Empty> : (
            <ul>
              {health.map((h) => (
                <li key={h.id} className={row}>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{h.title || t['rk_' + h.kind] || t['hk_' + h.kind]}</p>
                    <p className="text-xs text-slate-500">{fmtDate(h.log_on, lang, { day: 'numeric', month: 'short', year: 'numeric' })}{h.note ? ` · ${h.note}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Badge tone={h.severity === 'critical' ? 'red' : h.severity === 'warning' ? 'amber' : 'blue'}>{t['sev_' + h.severity]}</Badge>
                    {h.status === 'open'
                      ? <IconBtn label={t.markResolved} onClick={() => resolve(h)}><CheckCircle2 className="w-4 h-4" /></IconBtn>
                      : <Badge tone="green">{t.resolved}</Badge>}
                    {isOwner && <IconBtn label={t.delete} onClick={() => delHealth(h)}><Trash2 className="w-4 h-4" /></IconBtn>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6 xl:col-span-2">
          <CardTitle icon={HeartHandshake} right={<Btn variant="soft" icon={Plus} onClick={() => setModal('breeding')}>{t.addBreeding}</Btn>}>{t.breeding}</CardTitle>
          {breeding.length === 0 ? <Empty>{t.noBreeding}</Empty> : (
            <ul>
              {breeding.map((b) => (
                <li key={b.id} className={row}>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{t['bt_' + b.event_type]}{b.result ? ` · ${t['res_' + b.result]}` : ''}{b.calf_gender ? ` · ${t[b.calf_gender]}` : ''}</p>
                    <p className="text-xs text-slate-500">
                      {fmtDate(b.breeding_date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}
                      {b.semen_bull ? ` · ${b.semen_bull}` : ''}
                      {b.expected_calving_date ? ` · ${t.expectedCalving}: ${fmtDate(b.expected_calving_date, lang, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                      {b.notes ? ` · ${b.notes}` : ''}
                    </p>
                  </div>
                  <IconBtn label={t.delete} onClick={() => delBreeding(b)}><Trash2 className="w-4 h-4" /></IconBtn>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {modal === 'edit' && <Modal title={t.edit} onClose={() => setModal('')} wide><CowForm cow={cow} onCancel={() => setModal('')} onDone={closeAndLoad} /></Modal>}
      {modal === 'health' && <Modal title={t.addHealthEvent} onClose={() => setModal('')}><HealthEventForm cows={[cow]} fixedCowId={cow.id} onCancel={() => setModal('')} onDone={closeAndLoad} /></Modal>}
      {modal === 'breeding' && <Modal title={t.addBreeding} onClose={() => setModal('')}><BreedingForm cows={[cow]} fixedCowId={cow.id} onCancel={() => setModal('')} onDone={closeAndLoad} /></Modal>}
    </div>
  )
}
