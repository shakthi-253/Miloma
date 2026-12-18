import {
  LayoutDashboard, Beef, Droplets, BarChart3, HeartHandshake, Activity, Wheat, IndianRupee, PiggyBank,
  Salad, Stethoscope, Landmark, Bot, Users, Download, Settings,
} from 'lucide-react'

// One place that decides what each role sees. This only controls the menu and routes.
// The real protection is Row Level Security in the database (supabase/migrations).
const OW = ['owner']
const OW_WK = ['owner', 'worker']

export const NAV = [
  {
    label: 'navFarm',
    items: [
      { to: '/', key: 'home', icon: LayoutDashboard, roles: OW_WK, end: true },
      { to: '/cattle', key: 'cows', icon: Beef, roles: OW_WK },
    ],
  },
  {
    label: 'navProduction',
    items: [
      { to: '/milk', key: 'milkEntry', icon: Droplets, roles: OW_WK },
      { to: '/milk-analytics', key: 'milkAnalytics', icon: BarChart3, roles: OW_WK },
      { to: '/breeding', key: 'breeding', icon: HeartHandshake, roles: OW_WK },
      { to: '/health', key: 'healthEvents', icon: Activity, roles: OW_WK },
      { to: '/feed', key: 'feed', icon: Wheat, roles: OW_WK },
    ],
  },
  {
    label: 'navMoney',
    items: [
      { to: '/income', key: 'income', icon: IndianRupee, roles: OW },
      { to: '/investment', key: 'investment', icon: PiggyBank, roles: OW },
    ],
  },
  {
    label: 'navKnowledge',
    items: [
      { to: '/nutrition', key: 'nutritionGuide', icon: Salad, roles: OW_WK },
      { to: '/diseases', key: 'diseaseVet', icon: Stethoscope, roles: OW_WK },
      { to: '/schemes', key: 'schemes', icon: Landmark, roles: OW },
      { to: '/assistant', key: 'assistant', icon: Bot, roles: OW },
    ],
  },
  {
    label: 'navAdmin',
    items: [
      { to: '/team', key: 'team', icon: Users, roles: OW },
      { to: '/export', key: 'exportTitle', icon: Download, roles: OW },
      { to: '/settings', key: 'settings', icon: Settings, roles: OW },
    ],
  },
]

export const navFor = (role) =>
  NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter((g) => g.items.length)

export const canAccess = (role, path) => {
  const seg = path.split('/').filter(Boolean)[0]
  const clean = seg ? '/' + seg : '/'
  const all = NAV.flatMap((g) => g.items)
  const hit = all.find((i) => (i.to === '/' ? clean === '/' : i.to === clean))
  return hit ? hit.roles.includes(role) : false
}
