import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { configured } from './lib/supabase'
import { LangProvider, useLang } from './lib/i18n'
import { AuthProvider, useAuth } from './lib/AuthContext'
import { canAccess } from './lib/roles'
import Logo from './components/Logo'
import Layout from './components/Layout'
import LangSwitch from './components/LangSwitch'
import { Spinner, Btn } from './components/ui'
import AuthPage from './pages/AuthPage'
import { LogOut } from 'lucide-react'
import {
  MilkEntryPage, FeedPage, BuyerPortalPage, IncomePage, TeamPage, ExportPage,
} from './pages/LegacyPages'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CattlePage = lazy(() => import('./pages/CattlePage'))
const CowProfilePage = lazy(() => import('./pages/CowProfilePage'))
const BreedingPage = lazy(() => import('./pages/BreedingPage'))
const HealthEventsPage = lazy(() => import('./pages/HealthEventsPage'))
const MilkAnalyticsPage = lazy(() => import('./pages/MilkAnalyticsPage'))
const InvestmentPage = lazy(() => import('./pages/InvestmentPage'))
const NutritionPage = lazy(() => import('./pages/NutritionPage'))
const DiseasePage = lazy(() => import('./pages/DiseasePage'))
const SchemesPage = lazy(() => import('./pages/SchemesPage'))
const AssistantPage = lazy(() => import('./pages/AssistantPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

export default function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </LangProvider>
  )
}

function Splash() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-brand-700 to-violet-600 text-white">
      <Logo size={96} text={false} />
      <span className="font-display font-extrabold text-4xl">Miloma</span>
    </div>
  )
}

function Notice({ text, action }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <Logo size={56} />
        <p className="text-sm text-slate-600">{text}</p>
        {action}
      </div>
    </div>
  )
}

function Root() {
  const { ready, session, me, signingUp, signOut, role } = useAuth()
  const { t } = useLang()
  const loc = useLocation()

  if (!configured) return <Notice text={t.notConfigured} />
  if (!ready) return <Splash />
  if (!session || signingUp) return <AuthPage />
  if (!me) {
    return <Notice text={t.incomplete} action={<Btn onClick={signOut} icon={LogOut}>{t.logout}</Btn>} />
  }

  // Buyers only ever see their own milk portal.
  if (role === 'buyer') return <BuyerShell />

  // Owners and workers: block routes the role may not open (the database enforces this too).
  if (!canAccess(role, loc.pathname) && !loc.pathname.startsWith('/cattle/')) return <Navigate to="/" replace />
  if (loc.pathname.startsWith('/cattle/') && !canAccess(role, '/cattle')) return <Navigate to="/" replace />

  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="cattle" element={<CattlePage />} />
          <Route path="cattle/:id" element={<CowProfilePage />} />
          <Route path="milk" element={<MilkEntryPage />} />
          <Route path="milk-analytics" element={<MilkAnalyticsPage />} />
          <Route path="breeding" element={<BreedingPage />} />
          <Route path="health" element={<HealthEventsPage />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="income" element={<IncomePage />} />
          <Route path="investment" element={<InvestmentPage />} />
          <Route path="nutrition" element={<NutritionPage />} />
          <Route path="diseases" element={<DiseasePage />} />
          <Route path="schemes" element={<SchemesPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="export" element={<ExportPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

function BuyerShell() {
  const { me, signOut } = useAuth()
  const { t } = useLang()
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <Logo size={32} />
          <div className="hidden sm:block min-w-0 border-l border-slate-200 pl-3">
            <p className="text-sm font-medium text-slate-900 truncate">{me.full_name}</p>
            <p className="text-xs text-slate-500 truncate">{me.farmName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LangSwitch compact />
          <button onClick={signOut} aria-label={t.logout} title={t.logout} className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>
      <main className="p-4 sm:p-6 pb-16">
        <Routes>
          <Route path="*" element={<BuyerPortalPage />} />
        </Routes>
      </main>
    </div>
  )
}
