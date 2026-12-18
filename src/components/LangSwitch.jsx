import { useLang } from '../lib/i18n'

export default function LangSwitch({ compact = false }) {
  const { lang, setLang } = useLang()
  const base = 'px-3 py-1.5 text-xs font-semibold transition-colors'
  const on = 'bg-brand-600 text-white'
  const off = 'bg-white text-slate-600 hover:bg-slate-50'
  return (
    <div className="inline-flex rounded-xl overflow-hidden border border-slate-300" role="group" aria-label="Language">
      <button type="button" onClick={() => setLang('en')} className={`${base} ${lang === 'en' ? on : off}`} aria-pressed={lang === 'en'}>
        {compact ? 'EN' : 'English'}
      </button>
      <button type="button" onClick={() => setLang('ta')} className={`${base} ${lang === 'ta' ? on : off}`} aria-pressed={lang === 'ta'}>
        தமிழ்
      </button>
    </div>
  )
}
