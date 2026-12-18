import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Droplets, IndianRupee, Wallet, PiggyBank, Beef, Wheat, AlertTriangle, HeartPulse, Baby, Plus, ArrowRight,
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell,
} from 'recharts'
import { supabase, localDate, addDays } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { fmtL, fmtDate } from '../lib/format'
import { fmtMoney, monthStart, monthEnd } from '../lib/money'
import { daysLeft } from '../lib/feed'
import { breedingAlerts, healthAlerts } from '../lib/alerts'
import { Card, CardTitle, Stat, Badge, Btn, Spinner, ErrorBox, PageHeader } from '../components/ui'

const ACTIVE = ['milking', 'dry', 'pregnant', 'heifer', 'calf']
const STATUS_COLOURS = { milking: '#0d6efd', dry: '#f6b02a', pregnant: '#7c3aed', heifer: '#14b8a6', calf: '#94a3b8', sold: '#cbd5e1', dead: '#fca5a5' }

export default function DashboardPage() {
  const { me, isOwner } = useAuth()
  const { t, lang } = useLang()
  const [d, setD] = useState(null)
  const [failed, setFailed] = useState(false)
  const today = localDate()

  useEffect(() => {
    let alive = true
    ;(async () => {
      const from = monthStart(today)
      const chartFrom = addDays(today, -13)
      const milkFrom = chartFrom < from ? chartFrom : from
      const calls = [
        supabase.from('cows').select('id, tag_no, name, status, health_status'),
        supabase.from('milk_entries').select('entry_date, litres').gte('entry_date', milkFrom),
        supabase.from('feed_items').select('id, name, unit, stock_qty'),
        supabase.from('feed_usage').select('item_id, used_on, qty').gte('used_on', addDays(today, -6)),
        supabase.from('breedings').select('cow_id, breeding_date, event_type, result, expected_calving_date').gte('breeding_date', addDays(today, -330)),
        supabase.from('health_logs').select('cow_id, log_on, kind, title, severity').eq('status', 'open'),
      ]
      if (isOwner) {
        calls.push(supabase.rpc('buyer_summary', { p_from: from, p_to: monthEnd(today) }))
        calls.push(supabase.rpc('investment_summary'))
      }
      const res = await Promise.all(calls)
      if (!alive) return
      if (res.slice(0, 6).some((r) => r.error) || (isOwner && res.slice(6).some((r) => r.error))) return setFailed(true)
      setD({
        cows: res[0].data || [], milk: res[1].data || [], feed: res[2].data || [], usage: res[3].data || [],
        breed: res[4].data || [], health: res[5].data || [],
        money: isOwner ? res[6].data || [] : null,
        invest: isOwner ? (res[7].data || [])[0] || { total: 0, records: 0 } : null,
      })
    })()
    return () => { alive = false }
  }, [today, isOwner])

  if (failed) return <ErrorBox>{t.loadFailed}</ErrorBox>
  if (!d) return <Spinner />

  const monthFrom = monthStart(today)
  const month = d.milk.filter((e) => e.entry_date >= monthFrom).reduce((a, e) => a + Number(e.litres), 0)
  const todayL = d.milk.filter((e) => e.entry_date === today).reduce((a, e) => a + Number(e.litres), 0)
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const chart = days.map((day) => ({
    day: fmtDate(day, lang, { day: 'numeric', month: 'short' }),
    litres: Math.round(d.milk.filter((e) => e.entry_date === day).reduce((a, e) => a + Number(e.litres), 0) * 10) / 10,
  }))

  const activeCows = d.cows.filter((c) => ACTIVE.includes(c.status))
  const herd = Object.keys(STATUS_COLOURS)
    .map((s) => ({ key: s, name: t['st_' + s], value: d.cows.filter((c) => c.status === s).length }))
    .filter((x) => x.value > 0)

  const feedRows = d.feed
    .map((f) => ({ ...f, left: daysLeft(f, d.usage, today) }))
    .filter((f) => f.left !== null || Number(f.stock_qty) <= 0)
    .sort((a, b) => (a.left ?? -1) - (b.left ?? -1))
  const lowFeed = feedRows.filter((f) => f.left === null || f.left <= 7)

  const alerts = [...healthAlerts(d.health, d.cows), ...breedingAlerts(d.breed, d.cows, today)]

  const income = d.money ? d.money.reduce((a, r) => a + Number(r.period_income), 0) : 0
  const allIncome = d.money ? d.money.reduce((a, r) => a + Number(r.total_income), 0) : 0
  const dues = d.money ? d.money.reduce((a, r) => a + Number(r.total_income) - Number(r.total_paid), 0) : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.hello}, ${me.full_name.split(' ')[0]}`}
        subtitle={fmtDate(today, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        actions={<Link to="/milk"><Btn icon={Plus}>{t.addMilk}</Btn></Link>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat icon={Droplets} label={t.litresThisMonth} value={`${fmtL(month)} ${t.litres}`} sub={`${t.todaysMilk}: ${fmtL(todayL)} ${t.litres}`} />
        <Stat icon={Beef} tone="violet" label={t.activeCows} value={activeCows.length} sub={`${d.cows.length} ${t.totalRecords}`} />
        {isOwner && <Stat icon={IndianRupee} tone="green" label={t.incomeMonth} value={fmtMoney(income)} sub={`${t.allTime}: ${fmtMoney(allIncome)}`} />}
        {isOwner && <Stat icon={Wallet} tone="red" label={t.totalDue} value={fmtMoney(dues)} sub={t.dueFromBuyers} />}
        {isOwner && <Stat icon={PiggyBank} tone="amber" label={t.totalInvested} value={fmtMoney(d.invest.total)} sub={`${d.invest.records} ${t.entries}`} />}
        <Stat icon={Wheat} tone={lowFeed.length ? 'red' : 'green'} label={t.feedStatus}
          value={lowFeed.length ? `${lowFeed.length} ${t.feedLow}` : t.feedOk} sub={`${d.feed.length} ${t.feedItems}`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="p-6 xl:col-span-2">
          <CardTitle icon={Droplets} right={<Link to="/milk-analytics" className="text-xs font-medium text-brand-700 inline-flex items-center gap-1">{t.milkAnalytics} <ArrowRight className="w-3 h-3" /></Link>}>
            {t.last14}
          </CardTitle>
          {chart.every((c) => c.litres === 0) ? (
            <p className="text-sm text-slate-500 py-10 text-center">{t.noMilk}</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => [`${v} ${t.litres}`, t.litres]} />
                  <Bar dataKey="litres" fill="#0d6efd" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <CardTitle icon={Beef} right={<Link to="/cattle" className="text-xs font-medium text-brand-700 inline-flex items-center gap-1">{t.cows} <ArrowRight className="w-3 h-3" /></Link>}>{t.herd}</CardTitle>
          {herd.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">{t.noCows}</p>
          ) : (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={herd} dataKey="value" nameKey="name" innerRadius={42} outerRadius={70} paddingAngle={2}>
                      {herd.map((h) => <Cell key={h.key} fill={STATUS_COLOURS[h.key]} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {herd.map((h) => (
                  <span key={h.key} className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-2 py-1 rounded-lg bg-slate-50 border border-slate-100">
                    <i className="w-2 h-2 rounded-full" style={{ background: STATUS_COLOURS[h.key] }} /> {h.name} {h.value}
                  </span>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <CardTitle icon={AlertTriangle}>{t.alertsTitle}</CardTitle>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500">{t.noAlerts}</p>
          ) : (
            <ul className="space-y-2">
              {alerts.slice(0, 8).map((a, i) => (
                <li key={i}>
                  <Link to={`/cattle/${a.cow.id}`} className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50">
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${a.level === 'critical' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                      {a.type === 'health' ? <HeartPulse className="w-4 h-4" /> : <Baby className="w-4 h-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-900 truncate">{a.cow.name} #{a.cow.tag_no}</span>
                      <span className="block text-xs text-slate-500">
                        {a.type === 'health' && a.title}
                        {a.type === 'pregnancy_check' && `${t.alertPregCheck} · ${a.days} ${t.daysAgo}`}
                        {a.type === 'calving_soon' && (a.days >= 0 ? `${t.alertCalving} · ${a.days} ${t.daysLeft}` : `${t.alertCalving} · ${-a.days} ${t.daysOverdue}`)}
                      </span>
                    </span>
                    <Badge tone={a.level === 'critical' ? 'red' : 'amber'}>{t['sev_' + a.level] || a.level}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <CardTitle icon={Wheat} right={<Link to="/feed" className="text-xs font-medium text-brand-700 inline-flex items-center gap-1">{t.feed} <ArrowRight className="w-3 h-3" /></Link>}>{t.feedStatus}</CardTitle>
          {d.feed.length === 0 ? (
            <p className="text-sm text-slate-500">{t.noFeed}</p>
          ) : (
            <ul className="space-y-2">
              {(feedRows.length ? feedRows : d.feed.map((f) => ({ ...f, left: null }))).slice(0, 6).map((f) => {
                const low = f.left !== null && f.left <= 7
                const out = Number(f.stock_qty) <= 0
                return (
                  <li key={f.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{f.name}</p>
                      <p className="text-xs text-slate-500">{fmtL(f.stock_qty)} {t['u_' + f.unit] || f.unit}</p>
                    </div>
                    <Badge tone={out ? 'red' : low ? 'amber' : 'green'}>
                      {out ? t.outOfStock : f.left === null ? t.noRecentUse : `${f.left} ${t.daysLeft}`}
                    </Badge>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
