import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { supabase, localDate } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { decimalOnly } from '../lib/format'
import { Btn, Field, inputCls, ErrorBox } from './ui'

// Item name, price and date: every field is checked before anything is sent to the database.
// A future date is allowed on purpose (an order placed for next week still counts as an investment record).
const schema = z.object({
  investor: z.string().min(1, 'required'),
  new_name: z.string().trim().max(80).optional(),
  product: z.string().trim().min(1, 'required').max(200, 'toolong'),
  amount: z.string().trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, 'price')
    .refine((v) => Number(v) > 0, 'price'),
  invested_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'required')
    .refine((v) => !Number.isNaN(Date.parse(v)) && v >= '2000-01-01' && v <= '2100-12-31', 'date'),
  note: z.string().trim().max(300).optional(),
}).refine((v) => v.investor !== 'new' || (v.new_name && v.new_name.length > 0), { path: ['new_name'], message: 'required' })

export default function InvestmentForm({ record, investors, defaultInvestor, onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [err, setErr] = useState('')
  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      investor: record?.investor_id || defaultInvestor || investors[0]?.id || 'new',
      new_name: '',
      product: record?.product || '',
      amount: record ? String(Number(record.amount)) : '',
      invested_on: record?.invested_on || localDate(),
      note: record?.note || '',
    },
  })
  const isNew = watch('investor') === 'new'
  const msg = (e) => (e ? t['err_' + e.message] || t.needFields : undefined)

  const onSubmit = async (v) => {
    setErr('')
    let investorId = v.investor
    if (v.investor === 'new') {
      const { data, error: ie } = await supabase.from('investors').insert({ farm_id: me.farm_id, name: v.new_name.trim() }).select('id').single()
      if (ie) return setErr(/duplicate|unique/i.test(ie.message) ? t.investorExists : ie.message)
      investorId = data.id
    }
    const row = { investor_id: investorId, product: v.product, amount: Number(v.amount), invested_on: v.invested_on, note: v.note || null }
    const { error } = record
      ? await supabase.from('investments').update(row).eq('id', record.id)
      : await supabase.from('investments').insert({ ...row, farm_id: me.farm_id })
    if (error) return setErr(error.message)
    onDone()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Field label={t.investor} htmlFor="inv-who" error={msg(errors.investor)}>
        <select id="inv-who" className={inputCls} {...register('investor')}>
          {investors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          <option value="new">+ {t.newInvestor}</option>
        </select>
      </Field>
      {isNew && (
        <Field label={t.investorName} htmlFor="inv-new" error={msg(errors.new_name)}>
          <input id="inv-new" className={inputCls} {...register('new_name')} />
        </Field>
      )}
      <Field label={t.itemName} htmlFor="inv-item" error={msg(errors.product)}>
        <input id="inv-item" className={inputCls} placeholder={t.itemHint} {...register('product')} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`${t.price} (₹)`} htmlFor="inv-price" error={msg(errors.amount)}>
          <input id="inv-price" inputMode="decimal" className={inputCls} placeholder="25000"
            {...register('amount', { onChange: (e) => setValue('amount', decimalOnly(e.target.value)) })} />
        </Field>
        <Field label={t.date} htmlFor="inv-date" error={msg(errors.invested_on)}>
          <input id="inv-date" type="date" className={inputCls} {...register('invested_on')} />
        </Field>
      </div>
      <Field label={t.note} htmlFor="inv-note"><input id="inv-note" className={inputCls} {...register('note')} /></Field>
      <ErrorBox>{err}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Btn type="button" variant="ghost" onClick={onCancel}>{t.cancel}</Btn>
        <Btn busy={isSubmitting}>{t.save}</Btn>
      </div>
    </form>
  )
}
