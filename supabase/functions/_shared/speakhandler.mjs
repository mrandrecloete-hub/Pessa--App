// Blaze's voice through ElevenLabs. Runs in the shop's OWN Supabase project; the ElevenLabs key never goes into the app.
// deps: { key, apiKey, voiceId, model, kokoroUrl, kokoroVoice, hourlyLimit, dailyChars, fetch, now, hits, usage }
// Two engines: Kokoro (free, runs on the owner's own PC, used when kokoroUrl is set) or ElevenLabs (paid credits).
const out = (status, body, audio) => ({ status, body, audio });
function same(a, b){ a = String(a || ''); b = String(b || ''); let d = a.length ^ b.length; for(let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
export function cleanText(t){ return String(t || '').replace(/https?:\/\/\S+/g, ' ').replace(/[*_#`<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500); }
export async function handleSpeak(req, deps){
  if(req.method !== 'POST') return out(405, { error:'post_only' });
  const kokoro = !!deps.kokoroUrl;
  if(!deps.key || (!kokoro && (!deps.apiKey || !deps.voiceId))) return out(503, { error:'not_configured' });
  if(!same((req.headers || {})['x-pesa-key'], deps.key)) return out(401, { error:'bad_key' });
  const body = req.body || {};
  if(body.action === 'ping') return out(200, { ok:true });
  const text = cleanText(body.text); if(text.length < 1) return out(400, { error:'empty' });
  const now = deps.now ? deps.now() : Date.now(), hits = deps.hits || (deps.hits = []), usage = deps.usage || (deps.usage = { day:'', chars:0 });
  while(hits.length && now - hits[0] > 3600000) hits.shift();
  if(hits.length >= (deps.hourlyLimit || 120)) return out(429, { error:'hourly_limit' });
  const day = new Date(now).toISOString().slice(0, 10); if(usage.day !== day){ usage.day = day; usage.chars = 0; }
  if(usage.chars + text.length > (deps.dailyChars || 20000)) return out(429, { error:'daily_limit' });
  let r;
  try{
    if(kokoro){
      const base = String(deps.kokoroUrl).replace(/\/+$/, '');
      r = await deps.fetch(base + '/v1/audio/speech', { method:'POST', headers:{ 'content-type':'application/json', accept:'audio/mpeg' },
        body:JSON.stringify({ model:'kokoro', input:text, voice:deps.kokoroVoice || 'am_michael', response_format:'mp3', speed:0.95 }) });
    }else{
      r = await deps.fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(deps.voiceId) + '?output_format=mp3_44100_64', { method:'POST', headers:{ 'xi-api-key':deps.apiKey, 'content-type':'application/json', accept:'audio/mpeg' },
        body:JSON.stringify({ text, model_id:deps.model || 'eleven_flash_v2_5', voice_settings:{ stability:0.55, similarity_boost:0.8 } }) });
    }
  }catch(e){ return out(502, { error:'voice_unreachable' }); }
  if(!r.ok){
    if(kokoro) return out(502, { error:'kokoro_failed', provider_status:r.status });
    let d = ''; try{ const j = await r.json(); d = String((j && j.detail && (j.detail.status || j.detail.message)) || (j && j.detail) || '').replace(/[^\w .:-]/g, '').slice(0, 60); }catch(e){}
    const code = r.status === 401 ? 'voice_key_refused' : r.status === 402 ? 'voice_plan_or_credits' : r.status === 404 ? 'voice_id_not_found' : r.status === 429 ? 'voice_busy' : r.status === 400 || r.status === 422 ? 'voice_bad_request' : 'voice_failed';
    return out(r.status === 429 ? 429 : 502, { error:code, provider_status:r.status, detail:d });
  }
  hits.push(now); usage.chars += text.length;
  return out(200, null, await r.arrayBuffer());
}
