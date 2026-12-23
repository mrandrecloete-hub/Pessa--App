// Phone alerts: the encryption is opened again the way a browser does it, the signature is checked, and only the shop can add phones or send. Run: node tests/push_t.mjs
import { encryptPush, vapidAuth, newVapid, sendPush, pushHostOk, b64u, unb64u } from '../supabase/functions/_shared/webpush.mjs';
import { handleShop } from '../supabase/functions/_shared/shophandler.mjs';
import { createHash, createECDH, createDecipheriv, hkdfSync, webcrypto } from 'node:crypto';
let bad = 0; const ok = (c, n) => { console.log((c ? '  ok   ' : '  FAIL ') + n); if(!c) bad++; };
const ec = createECDH('prime256v1'); ec.generateKeys(); const auth = Buffer.from(webcrypto.getRandomValues(new Uint8Array(16)));
const sub = { endpoint:'https://fcm.googleapis.com/fcm/send/abc', p256dh:b64u(ec.getPublicKey()), auth:b64u(auth) };
const open = b => { b = Buffer.from(b); const salt = b.subarray(0, 16), n = b[20], pub = b.subarray(21, 21 + n), ct = b.subarray(21 + n), sh = ec.computeSecret(pub);
  const ikm = Buffer.from(hkdfSync('sha256', sh, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ec.getPublicKey(), pub]), 32)), cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), iv = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const d = createDecipheriv('aes-128-gcm', cek, iv); d.setAuthTag(ct.subarray(-16)); const o = Buffer.concat([d.update(ct.subarray(0, -16)), d.final()]); return [o.subarray(0, -1).toString(), o[o.length - 1]]; };
const r = open(await encryptPush(sub, '{"title":"Hallo N$ 20"}')); ok(r[0] === '{"title":"Hallo N$ 20"}' && r[1] === 2, 'the phone can open the message');
const v = await newVapid(), a = await vapidAuth(sub.endpoint, v, Date.now(), 'https://x.example'), [h, c, s] = a.slice(8, a.indexOf(',')).split('.');
const key = await webcrypto.subtle.importKey('raw', unb64u(v.pub), { name:'ECDSA', namedCurve:'P-256' }, false, ['verify']);
ok(await webcrypto.subtle.verify({ name:'ECDSA', hash:'SHA-256' }, key, unb64u(s), Buffer.from(h + '.' + c)) && JSON.parse(Buffer.from(unb64u(c))).aud === 'https://fcm.googleapis.com', 'the signature is right and names the message service');
ok(pushHostOk('https://web.push.apple.com/x') && pushHostOk('https://db5p.notify.windows.com/w/?t=1') && !pushHostOk('https://evil.example/x') && !pushHostOk('http://fcm.googleapis.com/x') && !pushHostOk('https://fcm.googleapis.com.evil.com/x') && !pushHostOk('https://127.0.0.1/'), 'only real message services are called');
ok(await sendPush(sub, { title:'x' }, v, Date.now(), 'https://x.example', async () => ({ status:410 })) === 'gone' && await sendPush(sub, { title:'x' }, v, Date.now(), 'https://x.example', async () => ({ status:201 })) === 'ok', 'a phone that stopped listening is noticed');
const T1 = 'a'.repeat(40), sha256 = async t => createHash('sha256').update(t).digest('hex'), shops = { mama:{ slug:'mama', token_hash:await sha256(T1), published:true, payurl:'' } }, subs = [], sent = []; let n = 0;
const deps = { sha256, now:() => Date.now(), pushHostOk, pushKey:async () => v.pub, pushAllow:async () => ++n <= 3, push:async (sl, m, pick) => { const l = subs.filter(pick || (x => x.boss !== false)); sent.push(Object.assign({ who:l.map(x => x.who) }, m)); return l.length; },
  db:{ get:async s => shops[s] || null, pushList:async () => subs, pushPut:async x => { subs.push(x); }, pushDel:async (s, e) => { subs.splice(subs.findIndex(x => x.endpoint === e), 1); }, ordGet:async () => null, ordRecent:async () => 0, ordPut:async () => {} } };
const call = (act, body) => handleShop({ method:'POST', action:act, query:{}, headers:{}, body }, deps), S2 = { endpoint:sub.endpoint, keys:{ p256dh:sub.p256dh, auth:sub.auth } };
ok((await call('pushsub', { slug:'mama', token:'b'.repeat(40), sub:S2 })).status === 403 && (await call('pushsend', { slug:'mama', token:'b'.repeat(40), title:'x' })).status === 403, 'somebody else cannot add a phone or send');
ok((await call('pushsub', { slug:'mama', token:T1, sub:Object.assign({}, S2, { endpoint:'https://evil.example/' }) })).status === 400, 'a strange address is refused');
ok((await call('pushsub', { slug:'mama', token:T1, sub:S2 })).status === 200 && subs.length === 1, 'the shop adds its phone');
await call('order', { slug:'mama', ref:'PSABCDE', phone:'0811234567', name:'Anna Private', items:[{ i:'p', n:'Bread', q:2, p:10 }] });
ok(sent.length === 1 && /PSABCDE/.test(sent[0].title) && /20\.00/.test(sent[0].text) && !/Anna|0811|264/.test(JSON.stringify(sent)), 'a new order sends one alert without the customer’s name or number');
await call('pushsend', { slug:'mama', token:T1, title:'t' }); await call('pushsend', { slug:'mama', token:T1, title:'t' }); await call('pushsend', { slug:'mama', token:T1, title:'t' }); ok((await call('pushsend', { slug:'mama', token:T1, title:'t' })).status === 429, 'there is a limit on messages');
ok((await handleShop({ method:'POST', action:'order', query:{}, headers:{}, body:{ slug:'mama', ref:'PSABCDF', phone:'0811234567', name:'A', items:[{ n:'B', q:1, p:1 }] } }, Object.assign({}, deps, { push:async () => { throw new Error('down'); } }))).status === 200, 'an order still goes through when alerts are down');
{ const K = { p256dh:sub.p256dh, auth:sub.auth }, add = (who, boss) => call('pushsub', { slug:'mama', token:T1, sub:{ endpoint:'https://fcm.googleapis.com/fcm/send/' + who, keys:K }, who, boss }); subs.length = 0; n = -100;
  const a1 = await add('own', true); await add('sam', false); await add('ste', false); ok(a1.body.v === 2 && subs[1].who === 'sam' && subs[1].boss === false, 'a phone is linked to the person on it');
  sent.length = 0; await call('pushchat', { slug:'mama', token:T1, to:['sam'], from:'own', name:'Björn', text:'secret words' }); ok(sent[0].who.join() === 'sam' && /from Björn/.test(sent[0].title) && !/secret/.test(JSON.stringify(sent)), 'a private message only reaches that person, without its words');
  await call('pushchat', { slug:'mama', token:T1, to:['own', 'sam', 'ste'], from:'sam', name:'Sam', team:true }); ok(sent[1].who.join() === 'own,ste', 'a team message reaches everybody but the writer');
  await call('pushsend', { slug:'mama', token:T1, title:'Refund' }); await call('order', { slug:'mama', ref:'PSABCDG', phone:'0811234567', name:'A', items:[{ n:'B', q:1, p:1 }] }); ok(sent[2].who.join() === 'own' && sent[3].who.join() === 'own', 'refunds and orders never reach staff phones');
  ok((await call('pushchat', { slug:'mama', token:'b'.repeat(40), to:['sam'], from:'x', name:'X' })).status === 403, 'somebody else cannot send chat alerts'); }
console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
