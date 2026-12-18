import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase, toEmail, cleanUsername } from './supabase'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [me, setMe] = useState(null)
  const [meLoaded, setMeLoaded] = useState(false)
  const [signingUp, setSigningUp] = useState(false)

  const loadMe = useCallback(async (uid) => {
    const { data } = await supabase
      .from('members')
      .select('user_id, farm_id, username, full_name, role, farms(name)')
      .eq('user_id', uid)
      .maybeSingle()
    setMe(data ? { ...data, farmName: data.farms?.name || '' } : null)
    setMeLoaded(true)
  }, [])

  // Session only. Never call Supabase inside this callback (it can deadlock).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const uid = session?.user?.id
  useEffect(() => {
    if (!sessionReady || signingUp) return
    if (!uid) {
      setMe(null)
      setMeLoaded(false)
      return
    }
    setMeLoaded(false)
    loadMe(uid)
  }, [uid, sessionReady, signingUp, loadMe])

  const signIn = async (username, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: toEmail(username), password })
    if (error) throw error
  }

  const signUpOwner = async ({ username, fullName, farmName, phone, password }) => {
    setSigningUp(true)
    try {
      const { data, error } = await supabase.auth.signUp({ email: toEmail(username), password })
      if (error) throw error
      if (!data.session) throw new Error('CONFIRM_EMAIL')
      const { error: rpcError } = await supabase.rpc('create_farm', {
        p_farm_name: farmName,
        p_phone: phone,
        p_username: cleanUsername(username),
        p_full_name: fullName,
      })
      if (rpcError) {
        await supabase.auth.signOut()
        throw rpcError
      }
      await loadMe(data.user.id)
    } finally {
      setSigningUp(false)
    }
  }

  const signOut = () => supabase.auth.signOut()

  const value = {
    session,
    me,
    isOwner: me?.role === 'owner',
    isBuyer: me?.role === 'buyer',
    isWorker: me?.role === 'worker',
    role: me?.role || null,
    signingUp,
    ready: sessionReady && (!session || meLoaded || signingUp),
    signIn,
    signUpOwner,
    signOut,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
