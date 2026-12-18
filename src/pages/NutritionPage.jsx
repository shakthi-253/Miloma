import { useEffect, useState } from 'react'
import { Wheat, Droplets, Calendar } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { PageHeader, Card, CardTitle, Spinner, ErrorBox, Field, inputCls } from '../components/ui'

const STAGES = ['milking', 'dry', 'pregnant', 'heifer', 'calf']
const stageKey = (s) => s // feed_guides.key for stages equals cows.status values (lactating -> milking)

export default function NutritionPage() {
  const { t } = useLang()
  const [guides, setGuides] = useState(null)
  const [err, setErr] = useState('')
  const [breed, setBreed] = useState('')
  const [stage, setStage] = useState('milking')

  useEffect(() => {
    supabase.from('feed_guides').select('kind, key, data').then(({ data, error }) => {
      if (error) return setErr(t.loadFailed)
      setGuides(data || [])
      const first = (data || []).find((g) => g.kind === 'breed')
      if (first) setBreed(first.key)
    })
  }, [t.loadFailed])

  if (err) return <ErrorBox>{err}</ErrorBox>
  if (!guides) return <Spinner />

  const get = (kind, key) => guides.find((g) => g.kind === kind && g.key === key)?.data
  const breeds = guides.filter((g) => g.kind === 'breed').map((g) => g.key)
  const bg = get('breed', breed)
  // stage guide rows are stored under the older "lactating" key: map milking -> lactating
  const sg = get('stage', stage === 'milking' ? 'lactating' : stageKey(stage))
  const fodder = get('fodder', 'calendar') || []

  return (
    <div className="space-y-6">
      <PageHeader title={t.nutritionGuide} subtitle={t.nutritionSub} />
      <Card className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        <Field label={t.breed} htmlFor="nb"><select id="nb" className={inputCls} value={breed} onChange={(e) => setBreed(e.target.value)}>{breeds.map((b) => <option key={b}>{b}</option>)}</select></Field>
        <Field label={t.lactationStage} htmlFor="ns"><select id="ns" className={inputCls} value={stage} onChange={(e) => setStage(e.target.value)}>{STAGES.map((s) => <option key={s} value={s}>{t['st_' + s]}</option>)}</select></Field>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {bg && (
          <Card className="p-6">
            <CardTitle icon={Wheat}>{t.nutrientReq} – {breed}</CardTitle>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {[
                [t.dryMatter, `${bg.dry_matter_kg_per_100kg_bw} kg / 100 kg`],
                [t.crudeProtein, `${bg.crude_protein_percent}%`],
                ['TDN', `${bg.total_digestible_nutrients_percent}%`],
                [t.calcium, `${bg.calcium_g_per_day} g/${t.day}`],
                [t.phosphorus, `${bg.phosphorus_g_per_day} g/${t.day}`],
              ].map(([l, v]) => (
                <div key={l} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">{l}</p><p className="text-sm font-bold text-slate-900 mt-0.5">{v}</p>
                </div>
              ))}
            </div>
            <p className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-800">{bg.notes}</p>
          </Card>
        )}
        {sg && (
          <Card className="p-6">
            <CardTitle icon={Droplets}>{t.dailyRation} – {t['st_' + stage]}</CardTitle>
            <p className="p-3 rounded-xl bg-sky-50 border border-sky-100 text-sm text-sky-800 mb-4">{t.water}: <strong>{sg.water_requirement_litres}</strong></p>
            <div className="mb-4">
              {Object.entries(sg.sample_ration_per_day).map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 py-2 border-b border-slate-100 last:border-0">
                  <span className="text-sm text-slate-600">{k}</span><span className="text-sm font-semibold text-slate-900 text-right">{v}</span>
                </div>
              ))}
            </div>
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">{t.feedingTips}</p>
            <ul className="space-y-1.5">{sg.feeding_tips.map((x, i) => <li key={i} className="text-sm text-slate-700 flex gap-2"><span className="text-brand-500">•</span>{x}</li>)}</ul>
          </Card>
        )}
      </div>

      <Card className="p-6">
        <CardTitle icon={Calendar}>{t.fodderCalendar}</CardTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {fodder.map((s) => (
            <div key={s.season} className="p-4 rounded-xl bg-brand-50 border border-brand-100">
              <p className="text-xs font-bold text-brand-700 mb-2">{s.season}</p>
              <ul className="space-y-1">{s.crops.map((c) => <li key={c} className="text-sm text-slate-700">🌿 {c}</li>)}</ul>
            </div>
          ))}
        </div>
      </Card>
      <p className="text-xs text-slate-400">{t.guideDisclaimer}</p>
    </div>
  )
}
