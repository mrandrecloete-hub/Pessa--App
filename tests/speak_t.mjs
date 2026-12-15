// Node test of the ElevenLabs voice function logic. Run: node tests/speak_t.mjs
import { handleSpeak, cleanText } from '../supabase/functions/_shared/speakhandler.mjs';
let fails = 0; const ok = (c, m) => { if(!c){ fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
let calls = [], status = 200; const AUDIO = new Uint8Array([1, 2, 3]).buffer;
const fetchStub = async (u, o) => { calls.push({ u, o }); return { ok:status === 200, status, arrayBuffer: async () => AUDIO, json: async () => ({ detail:{ status:'paid_plan_required', message:'Free users cannot use library voices' } }) }; };
const deps = (x = {}) => ({ key:'k', apiKey:'EL-KEY', voiceId:'VOICE1', fetch:fetchStub, now:() => 86400000 * 5, hits:[], usage:{ day:'', chars:0 }, ...x });
const post = (body, key = 'k', d = deps()) => handleSpeak({ method:'POST', headers:{ 'x-pesa-key':key }, body }, d);
ok((await handleSpeak({ method:'GET', headers:{}, body:{} }, deps())).status === 405, 'only POST');
ok((await post({ text:'hi' }, 'k', deps({ apiKey:'' }))).status === 503, 'not configured is reported');
ok((await post({ text:'hi' }, 'bad')).status === 401, 'wrong key refused');
ok((await post({ action:'ping' })).status === 200, 'ping');
ok((await post({ text:'   ' })).status === 400, 'empty refused');
calls = []; let r = await post({ text:'Hello Founder https://x.com/a **bold**' });
ok(r.status === 200 && r.audio && calls.length === 1 && calls[0].u.startsWith('https://api.elevenlabs.io/v1/text-to-speech/VOICE1') && calls[0].o.headers['xi-api-key'] === 'EL-KEY', 'speech goes to ElevenLabs with the key only in the header');
const sent = JSON.parse(calls[0].o.body); ok(sent.text === 'Hello Founder bold' && sent.model_id === 'eleven_flash_v2_5', 'links and marks removed, default fast model');
ok(cleanText('a'.repeat(900)).length === 500, 'text is cut to 500 characters');
ok(!JSON.stringify(r).includes('EL-KEY'), 'the key is never in the answer');
const d = deps({ hourlyLimit:2 }); await post({ text:'a' }, 'k', d); await post({ text:'b' }, 'k', d); ok((await post({ text:'c' }, 'k', d)).status === 429, 'hourly cap');
const d2 = deps({ dailyChars:10 }); ok((await post({ text:'12345678901' }, 'k', d2)).status === 429, 'daily character cap');
status = 401; ok((await post({ text:'hi' })).body.error === 'voice_key_refused', 'a refused ElevenLabs key is reported without the key');
status = 402; { const x = await post({ text:'hi' }); ok(x.body.error === 'voice_plan_or_credits' && x.body.provider_status === 402 && x.body.detail === 'paid_plan_required', 'a plan or credit refusal is named'); }
status = 404; ok((await post({ text:'hi' })).body.error === 'voice_id_not_found', 'a wrong voice id is named');
status = 500; ok((await post({ text:'hi' })).status === 502, 'a provider failure becomes 502');
status = 200; calls = []; const dk = deps({ apiKey:'', voiceId:'', kokoroUrl:'https://pc.example.ts.net/', kokoroVoice:'' });
r = await post({ text:'Hello Founder' }, 'k', dk);
ok(r.status === 200 && r.audio && calls[0].u === 'https://pc.example.ts.net/v1/audio/speech' && JSON.parse(calls[0].o.body).voice === 'am_michael' && JSON.parse(calls[0].o.body).input === 'Hello Founder', 'Kokoro on the owner PC is used when KOKORO_URL is set, default male voice');
ok(!JSON.stringify(calls[0].o.headers).includes('xi-api-key'), 'no ElevenLabs key is sent to Kokoro');
status = 500; ok((await post({ text:'hi' }, 'k', dk)).body.error === 'kokoro_failed', 'a Kokoro failure is named');
console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0);
