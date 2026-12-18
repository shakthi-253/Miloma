// Supabase Edge Function: Farm Assistant.
// Needs the secret ANTHROPIC_API_KEY (supabase secrets set ANTHROPIC_API_KEY=...). The key never reaches the browser.
// Deploy:  supabase functions deploy farm-assistant
// Only signed-in owners and workers may call it (buyers are refused).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const SYSTEM = `You are the Miloma Farm Assistant for small dairy farmers in India.
Give short, practical, safe answers about cattle and buffalo health, feeding, breeding, milk hygiene and government schemes.
Rules: you are not a veterinarian. For serious or sudden signs (high fever, cannot stand, bloat, bleeding, abortion, difficult calving, suspected FMD, HS, BQ, LSD or anthrax) tell the farmer to call a veterinarian immediately.
Never give medicine doses. Say that scheme rules change and should be confirmed with the local animal husbandry office.
Answer in the language the farmer wrote in (English or Tamil). Keep answers under 200 words, with plain steps.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const auth = req.headers.get('Authorization') ?? ''
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: auth } },
    })
    const { data: u } = await supabase.auth.getUser()
    if (!u.user) return json({ error: 'not signed in' }, 401)
    const { data: member } = await supabase.from('members').select('role').eq('user_id', u.user.id).maybeSingle()
    if (!member || member.role === 'buyer') return json({ error: 'not allowed' }, 403)

    const { question } = await req.json()
    if (typeof question !== 'string' || !question.trim() || question.length > 1000) return json({ error: 'bad question' }, 400)

    const key = Deno.env.get('ANTHROPIC_API_KEY')
    if (!key) return json({ error: 'assistant not configured' }, 503)

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: Deno.env.get('ASSISTANT_MODEL') ?? 'claude-sonnet-5-5',
        max_tokens: 600,
        system: SYSTEM,
        messages: [{ role: 'user', content: question.trim() }],
      }),
    })
    if (!r.ok) return json({ error: 'assistant unavailable' }, 502)
    const data = await r.json()
    const answer = (data.content ?? []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n')
    return json({ answer })
  } catch {
    return json({ error: 'failed' }, 500)
  }
})
