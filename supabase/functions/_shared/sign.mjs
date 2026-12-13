/* Creating and checking Pesa licence keys. Works in Deno (Supabase) and Node, using WebCrypto.
   A key is  PESA1.<payload>.<signature>  where the payload is JSON { v, ref, plan, exp, iat, shop }.
   It is the same format tools/issuer.html makes and the app checks. */
/** Prices and names per app (N$). One signing key serves both apps. */
export const PLANS_BY_APP = {
  pesa:      { pro:{ m:299, y:2990, name:'Pesa Pro' }, business:{ m:699, y:6990, name:'Pesa Business' } },
  royalstay: { lite:{ m:700, y:7000, name:'RoyalStay Lite' }, starter:{ m:1500, y:15000, name:'RoyalStay Starter' }, standard:{ m:2500, y:25000, name:'RoyalStay Standard' }, premium:{ m:3500, y:35000, name:'RoyalStay Premium' } },
};
export const PLANS = Object.assign({}, PLANS_BY_APP.pesa, PLANS_BY_APP.royalstay);
/** Which app a plan belongs to, or '' when it belongs to none. */
export function appForPlan(plan){ for(const app of Object.keys(PLANS_BY_APP)) if(PLANS_BY_APP[app][plan]) return app; return ''; }
export const REF_RE = /^PESA-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function b64u(u8){ let s = ''; for(let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function unb64u(s){ s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while(s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
const pad = n => (n < 10 ? '0' + n : '' + n);
export const iso = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
export function addMonths(d, n){ const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = r.getUTCDate(); r.setUTCMonth(r.getUTCMonth() + n); if(r.getUTCDate() < day) r.setUTCDate(0); return r; }

/** When a new licence ends: from today, or from the current end date when renewing early. Dates are Namibia local days (UTC+2). */
export function computeExp(nowMs, months, currentExp){
  const local = new Date(nowMs + 2 * 3600 * 1000);
  let base = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  if(currentExp && /^\d{4}-\d{2}-\d{2}$/.test(currentExp)){ const c = new Date(currentExp + 'T00:00:00Z'); if(c > base) base = c; }
  return { from: iso(new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()))), exp: iso(addMonths(base, months)) };
}
export function priceFor(plan, period){ const p = PLANS[plan]; if(!p) return 0; return period === 'yearly' ? p.y : p.m; }

export async function signLicence(privJwk, payload){
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const k = await crypto.subtle.importKey('jwk', privJwk, { name:'ECDSA', namedCurve:'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name:'ECDSA', hash:'SHA-256' }, k, data);
  return 'PESA1.' + b64u(data) + '.' + b64u(new Uint8Array(sig));
}
export async function verifyLicence(pubJwk, key){
  const parts = String(key || '').replace(/\s+/g, '').split('.');
  if(parts.length !== 3 || parts[0] !== 'PESA1') return null;
  try{
    const data = unb64u(parts[1]), sig = unb64u(parts[2]);
    const k = await crypto.subtle.importKey('jwk', pubJwk, { name:'ECDSA', namedCurve:'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name:'ECDSA', hash:'SHA-256' }, k, sig, data);
    return ok ? JSON.parse(new TextDecoder().decode(data)) : null;
  }catch(e){ return null; }
}


/* ---------- key pair: exactly what tools/issuer.html does (ECDSA P-256, JWK with kty, crv, x, y, d) ---------- */
export const cleanPub = j => ({ kty:j.kty, crv:j.crv, x:j.x, y:j.y });
export async function generateKeyPair(){
  const kp = await crypto.subtle.generateKey({ name:'ECDSA', namedCurve:'P-256' }, true, ['sign', 'verify']);
  const j = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const priv = { kty:j.kty, crv:j.crv, x:j.x, y:j.y, d:j.d };
  return { priv, pub:cleanPub(priv) };
}
/** SHA-256 of the public key written in one fixed way, as hex in groups of four, so you can compare it by eye. */
export async function fingerprint(pub){
  const p = cleanPub(pub), text = '{"crv":"' + p.crv + '","kty":"' + p.kty + '","x":"' + p.x + '","y":"' + p.y + '"}';
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(h).map(b => b.toString(16).padStart(2, '0')).join('').replace(/(.{4})(?=.)/g, '$1 ').toUpperCase();
}

/* ---------- encrypted backup of the private key: PBKDF2 (SHA-256) then AES-GCM. The passphrase is never stored. ---------- */
export const BACKUP_ITER = 600000;
async function backupKey(pass, salt, iter){
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name:'PBKDF2', hash:'SHA-256', salt, iterations:iter }, base, { name:'AES-GCM', length:256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptBackup(privJwk, pass, extra){
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, await backupKey(pass, salt, BACKUP_ITER), new TextEncoder().encode(JSON.stringify(privJwk)));
  return { format:'pesa-licence-key-backup', v:1, kdf:'PBKDF2-SHA256', iterations:BACKUP_ITER, cipher:'AES-256-GCM', salt:b64u(salt), iv:b64u(iv), data:b64u(new Uint8Array(ct)), made:(extra && extra.made) || '', fingerprint:(extra && extra.fingerprint) || '' };
}
export async function decryptBackup(file, pass){
  const key = await backupKey(pass, unb64u(file.salt), file.iterations || BACKUP_ITER);
  const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64u(file.iv) }, key, unb64u(file.data));
  return JSON.parse(new TextDecoder().decode(pt));
}
