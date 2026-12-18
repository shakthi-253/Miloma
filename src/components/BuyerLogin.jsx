import { useCallback, useEffect, useState } from 'react'
import { supabase, tempClient, toEmail, cleanUsername, validUsername } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'

// Owner creates, resets and removes the login that lets a buyer see their own milk account.
export default function BuyerLogin({ buyer }) {
  const { me } = useAuth()
  const { t } = useLang()
  const [member, setMember] = useState(undefined)
  const [f, setF] = useState({ username: '', password: '' })
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('members').select('user_id, username').eq('buyer_id', buyer.id).maybeSingle()
    setMember(data || null)
  }, [buyer.id])
  useEffect(() => {
    load()
  }, [load])

  const create = async (e) => {
    e.preventDefault()
    setErr('')
    if (!validUsername(f.username)) return setErr(t.badUsername)
    if (f.password.length < 6) return setErr(t.pwShort)
    setBusy(true)
    try {
      const { data, error } = await tempClient().auth.signUp({ email: toEmail(f.username), password: f.password })
      if (error) throw error
      if (!data.user) throw new Error(t.usernameTaken)
      const { error: e2 } = await supabase.from('members').insert({
        user_id: data.user.id, farm_id: me.farm_id, username: cleanUsername(f.username), full_name: buyer.name, role: 'buyer', buyer_id: buyer.id,
      })
      if (e2) throw e2
      setF({ username: '', password: '' })
      load()
    } catch (ex) {
      const m = String(ex.message || '')
      setErr(/already|duplicate/i.test(m) ? t.usernameTaken : m)
    }
    setBusy(false)
  }

  const reset = async () => {
    setErr('')
    setOk('')
    if (pw.length < 6) return setErr(t.pwShort)
    setBusy(true)
    const { error } = await supabase.rpc('reset_member_password', { target: member.user_id, new_password: pw })
    setBusy(false)
    if (error) return setErr(error.message)
    setPw('')
    setOk(t.saved)
  }

  const remove = async () => {
    if (!window.confirm(t.confirmRemoveLogin)) return
    setErr('')
    const { error } = await supabase.rpc('remove_member', { target: member.user_id })
    if (error) return setErr(error.message)
    load()
  }

  if (member === undefined) return null
  return (
    <section className="buyer-login">
      <h3>{t.buyerLogin}</h3>
      {member ? (
        <>
          <div className="card flat"><small>{t.username}</small><b>@{member.username}</b></div>
          <label htmlFor="bnp">{t.newPassword}</label>
          <div className="inline-form">
            <input id="bnp" type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button className="btn primary small" disabled={busy} onClick={reset}>{t.resetPw}</button>
          </div>
          {ok && <div className="msg ok small">{ok}</div>}
          <button className="btn ghost block" onClick={remove}>{t.removeLogin}</button>
        </>
      ) : (
        <form onSubmit={create} noValidate>
          <p className="muted">{t.buyerLoginNote}</p>
          <label htmlFor="bu">{t.username}</label>
          <input id="bu" autoCapitalize="none" autoCorrect="off" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} />
          <label htmlFor="bp">{t.password}</label>
          <input id="bp" type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <button className="btn primary block" disabled={busy}>{busy ? t.wait : t.createBuyerLogin}</button>
        </form>
      )}
      {err && <div className="msg err small" role="alert">{err}</div>}
    </section>
  )
}
