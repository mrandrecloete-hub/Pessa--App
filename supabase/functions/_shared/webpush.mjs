/* Web push with nothing but Web Crypto (RFC 8291 aes128gcm, RFC 8292 VAPID), so it runs in Supabase and can be tested in Node. */
const te = new TextEncoder(), S = () => globalThis.crypto.subtle;
export const b64u = b => { let s = ''; for(const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const unb64u = t => { const s = atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(s.length); for(let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const cat = (...l) => { const o = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let p = 0; for(const x of l){ o.set(x, p); p += x.length; } return o; };
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await S().deriveBits({ name:'HKDF', hash:'SHA-256', salt, info }, await S().importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
/* only the message services browsers really use, so the server can never be told to call another address */
export function pushHostOk(url){ try{ const u = new URL(url); return u.protocol === 'https:' && !u.port && !u.username && /^(fcm\.googleapis\.com|android\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9-]+\.push\.apple\.com)$/.test(u.hostname); }catch(e){ return false; } }
export async function newVapid(){ const k = await S().generateKey({ name:'ECDSA', namedCurve:'P-256' }, true, ['sign', 'verify']); return { pub:b64u(await S().exportKey('raw', k.publicKey)), jwk:await S().exportKey('jwk', k.privateKey) }; }
export async function vapidAuth(endpoint, v, nowMs, contact){
  const h = b64u(te.encode(JSON.stringify({ typ:'JWT', alg:'ES256' }))), c = b64u(te.encode(JSON.stringify({ aud:new URL(endpoint).origin, exp:Math.floor(nowMs / 1000) + 12 * 3600, sub:contact })));
  const key = await S().importKey('jwk', v.jwk, { name:'ECDSA', namedCurve:'P-256' }, false, ['sign']);
  return 'vapid t=' + h + '.' + c + '.' + b64u(await S().sign({ name:'ECDSA', hash:'SHA-256' }, key, te.encode(h + '.' + c))) + ', k=' + v.pub;
}
export async function encryptPush(sub, text){
  const ua = unb64u(sub.p256dh), auth = unb64u(sub.auth), salt = globalThis.crypto.getRandomValues(new Uint8Array(16)), me = await S().generateKey({ name:'ECDH', namedCurve:'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await S().exportKey('raw', me.publicKey));
  const shared = new Uint8Array(await S().deriveBits({ name:'ECDH', public:await S().importKey('raw', ua, { name:'ECDH', namedCurve:'P-256' }, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(te.encode('WebPush: info\0'), ua, pub), 32), cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await S().encrypt({ name:'AES-GCM', iv:nonce }, await S().importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}
/** Sends one message. Returns 'ok', 'gone' (that phone no longer listens) or 'fail'. */
export async function sendPush(sub, msg, v, nowMs, contact, fetcher){
  if(!pushHostOk(sub.endpoint)) return 'gone';
  const r = await (fetcher || fetch)(sub.endpoint, { method:'POST', redirect:'error', headers:{ Authorization:await vapidAuth(sub.endpoint, v, nowMs, contact), 'Content-Encoding':'aes128gcm', 'Content-Type':'application/octet-stream', TTL:'43200', Urgency:'high' }, body:await encryptPush(sub, JSON.stringify(msg)) });
  return r.status === 404 || r.status === 410 ? 'gone' : r.status >= 200 && r.status < 300 ? 'ok' : 'fail';
}
