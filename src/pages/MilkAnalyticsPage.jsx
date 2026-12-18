import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Legend,
} from 'recharts'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate, toNum, decimalOnly } from '../lib/format'
import { PageHeader, Card, CardTitle, Btn, Stat, Spinner, ErrorBox, Empty, Modal, Field, inputCls } from '../components/ui'
import { Droplets, TrendingUp, Trophy } from 'lucide-react'

export default function MilkAnalyticsPage() {
  const { me } = useAuth()
  const { t, lang } = useLang()
  const [days, setDays] = useState(30)
  const [farm, setFarm] = useState(null)
  const [perCow, setPerCow] = useState([])
  const [cows, setCows] = useState([])
  const [err, setErr] = useState('')
  const [logging, setLogging] = useState(false)
  const today = localDate()

  const load = useCallback(async () => {
    const from = addDays(today, -(days - 1))
    const [m, r, c] = await Promise.all([
      supabase.from('milk_entries').select('entry_date, session, litres').gte('entry_date', from),
      supabase.from('cow_milk_records').select('cow_id, recorded_on, litres').gte('recorded_on', from),
      supabase.from('cows').select('id, name, tag_no, status').in('status', ['milking', 'dry', 'pregnant']).order('tag_no'),
    ])
    if (m.error || r.error || c.error) return setErr(t.loadFailed)
    setErr('')
    setFarm(m.data || [])
    setPerCow(r.data || [])
    setCows(c.data || [])
  }, [days, today, t.loadFailed])
  useEffect(() => { load() }, [load])

  const series = useMemo(() => {
    if (!farm) return []
    return Array.from({ length: days }, (_, i) => {
      const d = addDays(today, i - (days - 1))
      const rows = farm.filter((e) => e.entry_date === d)
      const sum = (s) => rows.filter((e) => e.session === s).reduce((a, e) => a + Number(e.litres), 0)
      return { d, label: fmtDate(d, lang, { day: 'numeric', month: 'short' }), morning: sum('morning'), evening: sum('evening'), total: sum('morning') + sum('evening') }
    })
  }, [farm, days, today, lang])

  const top = useMemo(() => {
    const byCow = {}
    for (const r of perCow) byCow[r.cow_id] = (byCow[r.cow_id] || 0) + Number(r.litres)
    const name = Object.fromEntries(cows.map((c) => [c.id, `${c.name} #${c.tag_no}`]))
    return Object.entries(byCow).map(([id, litres]) => ({ name: name[id] || '?', litres: Math.round(litres * 10) / 10 }))
      .sort((a, b) => b.litres - a.litres).slice(0, 8)
  }, [perCow, cows])

  if (err) return <ErrorBox>{err}</ErrorBox>
  if (!farm) return <Spinner />

  const total = series.reduce((a, s) => a + s.total, 0)
  const withMilk = series.filter((s) => s.total > 0)
  const best = withMilk.reduce((b, s) => (s.total > (b?.total ?? 0) ? s : b), null)

  return (
    <div className="space-y-6">
      <PageHeader title={t.milkAnalytics} subtitle={t.milkAnalyticsSub}
        actions={<>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label={t.period} className={inputCls + ' w-auto'}>
            {[7, 30, 90].map((n) => <option key={n} value={n}>{t.lastNDays.replace('{n}', n)}</option>)}
          </select>
          <Btn icon={Plus} onClick={() => setLogging(true)} disabled={cows.length === 0}>{t.logCowMilk}</Btn>
        </>} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat icon={Droplets} label={t.totalMilk} value={`${fmtL(total)} ${t.litres}`} />
        <Stat icon={TrendingUp} tone="green" label={t.avgPerDay} value={`${fmtL(withMilk.length ? total / withMilk.length : 0)} ${t.litres}`} sub={`${withMilk.length} ${t.daysRecorded}`} />
        <Stat icon={Trophy} tone="amber" label={t.bestDayLabel} value={best ? `${fmtL(best.total)} ${t.litres}` : '–'} sub={best?.label} />
      </div>

      <Card className="p-6">
        <CardTitle icon={Droplets}>{t.dailyProduction}</CardTitle>
        {total === 0 ? <Empty>{t.noMilk}</Empty> : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={24} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="morning" name={t.morning} stackId="1" stroke="#f6b02a" fill="#fde7b0" />
                <Area type="monotone" dataKey="evening" name={t.evening} stackId="1" stroke="#7c3aed" fill="#ddd0fb" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card className="p-6">
        <CardTitle icon={Trophy}>{t.topCows}</CardTitle>
        <p className="text-xs text-slate-500 -mt-2 mb-3">{t.topCowsNote}</p>
        {top.length === 0 ? <Empty>{t.noCowMilk}</Empty> : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top} layout="vertical" margin={{ left: 24, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v} ${t.litres}`, t.litres]} />
                <Bar dataKey="litres" fill="#0d6efd" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {logging && <Modal title={t.logCowMilk} onClose={() => setLogging(false)}><CowMilkForm cows={cows} farmId={me.farm_id} onCancel={() => setLogging(false)} onDone={() => { setLogging(false); load() }} /></Modal>}
    </div>
  )
}

function CowMilkForm({ cows, farmId, onDone, onCancel }) {
  const { t } = useLang()
  const [f, setF] = useState({ cow: cows[0]?.id || '', date: localDate(), session: 'morning', litres: '', fat: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const litres = toNum(f.litres)
    const fat = f.fat === '' ? null : toNum(f.fat)
    if (!f.cow || litres == null || litres < 0 || !f.date || (fat != null && (fat < 0 || fat > 15))) return setErr(t.needFields)
    setBusy(true)
    const { error } = await supabase.from('cow_milk_records').upsert(
      { farm_id: farmId, cow_id: f.cow, recorded_on: f.date, session: f.session, litres, fat_percent: fat },
      { onConflict: 'cow_id,recorded_on,session' })
    setBusy(false)
    if (error) return setErr(error.message)
    onDone()
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t.cow} htmlFor="cm-c"><select id="cm-c" className={inputCls} value={f.cow} onChange={(e) => setF({ ...f, cow: e.target.value })}>{cows.map((c) => <option key={c.id} value={c.id}>{c.name} #{c.tag_no}</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.date} htmlFor="cm-d"><input id="cm-d" type="date" max={localDate()} className={inputCls} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label={t.session} htmlFor="cm-s"><select id="cm-s" className={inputCls} value={f.session} onChange={(e) => setF({ ...f, session: e.target.value })}><option value="morning">{t.morning}</option><option value="evening">{t.evening}</option></select></Field>
        <Field label={t.litres} htmlFor="cm-l"><input id="cm-l" inputMode="decimal" className={inputCls} value={f.litres} onChange={(e) => setF({ ...f, litres: decimalOnly(e.target.value) })} /></Field>
        <Field label={t.fatPercent} htmlFor="cm-f"><input id="cm-f" inputMode="decimal" className={inputCls} value={f.fat} onChange={(e) => setF({ ...f, fat: decimalOnly(e.target.value) })} /></Field>
      </div>
      <ErrorBox>{err}</ErrorBox>
      <div className="flex justify-end gap-2"><Btn type="button" variant="ghost" onClick={onCancel}>{t.cancel}</Btn><Btn busy={busy}>{t.save}</Btn></div>
    </form>
  )
}
