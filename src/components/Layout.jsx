import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { useLang } from '../lib/i18n'
import { navFor } from '../lib/roles'
import Logo from './Logo'
import LangSwitch from './LangSwitch'
import { IconBtn } from './ui'

const linkCls = ({ isActive }) =>
  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

function NavList({ groups, onNavigate }) {
  const { t } = useLang()
  return (
    <nav className="p-4 space-y-5" aria-label="Main">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">{t[g.label]}</p>
          <div className="space-y-0.5">
            {g.items.map(({ to, key, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkCls} onClick={onNavigate}>
                <Icon className="w-4 h-4 shrink-0" />
                {t[key]}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

export default function Layout() {
  const { me, role, signOut } = useAuth()
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const groups = navFor(role)
  const flat = groups.flatMap((g) => g.items)
  // bottom bar on phones: the first four destinations plus a Menu button for the rest
  const quick = flat.slice(0, 4)
  const closeDrawer = () => setOpen(false)

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="w-64 bg-white border-r border-slate-200 hidden lg:flex flex-col justify-between shrink-0 h-screen sticky top-0">
        <div className="overflow-y-auto">
          <div className="h-16 px-5 flex items-center border-b border-slate-100 sticky top-0 bg-white z-10">
            <Logo size={34} />
          </div>
          <NavList groups={groups} />
        </div>
        <div className="p-4 border-t border-slate-100 shrink-0">
          <div className="flex items-center justify-between gap-2 px-2 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{me.full_name}</p>
              <p className="text-xs text-slate-500 truncate">{t[role]} · {me.farmName}</p>
            </div>
            <IconBtn label={t.logout} onClick={signOut} className="hover:text-red-600 hover:bg-red-50"><LogOut className="w-4 h-4" /></IconBtn>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 lg:hidden">
            <IconBtn label="Menu" onClick={() => setOpen(true)}><Menu className="w-5 h-5" /></IconBtn>
            <Logo size={30} />
          </div>
          <div className="hidden lg:block text-sm text-slate-500">
            {t.hello}, <span className="font-semibold text-slate-800">{me.full_name}</span>
          </div>
          <div className="flex items-center gap-2">
            <LangSwitch compact />
            <IconBtn label={t.logout} onClick={signOut} className="lg:hidden hover:text-red-600"><LogOut className="w-4 h-4" /></IconBtn>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 lg:pb-8">
          <div className="max-w-7xl mx-auto" key={loc.pathname}>
            <Outlet />
          </div>
        </main>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 pb-[env(safe-area-inset-bottom)]" aria-label="Quick">
          {quick.map(({ to, key, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-brand-700' : 'text-slate-500'}`}>
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{t[key]}</span>
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500">
            <Menu className="w-5 h-5" /><span>{t.menu}</span>
          </button>
        </nav>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={closeDrawer} />
          <div className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white shadow-xl overflow-y-auto">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 sticky top-0 bg-white">
              <Logo size={30} />
              <IconBtn label="Close" onClick={closeDrawer}><X className="w-4 h-4" /></IconBtn>
            </div>
            <NavList groups={groups} onNavigate={closeDrawer} />
            <div className="p-4 border-t border-slate-100">
              <p className="text-sm font-medium truncate">{me.full_name}</p>
              <p className="text-xs text-slate-500 mb-3">{t[role]} · {me.farmName}</p>
              <button onClick={signOut} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-300 text-slate-700">
                <LogOut className="w-4 h-4" /> {t.logout}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
