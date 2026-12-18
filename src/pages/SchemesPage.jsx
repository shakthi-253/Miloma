import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, ChevronDown, ChevronUp, Search, FileText } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { PageHeader, Card, Badge, IconBtn, inputCls, Spinner, ErrorBox, Empty } from '../components/ui'

const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : null)

function SchemeCard({ s }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const url = safeUrl(s.apply_url)
  return (
    <Card className="overflow-hidden">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2 mb-2">
              <Badge tone="blue">{t['sc_' + s.category] || s.category}</Badge>
              <Badge tone="amber">{s.state === 'Central' ? t.centralGovt : s.state}</Badge>
            </div>
            <h3 className="font-bold text-slate-900">{s.title}</h3>
            {s.ministry && <p className="text-xs text-slate-500">{s.ministry}</p>}
          </div>
          <IconBtn label={open ? t.less : t.more} onClick={() => setOpen(!open)}>{open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</IconBtn>
        </div>
        <p className="text-sm text-slate-600 mt-2">{s.description}</p>
        <div className="mt-3 p-3 rounded-xl bg-brand-50 border border-brand-100"><p className="text-xs font-semibold text-brand-700 mb-0.5">{t.benefits}</p><p className="text-sm text-brand-900">{s.benefits}</p></div>
      </div>
      {open && (
        <div className="border-t border-slate-100 p-5 space-y-4 bg-slate-50/60">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">{t.eligibility}</p>
            <ul className="space-y-1">{s.eligibility.map((e) => <li key={e} className="text-sm text-slate-700 flex gap-2"><span className="text-brand-500">✓</span>{e}</li>)}</ul></div>
          <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">{t.documents}</p>
            <div className="flex flex-wrap gap-2">{s.documents.map((d) => <span key={d} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"><FileText className="w-3 h-3 text-slate-400" />{d}</span>)}</div></div>
          {url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium">{t.applyKnowMore} <ExternalLink className="w-3.5 h-3.5" /></a>}
        </div>
      )}
    </Card>
  )
}

export default function SchemesPage() {
  const { t } = useLang()
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    supabase.from('govt_schemes').select('*').order('title').then(({ data, error }) => (error ? setErr(t.loadFailed) : setRows(data || [])))
  }, [t.loadFailed])
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows || []).filter((r) => !s || [r.title, r.description, r.category].some((x) => (x || '').toLowerCase().includes(s)))
  }, [rows, q])
  if (err) return <ErrorBox>{err}</ErrorBox>
  if (!rows) return <Spinner />
  return (
    <div className="space-y-6">
      <PageHeader title={t.schemes} subtitle={t.schemesSub} />
      <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">{t.schemesDisclaimer}</p>
      <div className="relative max-w-xl">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchSchemes} aria-label={t.searchSchemes} className={inputCls + ' pl-10'} />
      </div>
      {shown.length === 0 ? <Card><Empty>{t.noMatch}</Empty></Card> : <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">{shown.map((s) => <SchemeCard key={s.id} s={s} />)}</div>}
    </div>
  )
}
