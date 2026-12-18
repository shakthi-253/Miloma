import { useState } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { validUsername } from '../lib/supabase'
import Logo from '../components/Logo'
import LangSwitch from '../components/LangSwitch'
import { Field, inputCls, ErrorBox } from '../components/ui'

export default function AuthPage() {
  const { signIn, signUpOwner, signingUp } = useAuth()
  const { t } = useLang()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ fullName: '', farmName: '', username: '', phone: '', password: '', password2: '' })
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const explain = (e) => {
    const m = String(e?.message || '')
    if (m === 'CONFIRM_EMAIL') return t.confirmEmailOff
    if (/invalid login/i.test(m)) return t.badLogin
    if (/already registered|already been registered|duplicate key|members_username/i.test(m)) return t.usernameTaken
    if (/failed to fetch|network/i.test(m)) return t.network
    return m || t.network
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!validUsername(f.username)) return setErr(t.badUsername)
    if (!f.password) return setErr(t.needFields)
    if (mode === 'signup') {
      if (!f.fullName.trim() || !f.farmName.trim() || f.phone.replace(/\D/g, '').length < 10) return setErr(t.needFields)
      if (f.password.length < 6) return setErr(t.pwShort)
      if (f.password !== f.password2) return setErr(t.pwMismatch)
    }
    setBusy(true)
    try {
      if (mode === 'login') await signIn(f.username, f.password)
      else await signUpOwner({ ...f })
    } catch (ex) {
      setErr(explain(ex))
    } finally {
      setBusy(false)
    }
  }
  const loading = busy || signingUp
  const signup = mode === 'signup'

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      <div className="relative bg-gradient-to-br from-brand-700 via-brand-600 to-violet-600 text-white p-8 lg:p-14 flex flex-col justify-between">
        <div className="flex justify-end lg:justify-start"><LangSwitch /></div>
        <div className="py-10 lg:py-0">
          <Logo size={72} text={false} />
          <h1 className="font-display font-extrabold text-5xl mt-4">Miloma</h1>
          <p className="mt-2 text-brand-100 text-lg max-w-md">{t.tagline}</p>
        </div>
        <p className="hidden lg:block text-sm text-brand-100/80">{t.authFoot}</p>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12">
        <form onSubmit={submit} noValidate className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900 font-display">{signup ? t.signup : t.login}</h2>

          {signup && (
            <>
              <Field label={t.yourName} htmlFor="fullName"><input id="fullName" className={inputCls} autoComplete="name" value={f.fullName} onChange={set('fullName')} /></Field>
              <Field label={t.farmName} htmlFor="farmName"><input id="farmName" className={inputCls} value={f.farmName} onChange={set('farmName')} /></Field>
            </>
          )}
          <Field label={t.username} htmlFor="username" hint={signup ? t.usernameHint : undefined}>
            <input id="username" className={inputCls} autoCapitalize="none" autoCorrect="off" autoComplete="username" value={f.username} onChange={set('username')} />
          </Field>
          {signup && (
            <Field label={t.phone} htmlFor="phone"><input id="phone" className={inputCls} inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
          )}
          <Field label={t.password} htmlFor="password">
            <div className="relative">
              <input id="password" className={inputCls + ' pr-11'} type={show ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
              <button type="button" onClick={() => setShow(!show)} aria-label={t.showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700">
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </Field>
          {signup && (
            <Field label={t.retype} htmlFor="password2">
              <input id="password2" className={inputCls} type={show ? 'text' : 'password'} autoComplete="new-password" value={f.password2} onChange={set('password2')} />
            </Field>
          )}

          <ErrorBox>{err}</ErrorBox>
          <button disabled={loading} className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-60">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? t.wait : signup ? t.signup : t.login}
          </button>
          <button type="button" onClick={() => { setErr(''); setMode(signup ? 'login' : 'signup') }}
            className="w-full text-sm font-medium text-brand-700 hover:underline">
            {signup ? t.haveAccount : t.newHere}
          </button>
          {!signup && <p className="text-xs text-slate-400 text-center">{t.loginRolesNote}</p>}
        </form>
      </div>
    </div>
  )
}
