import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { HEALTH_KINDS } from './HealthLog'
import { Btn, Field, inputCls, ErrorBox } from './ui'

const schema = z.object({
  cow_id: z.string().min(1, 'required'),
  kind: z.enum(HEALTH_KINDS),
  title: z.string().trim().min(1, 'required').max(120),
  severity: z.enum(['info', 'warning', 'critical']),
  log_on: z.string().min(1, 'required'),
  note: z.string().trim().max(500).optional(),
})

export default function HealthEventForm({ cows, fixedCowId, onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [err, setErr] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { cow_id: fixedCowId || cows[0]?.id || '', kind: 'illness', title: '', severity: 'warning', log_on: localDate(), note: '' },
  })
  const msg = (e) => (e ? t['err_' + e.message] || t.needFields : undefined)

  const onSubmit = async (v) => {
    setErr('')
    const { error } = await supabase.from('health_logs').insert({
      farm_id: me.farm_id, cow_id: v.cow_id, kind: v.kind, title: v.title, severity: v.severity, log_on: v.log_on,
      note: v.note || null, status: v.severity === 'info' ? 'resolved' : 'open',
    })
    if (error) return setErr(error.message)
    // keep the cow's overall health status in step with a serious open event
    if (v.severity === 'critical') await supabase.from('cows').update({ health_status: 'critical' }).eq('id', v.cow_id)
    if (v.severity === 'warning') await supabase.from('cows').update({ health_status: 'attention' }).eq('id', v.cow_id).eq('health_status', 'healthy')
    onDone()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {!fixedCowId && (
        <Field label={t.cow} htmlFor="hc" error={msg(errors.cow_id)}>
          <select id="hc" className={inputCls} {...register('cow_id')}>
            {cows.map((c) => <option key={c.id} value={c.id}>{c.name} #{c.tag_no}</option>)}
          </select>
        </Field>
      )}
      <Field label={t.title} htmlFor="ht" error={msg(errors.title)}><input id="ht" className={inputCls} placeholder={t.healthTitleHint} {...register('title')} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.category} htmlFor="hk">
          <select id="hk" className={inputCls} {...register('kind')}>{HEALTH_KINDS.map((k) => <option key={k} value={k}>{t['rk_' + k] || t['hk_' + k]}</option>)}</select>
        </Field>
        <Field label={t.severity} htmlFor="hv">
          <select id="hv" className={inputCls} {...register('severity')}>{['info', 'warning', 'critical'].map((k) => <option key={k} value={k}>{t['sev_' + k]}</option>)}</select>
        </Field>
      </div>
      <Field label={t.date} htmlFor="hd" error={msg(errors.log_on)}><input id="hd" type="date" className={inputCls} {...register('log_on')} /></Field>
      <Field label={t.note} htmlFor="hn"><textarea id="hn" rows={2} className={inputCls} {...register('note')} /></Field>
      <ErrorBox>{err}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Btn type="button" variant="ghost" onClick={onCancel}>{t.cancel}</Btn>
        <Btn busy={isSubmitting} disabled={cows.length === 0}>{t.save}</Btn>
      </div>
    </form>
  )
}
