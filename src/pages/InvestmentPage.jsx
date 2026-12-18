import { useCallback, useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Download, PiggyBank, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { fmtDate } from '../lib/format'
import { fmtMoney } from '../lib/money'
import { downloadCsv } from '../lib/csv'
import { PageHeader, Card, Btn, IconBtn, Spinner, ErrorBox, Empty, Modal } from '../components/ui'
import InvestmentForm from '../components/InvestmentForm'

const PAGE = 1000   // enough to show every investor's full list; totals always come from the database

export default function InvestmentPage() {
  const { t, lang } = useLang()
  const [summary, setSummary] = useState(null)   // { total, records } straight from the database
  const [rows, setRows] = useState([])
  const [investors, setInvestors] = useState([])
  const [byInvestor, setByInvestor] = useState([])
  const [filter, setFilter] = useState('all')   // 'all' | 'none' | investor id
  const names = Object.fromEntries(investors.map((x) => [x.id, x.name]))
  const [modal, setModal] = useState(null)        // null | 'add' | record being edited
  const [err, setErr] = useState('')
  const [loaded, setLoaded] = useState(false)

  // Always re-read the total from the database after any change: add, edit and delete never trust local maths.
  const load = useCallback(async (limit = PAGE) => {
    let q = supabase.from('investments').select('id, product, amount, invested_on, note, investor_id', )
      .order('invested_on', { ascending: false }).order('created_at', { ascending: false }).range(0, limit - 1)
    if (filter === 'none') q = q.is('investor_id', null)
    else if (filter !== 'all') q = q.eq('investor_id', filter)
    const [s, l, i, b] = await Promise.all([
      supabase.rpc('investment_summary'),
      q,
      supabase.from('investors').select('id, name').order('name'),
      supabase.rpc('investment_by_investor'),
    ])
    if (s.error || l.error || b.error) return setErr(t.loadFailed)
    setErr('')
    setSummary((s.data || [])[0] || { total: 0, records: 0 })
    setRows(l.data || [])
    setInvestors(i.data || [])
    setByInvestor(b.data || [])
    setLoaded(true)
  }, [t.loadFailed, filter])
  useEffect(() => { load() }, [load])

  const reload = () => load(Math.max(PAGE, rows.length))

  const remove = async (r) => {
    if (!window.confirm(`${t.confirmDelete}\n${r.product} – ${fmtMoney(r.amount)}`)) return
    const { error } = await supabase.from('investments').delete().eq('id', r.id)
    if (error) return setErr(error.message)
    reload()
  }

  const exportCsv = async () => {
    const { data, error } = await supabase.from('investments').select('investor_id, product, amount, invested_on, note').order('invested_on')
    if (error) return setErr(error.message)
    downloadCsv('miloma-investments.csv', [t.investor, t.itemName, t.price, t.date, t.note], (data || []).map((r) => [names[r.investor_id] || '', r.product, r.amount, r.invested_on, r.note]))
  }

  if (!loaded && !err) return <Spinner />
  if (!loaded) return <ErrorBox>{err}</ErrorBox>

  const groups = (() => {
    const m = new Map()
    for (const r of rows) {
      const key = r.investor_id || 'none'
      if (!m.has(key)) m.set(key, { key, name: names[r.investor_id] || t.unassigned, items: [], total: 0 })
      const g = m.get(key); g.items.push(r); g.total += Number(r.amount) || 0
    }
    const order = byInvestor.map((b) => b.investor_id || 'none')
    return [...m.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  })()

  const day = (iso) => fmtDate(iso, lang, { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <div className="space-y-6">
      <PageHeader title={t.investment} subtitle={t.investmentSub}
        actions={<>
          <Btn variant="ghost" icon={Download} onClick={exportCsv}>CSV</Btn>
          <Btn icon={Plus} onClick={() => setModal('add')}>{t.addInvestment}</Btn>
        </>} />
      <ErrorBox>{err}</ErrorBox>

      <Card className="p-6 bg-gradient-to-br from-brand-600 to-violet-600 border-0 text-white">
        <div className="flex items-center gap-4">
          <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center"><PiggyBank className="w-6 h-6" /></span>
          <div>
            <p className="text-sm text-brand-100">{t.totalInvested}</p>
            <p className="text-3xl sm:text-4xl font-extrabold font-display" data-testid="investment-total">{fmtMoney(summary.total)}</p>
            <p className="text-xs text-brand-100 mt-1">{summary.records} {t.entries}</p>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2 font-display mb-4"><Users className="w-4 h-4 text-brand-600" /> {t.byInvestor}</h2>
        {byInvestor.length === 0 ? <p className="text-sm text-slate-500">{t.noInvestors}</p> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {byInvestor.map((b) => {
              const key = b.investor_id || 'none'
              const on = filter === key
              return (
                <button key={key} onClick={() => setFilter(on ? 'all' : key)} aria-pressed={on}
                  className={`text-left p-4 rounded-xl border transition ${on ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-brand-300'}`}>
                  <p className="text-sm font-medium text-slate-900 truncate">{b.investor_name || t.unassigned}</p>
                  <p className="text-xl font-bold font-display text-slate-900 mt-0.5">{fmtMoney(b.total)}</p>
                  <p className="text-xs text-slate-500">{b.records} {t.entries}</p>
                </button>
              )
            })}
          </div>
        )}
        {filter !== 'all' && <button onClick={() => setFilter('all')} className="mt-3 text-xs font-medium text-brand-700 underline">{t.allInvestors}</button>}
      </Card>

      {rows.length === 0 ? <Card><Empty>{t.noInvestments}</Empty></Card> : groups.map((g) => (
        <Card key={g.key} className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-50 border-b border-slate-100">
            <div className="min-w-0">
              <h3 className="font-display font-semibold text-slate-900 truncate">{g.name}</h3>
              <p className="text-xs text-slate-500">{g.items.length} {t.entries}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-slate-500">{t.totalInvested}</p>
              <p className="text-lg font-bold font-display text-brand-700 tabular-nums" data-testid={`investor-total-${g.key}`}>{fmtMoney(g.total)}</p>
            </div>
          </div>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <th className="px-5 py-3 font-semibold">{t.itemName}</th>
                  <th className="px-5 py-3 font-semibold">{t.date}</th>
                  <th className="px-5 py-3 font-semibold">{t.investor}</th>
                  <th className="px-5 py-3 font-semibold text-right">{t.price}</th>
                  <th className="px-5 py-3 w-24"><span className="sr-only">{t.actions}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {g.items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{r.product}</p>
                      {r.note && <p className="text-xs text-slate-500">{r.note}</p>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">{day(r.invested_on)}</td>
                    <td className="px-5 py-3.5 text-slate-700">{names[r.investor_id] || t.unassigned}</td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums">{fmtMoney(r.amount)}</td>
                    <td className="px-3 py-3.5">
                      <div className="flex justify-end">
                        <IconBtn label={t.edit} onClick={() => setModal(r)}><Pencil className="w-4 h-4" /></IconBtn>
                        <IconBtn label={t.delete} onClick={() => remove(r)} className="hover:text-red-600"><Trash2 className="w-4 h-4" /></IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/60">
                  <td className="px-5 py-3 font-semibold text-slate-700" colSpan={3}>{g.name} – {t.totalInvested}</td>
                  <td className="px-5 py-3 text-right font-bold tabular-nums text-slate-900">{fmtMoney(g.total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <ul className="sm:hidden divide-y divide-slate-100">
            {g.items.map((r) => (
              <li key={r.id} className="px-4 py-3.5 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate">{r.product}</p>
                  <p className="text-xs text-slate-500">{day(r.invested_on)} · {names[r.investor_id] || t.unassigned}{r.note ? ` · ${r.note}` : ''}</p>
                </div>
                <p className="font-semibold tabular-nums">{fmtMoney(r.amount)}</p>
                <div className="flex">
                  <IconBtn label={t.edit} onClick={() => setModal(r)}><Pencil className="w-4 h-4" /></IconBtn>
                  <IconBtn label={t.delete} onClick={() => remove(r)}><Trash2 className="w-4 h-4" /></IconBtn>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ))}

      {modal && (
        <Modal title={modal === 'add' ? t.addInvestment : t.editInvestment} onClose={() => setModal(null)}>
          <InvestmentForm record={modal === 'add' ? null : modal} investors={investors} defaultInvestor={filter !== 'all' && filter !== 'none' ? filter : undefined} onCancel={() => setModal(null)} onDone={() => { setModal(null); reload() }} />
        </Modal>
      )}
    </div>
  )
}
