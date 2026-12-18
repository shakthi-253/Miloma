import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Camera } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { compressImage } from '../lib/image'
import { STATUSES, HEALTH_STATUSES, BREEDS, photoPath } from '../lib/cattle'
import { Btn, Field, inputCls, ErrorBox } from './ui'
import CowAvatar from './CowAvatar'

const schema = z.object({
  tag_no: z.string().trim().min(1, 'required').max(30),
  name: z.string().trim().min(1, 'required').max(60),
  breed: z.string().trim().max(60).optional().or(z.literal('')),
  gender: z.enum(['female', 'male']),
  status: z.enum(STATUSES),
  health_status: z.enum(HEALTH_STATUSES),
  weight_kg: z.string().trim().optional().refine((v) => !v || (Number(v) >= 0 && Number(v) <= 2000), 'range'),
  date_of_birth: z.string().optional().refine((v) => !v || v <= new Date().toLocaleDateString('en-CA'), 'future'),
  notes: z.string().trim().max(1000).optional(),
})

// Used both to add a cow and to edit one. `cow` is null when adding.
export default function CowForm({ cow, onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(cow?.photo_url || '')
  const [err, setErr] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      tag_no: cow?.tag_no || '', name: cow?.name || '', breed: cow?.breed || '', gender: cow?.gender || 'female',
      status: cow?.status || 'milking', health_status: cow?.health_status || 'healthy',
      weight_kg: cow?.weight_kg != null ? String(cow.weight_kg) : '', date_of_birth: cow?.date_of_birth || '', notes: cow?.notes || '',
    },
  })
  const msg = (e) => (e ? t['err_' + e.message] || t.needFields : undefined)

  const pick = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  const onSubmit = async (v) => {
    setErr('')
    const row = {
      tag_no: v.tag_no, name: v.name, breed: v.breed || null, gender: v.gender, status: v.status, health_status: v.health_status,
      weight_kg: v.weight_kg ? Number(v.weight_kg) : null, date_of_birth: v.date_of_birth || null, notes: v.notes || null,
    }
    const q = cow
      ? supabase.from('cows').update(row).eq('id', cow.id).select('id').single()
      : supabase.from('cows').insert({ ...row, farm_id: me.farm_id }).select('id').single()
    const { data, error } = await q
    if (error) return setErr(/duplicate|unique/i.test(error.message) ? t.tagTaken : error.message)
    if (file) {
      try {
        const blob = await compressImage(file)
        const path = photoPath(me.farm_id, data.id)
        const up = await supabase.storage.from('cow-photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
        if (up.error) throw up.error
        const { data: pub } = supabase.storage.from('cow-photos').getPublicUrl(path)
        await supabase.from('cows').update({ photo_url: `${pub.publicUrl}?v=${Date.now()}` }).eq('id', data.id)
      } catch {
        window.alert(t.photoFailed)
      }
    }
    onDone(data.id)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="flex items-center gap-4">
        <CowAvatar cow={{ photo_url: preview }} size={64} />
        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-700 cursor-pointer hover:bg-slate-50">
          <Camera className="w-4 h-4" /> {t.addPhoto}
          <input type="file" accept="image/*" className="sr-only" onChange={pick} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.cowId} htmlFor="tag" error={msg(errors.tag_no)}><input id="tag" className={inputCls} {...register('tag_no')} /></Field>
        <Field label={t.cowName} htmlFor="nm" error={msg(errors.name)}><input id="nm" className={inputCls} {...register('name')} /></Field>
        <Field label={t.breed} htmlFor="br">
          <input id="br" list="breeds" className={inputCls} {...register('breed')} />
          <datalist id="breeds">{BREEDS.map((b) => <option key={b} value={b} />)}</datalist>
        </Field>
        <Field label={t.gender} htmlFor="gn">
          <select id="gn" className={inputCls} {...register('gender')}><option value="female">{t.female}</option><option value="male">{t.male}</option></select>
        </Field>
        <Field label={t.status} htmlFor="st">
          <select id="st" className={inputCls} {...register('status')}>{STATUSES.map((s) => <option key={s} value={s}>{t['st_' + s]}</option>)}</select>
        </Field>
        <Field label={t.healthStatus} htmlFor="hs">
          <select id="hs" className={inputCls} {...register('health_status')}>{HEALTH_STATUSES.map((s) => <option key={s} value={s}>{t['hs_' + s]}</option>)}</select>
        </Field>
        <Field label={t.weightKg} htmlFor="wt" error={msg(errors.weight_kg)}><input id="wt" inputMode="decimal" className={inputCls} {...register('weight_kg')} /></Field>
        <Field label={t.dob} htmlFor="dob" error={msg(errors.date_of_birth)}><input id="dob" type="date" className={inputCls} {...register('date_of_birth')} /></Field>
      </div>
      <Field label={t.note} htmlFor="nt"><textarea id="nt" rows={2} className={inputCls} {...register('notes')} /></Field>
      <ErrorBox>{err}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Btn type="button" variant="ghost" onClick={onCancel}>{t.cancel}</Btn>
        <Btn busy={isSubmitting}>{t.save}</Btn>
      </div>
    </form>
  )
}
