import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { Btn, Field, inputCls, ErrorBox } from './ui'

export const BREEDING_TYPES = ['heat_observed', 'inseminated', 'pregnancy_check', 'calving', 'dry_off']

const schema = z.object({
  cow_id: z.string().min(1, 'required'),
  event_type: z.enum(BREEDING_TYPES),
  breeding_date: z.string().min(1, 'required'),
  semen_bull: z.string().trim().max(80).optional(),
  expected_calving_date: z.string().optional(),
  result: z.enum(['', 'pregnant', 'not_pregnant', 'pending']).optional(),
  calf_gender: z.enum(['', 'male', 'female']).optional(),
  notes: z.string().trim().max(500).optional(),
}).refine((v) => !v.expected_calving_date || v.expected_calving_date >= v.breeding_date, { path: ['expected_calving_date'], message: 'order' })

// cows: list to pick from. fixedCowId: lock the cow (used from a cow profile).
export default function BreedingForm({ cows, fixedCowId, onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [err, setErr] = useState('')
  const { register, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { cow_id: fixedCowId || cows[0]?.id || '', event_type: 'inseminated', breeding_date: localDate(), semen_bull: '', expected_calving_date: '', result: '', calf_gender: '', notes: '' },
  })
  const type = watch('event_type')
  const date = watch('breeding_date')
  const msg = (e) => (e ? t['err_' + e.message] || t.needFields : undefined)

  const onSubmit = async (v) => {
    setErr('')
    const row = {
      farm_id: me.farm_id, cow_id: v.cow_id, event_type: v.event_type, breeding_date: v.breeding_date,
      semen_bull: v.event_type === 'inseminated' ? v.semen_bull || null : null,
      expected_calving_date: ['inseminated', 'pregnancy_check'].includes(v.event_type) ? v.expected_calving_date || null : null,
      result: v.event_type === 'pregnancy_check' ? v.result || null : null,
      calf_birth_date: v.event_type === 'calving' ? v.breeding_date : null,
      calf_gender: v.event_type === 'calving' ? v.calf_gender || null : null,
      notes: v.notes || null,
    }
    const { error } = await supabase.from('breedings').insert(row)
    if (error) return setErr(error.message)
    onDone()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {!fixedCowId && (
        <Field label={t.cow} htmlFor="bc" error={msg(errors.cow_id)}>
          <select id="bc" className={inputCls} {...register('cow_id')}>
            {cows.map((c) => <option key={c.id} value={c.id}>{c.name} #{c.tag_no}</option>)}
          </select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.eventType} htmlFor="bt">
          <select id="bt" className={inputCls} {...register('event_type')}>
            {BREEDING_TYPES.map((x) => <option key={x} value={x}>{t['bt_' + x]}</option>)}
          </select>
        </Field>
        <Field label={t.date} htmlFor="bd" error={msg(errors.breeding_date)}><input id="bd" type="date" className={inputCls} {...register('breeding_date')} /></Field>
      </div>
      {type === 'inseminated' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.semenBull} htmlFor="sb"><input id="sb" className={inputCls} {...register('semen_bull')} /></Field>
          <Field label={t.expectedCalving} htmlFor="ec" error={msg(errors.expected_calving_date)}
            hint={<button type="button" className="text-brand-700 underline" onClick={() => setValue('expected_calving_date', addDays(date, 283))}>{t.autoFill283}</button>}>
            <input id="ec" type="date" className={inputCls} {...register('expected_calving_date')} />
          </Field>
        </div>
      )}
      {type === 'pregnancy_check' && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.result} htmlFor="rs">
            <select id="rs" className={inputCls} {...register('result')}>
              <option value="">–</option>
              {['pregnant', 'not_pregnant', 'pending'].map((x) => <option key={x} value={x}>{t['res_' + x]}</option>)}
            </select>
          </Field>
          <Field label={t.expectedCalving} htmlFor="ec2" error={msg(errors.expected_calving_date)}><input id="ec2" type="date" className={inputCls} {...register('expected_calving_date')} /></Field>
        </div>
      )}
      {type === 'calving' && (
        <Field label={t.calfGender} htmlFor="cg">
          <select id="cg" className={inputCls} {...register('calf_gender')}>
            <option value="">–</option><option value="female">{t.female}</option><option value="male">{t.male}</option>
          </select>
        </Field>
      )}
      <Field label={t.note} htmlFor="bn"><input id="bn" className={inputCls} {...register('notes')} /></Field>
      <ErrorBox>{err}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Btn type="button" variant="ghost" onClick={onCancel}>{t.cancel}</Btn>
        <Btn busy={isSubmitting} disabled={cows.length === 0}>{t.save}</Btn>
      </div>
    </form>
  )
}
