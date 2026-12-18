import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, ChevronDown, ChevronUp, Syringe, Phone, AlertTriangle, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { PageHeader, Card, CardTitle, Badge, Btn, IconBtn, Field, inputCls, Spinner, ErrorBox, Empty, Modal } from '../components/ui'

const sevTone = { critical: 'red', warning: 'amber', info: 'blue' }

function DiseaseCard({ d }) {
  const { t, lang } = useLang()
  const [open, setOpen] = useState(false)
  const name = lang === 'ta' && d.name_ta ? d.name_ta : d.name
  return (
    <Card className="overflow-hidden">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2 mb-2">
              <Badge tone={sevTone[d.severity]}>{t['sev_' + d.severity]}</Badge>
              <Badge>{t['dc_' + d.category] || d.category}</Badge>
              {d.is_notifiable && <Badge tone="red">{t.notifiable}</Badge>}
            </div>
            <h3 className="font-bold text-slate-900">{name}</h3>
            {lang === 'ta' && d.name_ta && <p className="text-xs text-slate-400">{d.name}</p>}
            <p className="text-sm text-slate-600 mt-1">{d.description}</p>
          </div>
          <IconBtn label={open ? t.less : t.more} onClick={() => setOpen(!open)}>{open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</IconBtn>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {d.symptoms.slice(0, 3).map((s) => <span key={s} className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">{s}</span>)}
          {d.symptoms.length > 3 && !open && <button onClick={() => setOpen(true)} className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500">+{d.symptoms.length - 3}</button>}
        </div>
      </div>
      {open && (
        <div className="border-t border-slate-100 p-5 space-y-4 bg-slate-50/60">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">{t.symptoms}</p>
            <ul className="space-y-1">{d.symptoms.map((s) => <li key={s} className="text-sm text-slate-700 flex gap-2"><AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />{s}</li>)}</ul></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">{t.prevention}</p>
            <ul className="space-y-1">{d.prevention.map((s) => <li key={s} className="text-sm text-slate-700 flex gap-2"><span className="text-brand-500">✓</span>{s}</li>)}</ul></div>
          <div className="p-4 rounded-xl bg-white border border-slate-200"><p className="text-xs font-semibold text-slate-700 mb-1">{t.treatment}</p><p className="text-sm text-slate-700">{d.treatment}</p></div>
          <div className="flex flex-wrap gap-6">
            {d.vaccination && <div className="flex gap-2"><Syringe className="w-4 h-4 text-brand-600 mt-0.5" /><div><p className="text-xs font-semibold text-slate-700">{t.vaccination}</p><p className="text-sm text-slate-600">{d.vaccination}</p></div></div>}
            {d.recovery_days && <div><p className="text-xs font-semibold text-slate-700">{t.recovery}</p><p className="text-sm text-slate-600">{d.recovery_days}</p></div>}
          </div>
        </div>
      )}
    </Card>
  )
}

export default function DiseasePage() {
  const { isOwner, me } = useAuth()
  const { t } = useLang()
  const [diseases, setDiseases] = useState(null)
  const [vets, setVets] = useState([])
  const [q, setQ] = useState('')
  const [sev, setSev] = useState('')
  const [adding, setAdding] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const [d, v] = await Promise.all([
      supabase.from('diseases').select('*').order('name'),
      supabase.from('vet_centres').select('id, farm_id, name, kind, phone, address, hours, notes').order('name'),
    ])
    if (d.error || v.error) return setErr(t.loadFailed)
    setDiseases(d.data || [])
    setVets(v.data || [])
  }, [t.loadFailed])
  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (diseases || []).filter((d) => (!sev || d.severity === sev) &&
      (!s || [d.name, d.name_ta, d.description, ...d.symptoms].some((x) => (x || '').toLowerCase().includes(s))))
  }, [diseases, q, sev])

  const delVet = async (id) => {
    if (!window.confirm(t.confirmDelete)) return
    const { error } = await supabase.from('vet_centres').delete().eq('id', id)
    if (error) return setErr(error.message)
    load()
  }

  if (!diseases && !err) return <Spinner />
  if (!diseases) return <ErrorBox>{err}</ErrorBox>

  return (
    <div className="space-y-6">
      <PageHeader title={t.diseaseVet} subtitle={t.diseaseSub} />
      <ErrorBox>{err}</ErrorBox>
      <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">{t.vetDisclaimer}</p>

      <Card className="p-6">
        <CardTitle icon={Phone} right={isOwner && <Btn variant="soft" icon={Plus} onClick={() => setAdding(true)}>{t.addVet}</Btn>}>{t.vetCentres}</CardTitle>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {vets.map((v) => (
            <div key={v.id} className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{v.name}</p>
                {v.phone && <a href={`tel:${v.phone.replace(/[^\d+]/g, '')}`} className="text-brand-700 font-medium text-sm">{v.phone}</a>}
                {v.address && <p className="text-xs text-slate-500 mt-0.5">{v.address}</p>}
                {v.hours && <p className="text-xs text-slate-500">{v.hours}</p>}
                {v.notes && <p className="text-xs text-slate-500 mt-1">{v.notes}</p>}
              </div>
              {isOwner && v.farm_id === me.farm_id && <IconBtn label={t.delete} onClick={() => delVet(v.id)}><Trash2 className="w-4 h-4" /></IconBtn>}
            </div>
          ))}
        </div>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchDisease} aria-label={t.searchDisease} className={inputCls + ' pl-10'} />
        </div>
        <select value={sev} onChange={(e) => setSev(e.target.value)} aria-label={t.severity} className={inputCls + ' sm:w-48'}>
          <option value="">{t.allSeverities}</option>
          {['critical', 'warning', 'info'].map((s) => <option key={s} value={s}>{t['sev_' + s]}</option>)}
        </select>
      </div>
      {shown.length === 0 ? <Card><Empty>{t.noMatch}</Empty></Card> : <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">{shown.map((d) => <DiseaseCard key={d.id} d={d} />)}</div>}

      {adding && <Modal title={t.addVet} onClose={() => setAdding(false)}><VetForm farmId={me.farm_id} onCancel={() => setAdding(false)} onDone={() => { setAdding(false); load() }} /></Modal>}
    </div>
  )
}

