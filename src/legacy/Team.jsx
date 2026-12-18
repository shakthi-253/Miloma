import { useCallback, useEffect, useState } from 'react'
import { supabase, tempClient, toEmail, cleanUsername, validUsername } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import Icon from '../components/Icon'
import Sheet from '../components/Sheet'
import BackBar from '../components/BackBar'

export default function Team({ back }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [members, setMembers] = useState(null)
  const [adding, setAdding] = useState(false)
  const [resetFor, setResetFor] = useState(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('members').select('user_id, username, full_name, role').order('created_at')
    setMembers(data || [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const remove = async (m) => {
    if (!window.confirm(`${t.confirmRemove} (${m.full_name})`)) return
    setErr('')
    const { error } = await supabase.rpc('remove_member', { target: m.user_id })
    if (error) return setErr(error.message)
    load()
  }

  if (!members) return <div className="muted pad">{t.wait}</div>

  return (
    <div className="stack">
      <BackBar
        title={t.team}
        onBack={back}
        right={
          <button className="btn primary small" onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} /> {t.addWorker}
          </button>
        }
      />
      <p className="muted">{t.workerNote}</p>
      {err && <div className="msg err" role="alert">{err}</div>}

      <ul className="plain">
        {members.map((m) => (
          <li key={m.user_id} className="card member">
            <div className="member-who">
              <span className={'member-av ' + m.role}>{m.full_name.trim().charAt(0).toUpperCase()}</span>
              <div>
              <b>{m.full_name}</b> {m.user_id === me.user_id && <span className="muted">({t.you})</span>}
              <div className="muted">@{m.username}</div>
              </div>
            </div>
            <span className={'badge ' + (m.role === 'owner' ? 'milking' : 'dry')}>{t[m.role]}</span>
            {m.role !== 'owner' && (
              <div className="member-actions">
                <button className="btn ghost small" onClick={() => setResetFor(m)}>{t.resetPw}</button>
                <button className="btn danger small" onClick={() => remove(m)}>{t.remove}</button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {adding && (
        <Sheet title={t.addWorker} onClose={() => setAdding(false)}>
          <AddWorker
            onDone={() => {
              setAdding(false)
              load()
            }}
            onCancel={() => setAdding(false)}
          />
        </Sheet>
      )}
      {resetFor && (
        <Sheet title={`${t.resetPw}: ${resetFor.full_name}`} onClose={() => setResetFor(null)}>
          <ResetPw member={resetFor} onDone={() => setResetFor(null)} />
        </Sheet>
      )}
    </div>
  )
}

function AddWorker({ onDone, onCancel }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [f, setF] = useState({ fullName: '', username: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!f.fullName.trim()) return setErr(t.needFields)
    if (!validUsername(f.username)) return setErr(t.badUsername)
    if (f.password.length < 6) return setErr(t.pwShort)
    setBusy(true)
    try {
      const { data, error } = await tempClient().auth.signUp({ email: toEmail(f.username), password: f.password })
      if (error) throw error
      if (!data.user) throw new Error(t.usernameTaken)
      const { error: e2 } = await supabase.from('members').insert({
        user_id: data.user.id,
        farm_id: me.farm_id,
        username: cleanUsername(f.username),
        full_name: f.fullName.trim(),
        role: 'worker',
      })
      if (e2) throw e2
      onDone()
    } catch (ex) {
      const m = String(ex.message || '')
      setErr(/already|duplicate/i.test(m) ? t.usernameTaken : m)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="wn">{t.yourName}</label>
      <input id="wn" value={f.fullName} onChange={set('fullName')} />
      <label htmlFor="wu">{t.username}</label>
      <input id="wu" autoCapitalize="none" autoCorrect="off" value={f.username} onChange={set('username')} />
      <div className="hint">{t.usernameHint}</div>
      <label htmlFor="wp">{t.password}</label>
      <input id="wp" type="text" autoComplete="off" value={f.password} onChange={set('password')} />
      <div className="hint">{t.shareWithWorker}</div>
      {err && <div className="msg err" role="alert">{err}</div>}
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onCancel}>{t.cancel}</button>
        <button className="btn primary" disabled={busy}>{busy ? t.wait : t.save}</button>
      </div>
    </form>
  )
}

function ResetPw({ member, onDone }) {
  const { t } = useLang()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (pw.length < 6) return setErr(t.pwShort)
    setBusy(true)
    const { error } = await supabase.rpc('reset_member_password', { target: member.user_id, new_password: pw })
    setBusy(false)
    if (error) return setErr(error.message)
    window.alert(t.saved)
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="np">{t.newPassword}</label>
      <input id="np" type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} />
      {err && <div className="msg err" role="alert">{err}</div>}
      <button className="btn primary block" disabled={busy}>{busy ? t.wait : t.save}</button>
    </form>
  )
}
