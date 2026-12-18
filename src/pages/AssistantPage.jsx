import { useEffect, useRef, useState } from 'react'
import { Send, Bot, User } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useLang } from '../lib/i18n'
import { PageHeader, Card } from '../components/ui'

const TOPICS = ['topic1', 'topic2', 'topic3', 'topic4', 'topic5', 'topic6']

// Fallback when the AI function is not deployed: answer from the disease guide and schemes already in the database.
async function localAnswer(q, t) {
  const words = q.toLowerCase().split(/[^a-z0-9\u0b80-\u0bff]+/).filter((w) => w.length > 3)
  const [d, s] = await Promise.all([supabase.from('diseases').select('*'), supabase.from('govt_schemes').select('title, description, benefits')])
  const score = (txt) => words.filter((w) => txt.toLowerCase().includes(w)).length
  const dis = (d.data || []).map((x) => ({ x, s: score([x.name, x.name_ta, x.description, ...x.symptoms].join(' ')) })).sort((a, b) => b.s - a.s)[0]
  if (dis && dis.s > 0) {
    const x = dis.x
    return `${x.name}\n\n${x.description}\n\n${t.symptoms}: ${x.symptoms.join('; ')}.\n\n${t.prevention}: ${x.prevention.join('; ')}.\n\n${t.treatment}: ${x.treatment}\n\n${t.vetDisclaimer}`
  }
  const sch = (s.data || []).map((x) => ({ x, s: score([x.title, x.description, x.benefits].join(' ')) })).sort((a, b) => b.s - a.s)[0]
  if (sch && sch.s > 0) return `${sch.x.title}\n\n${sch.x.description}\n\n${sch.x.benefits}\n\n${t.schemesDisclaimer}`
  return t.assistantNoAnswer
}

export default function AssistantPage() {
  const { t, lang } = useLang()
  const [msgs, setMsgs] = useState([{ role: 'assistant', text: t.assistantHello }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])

  const ask = async (question) => {
    const q = question.trim()
    if (!q || busy) return
    setMsgs((m) => [...m, { role: 'user', text: q }])
    setInput('')
    setBusy(true)
    let text
    try {
      const { data, error } = await supabase.functions.invoke('farm-assistant', { body: { question: q, lang } })
      if (error || !data?.answer) throw error || new Error('empty')
      text = data.answer
    } catch {
      try { text = await localAnswer(q, t) } catch { text = t.assistantError }
    }
    setMsgs((m) => [...m, { role: 'assistant', text }])
    setBusy(false)
  }

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)] min-h-[420px] space-y-4">
      <PageHeader title={t.assistant} subtitle={t.assistantSub} />
      <div className="flex flex-wrap gap-2">
        {TOPICS.map((k) => (
          <button key={k} onClick={() => ask(t[k])} className="text-xs px-3 py-1.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 hover:bg-brand-100">{t[k]}</button>
        ))}
      </div>
      <Card className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${m.role === 'assistant' ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                {m.role === 'assistant' ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${m.role === 'assistant' ? 'bg-slate-100 text-slate-800' : 'bg-brand-600 text-white'}`}>{m.text}</div>
            </div>
          ))}
          {busy && <div className="text-xs text-slate-400 pl-11">{t.wait}</div>}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(input) }} className="border-t border-slate-200 p-4 flex gap-3">
          <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder={t.assistantPlaceholder} aria-label={t.assistantPlaceholder}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
          <button disabled={busy || !input.trim()} aria-label={t.send} className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-50"><Send className="w-4 h-4" /></button>
        </form>
      </Card>
    </div>
  )
}
