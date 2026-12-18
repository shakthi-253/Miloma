import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { STATUSES, healthTone, statusTone } from '../lib/cattle'
import { PageHeader, Card, Btn, Badge, inputCls, Spinner, ErrorBox, Empty, Modal } from '../components/ui'
import CowAvatar from '../components/CowAvatar'
import CowForm from '../components/CowForm'

export default function CattlePage() {
  const { t } = useLang()
  const nav = useNavigate()
  const [cows, setCows] = useState(null)
  const [failed, setFailed] = useState(false)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [adding, setAdding] = useState(false)

  const load = async () => {
    const { data, error } = await supabase
      .from('cows')
      .select('id, tag_no, name, breed, status, health_status, gender, weight_kg, photo_url')
      .order('tag_no')
    if (error) return setFailed(true)
    setCows(data || [])
  }
  useEffect(() => { load() }, [])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (cows || []).filter((c) =>
      (!status || c.status === status) &&
      (!s || [c.tag_no, c.name, c.breed].some((x) => (x || '').toLowerCase().includes(s))))
  }, [cows, q, status])

  if (failed) return <ErrorBox>{t.loadFailed}</ErrorBox>
  if (!cows) return <Spinner />

  return (
    <div className="space-y-6">
      <PageHeader title={t.cows} subtitle={t.cattleSub} actions={<Btn icon={Plus} onClick={() => setAdding(true)}>{t.addCow}</Btn>} />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchCattle} aria-label={t.searchCattle} className={inputCls + ' pl-10'} />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t.status} className={inputCls + ' sm:w-48'}>
          <option value="">{t.allStatuses}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t['st_' + s]}</option>)}
        </select>
      </div>

      {shown.length === 0 ? (
        <Card><Empty>{cows.length === 0 ? t.noCows : t.noMatch}</Empty></Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map((c) => (
            <Link key={c.id} to={`/cattle/${c.id}`} className="block">
              <Card className="p-4 hover:border-brand-300 hover:shadow-sm transition">
                <div className="flex items-center gap-3">
                  <CowAvatar cow={c} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                    <p className="text-xs text-slate-500 truncate">#{c.tag_no}{c.breed ? ` · ${c.breed}` : ''}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <Badge tone={statusTone[c.status]}>{t['st_' + c.status]}</Badge>
                  <Badge tone={healthTone[c.health_status]}>{t['hs_' + c.health_status]}</Badge>
                  {c.weight_kg != null && <Badge>{c.weight_kg} kg</Badge>}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {adding && (
        <Modal title={t.addCow} onClose={() => setAdding(false)} wide>
          <CowForm cow={null} onCancel={() => setAdding(false)} onDone={(id) => { setAdding(false); nav(`/cattle/${id}`) }} />
        </Modal>
      )}
    </div>
  )
}
