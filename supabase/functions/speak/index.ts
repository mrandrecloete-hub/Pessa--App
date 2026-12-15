// Blaze's voice (ElevenLabs). Deploy into the shop's OWN Supabase project with:  supabase functions deploy speak --no-verify-jwt
// Secrets (supabase secrets set ...):
//   PESA_AI_KEY          the same phrase you already use for the assistant function (Pesa sends it as x-pesa-key)
//   ELEVENLABS_API_KEY   your ElevenLabs API key (server only, never put it in the app)
//   ELEVENLABS_VOICE_ID  the voice id copied from ElevenLabs, My Voices, the three dots, Copy voice ID
//   KOKORO_URL           (free option) the public address of Kokoro running on your own PC, for example https://your-pc.tailnet.ts.net. When set, Kokoro is used and the ELEVENLABS secrets are not needed.
//   KOKORO_VOICE         optional, default am_michael (a male voice)
//   ELEVENLABS_MODEL     optional, default eleven_flash_v2_5 (fast and cheapest)
//   SPEAK_HOURLY_LIMIT / SPEAK_DAILY_CHARS   optional caps, default 120 requests an hour and 20000 characters a day, so credits cannot run away
// Details: docs/provisioning/VOICE.md
// @ts-nocheck
import { handleSpeak } from '../_shared/speakhandler.mjs';

const CORS = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'content-type, x-pesa-key, authorization, apikey', 'access-control-allow-methods':'POST, OPTIONS' };
const hits = [], usage = { day:'', chars:0 };
const env = (k, d = '') => Deno.env.get(k) || d;
Deno.serve(async (request) => {
  if(request.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  let body = {}; if(request.method === 'POST'){ try{ body = await request.json(); }catch(e){ body = {}; } }
  const headers = {}; request.headers.forEach((v, k) => { headers[k] = v; });
  let out;
  try{
    out = await handleSpeak({ method:request.method, headers, body }, { key:env('PESA_AI_KEY'), apiKey:env('ELEVENLABS_API_KEY'), voiceId:env('ELEVENLABS_VOICE_ID'), model:env('ELEVENLABS_MODEL'), kokoroUrl:env('KOKORO_URL'), kokoroVoice:env('KOKORO_VOICE'), hourlyLimit:+env('SPEAK_HOURLY_LIMIT', '120'), dailyChars:+env('SPEAK_DAILY_CHARS', '20000'), fetch:(u, o) => fetch(u, o), now:() => Date.now(), hits, usage });
  }catch(e){ out = { status:500, body:{ error:'server_error' } }; console.error('speak error', e && e.name); }   // never log the text
  if(out.audio) return new Response(out.audio, { status:200, headers:Object.assign({ 'content-type':'audio/mpeg', 'cache-control':'no-store' }, CORS) });
  return new Response(JSON.stringify(out.body), { status:out.status, headers:Object.assign({ 'content-type':'application/json' }, CORS) });
});