function VetForm({ farmId, onDone, onCancel }) {
  const { t } = useLang()
  const [f, setF] = useState({ name: '', phone: '', address: '', hours: '', notes: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    if (!f.name.trim() || f.name.length > 120 || (f.phone && !/^[\d+\-\s()]{3,20}$/.test(f.phone))) return setErr(t.needFields)
    setBusy(true)
    const { error } = await supabase.from('vet_centres').insert({
      farm_id: farmId, name: f.name.trim(), kind: 'clinic', phone: f.phone.trim() || null, address: f.address.trim() || null, hours: f.hours.trim() || null, notes: f.notes.trim() || null,
    })
    setBusy(false)
    if (error) return setErr(error.message)
    onDone()
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t.name} htmlFor="vn"><input id="vn" className={inputCls} value={f.name} onChange={set('name')} /></Field>
      <Field label={t.phone} htmlFor="vp"><input id="vp" inputMode="tel" className={inputCls} value={f.phone} onChange={set('phone')} /></Field>
      <Field label={t.address} htmlFor="va"><input id="va" className={inputCls} value={f.address} onChange={set('address')} /></Field>
      <Field label={t.hours} htmlFor="vh"><input id="vh" className={inputCls} value={f.hours} onChange={set('hours')} /></Field>
      <Field label={t.note} htmlFor="vno"><input id="vno" className={inputCls} value={f.notes} onChange={set('notes')} /></Field>
      <ErrorBox>{err}</ErrorBox>
      <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onCancel}>{t.cancel}</Btn><Btn busy={busy}>{t.save}</Btn></div>
    </form>
  )
}
