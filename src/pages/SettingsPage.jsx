import { useEffect, useState } from 'react'
import { Languages, Building2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import LangSwitch from '../components/LangSwitch'
import { PageHeader, Card, CardTitle, Field, inputCls, Btn, ErrorBox } from '../components/ui'

export default function SettingsPage() {
  const { me } = useAuth()
  const { t } = useLang()
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.from('farms').select('id, name, phone').eq('id', me.farm_id).maybeSingle().then(({ data }) => setF(data || { id: me.farm_id, name: me.farmName, phone: '' }))
  }, [me.farm_id, me.farmName])

  const save = async (e) => {
    e.preventDefault()
    setMsg({ kind: '', text: '' })
    if (!f.name.trim() || f.name.length > 80 || (f.phone && f.phone.replace(/\D/g, '').length < 10)) return setMsg({ kind: 'err', text: t.needFields })
    setBusy(true)
    const { error } = await supabase.from('farms').update({ name: f.name.trim(), phone: f.phone?.trim() || null }).eq('id', f.id)
    setBusy(false)
    setMsg(error ? { kind: 'err', text: error.message } : { kind: 'ok', text: t.saved })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title={t.settings} />
      <Card className="p-6">
        <CardTitle icon={Languages}>{t.language}</CardTitle>
        <LangSwitch />
      </Card>
      <Card className="p-6">
        <CardTitle icon={Building2}>{t.farmDetails}</CardTitle>
        {!f ? null : (
          <form onSubmit={save} className="space-y-4" noValidate>
            <Field label={t.farmName} htmlFor="sf-n"><input id="sf-n" className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label={t.phone} htmlFor="sf-p"><input id="sf-p" inputMode="tel" className={inputCls} value={f.phone || ''} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            {msg.kind === 'err' && <ErrorBox>{msg.text}</ErrorBox>}
            {msg.kind === 'ok' && <p role="status" className="text-sm text-emerald-700">{msg.text}</p>}
            <Btn busy={busy}>{t.save}</Btn>
          </form>
        )}
      </Card>
      <p className="text-xs text-slate-400">{t.teamNote}</p>
    </div>
  )
}
