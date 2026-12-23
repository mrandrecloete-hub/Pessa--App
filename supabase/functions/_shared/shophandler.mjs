/* The Pesa Shop host, as one plain function so it can be tested without a server.
   handleShop(req, deps) -> { status, body, headers? }
   req  = { method, action, query, headers, body }
   deps = { db, now(), sha256(text) -> hex, ipHash, adminToken, requireLicence, verifyLicence(key) -> payload | null }
   db   = { get(slug), put(row), remove(slug), list(), newFromIpSince(ipHash, isoTime) }   (all async)

   Public actions  get        (anyone reads a shop page's data)
                   publish    (a shop publishes or updates its page, with the private token it keeps)
                   unpublish  (hide the page)   remove (delete it)
   Admin actions   list, disable, enable   (x-admin-token, to take down a page)
   What is stored is plain data only (names, prices, a phone number, two short lines), never web page code: the page is drawn by Pesa's own viewer. */

const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const res = (status, body, headers) => ({ status, body, headers: headers || {} });
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9]|-(?!-)){1,38}[a-z0-9]$/;
export const RESERVED = ['admin', 'api', 'app', 'www', 'pesa', 'shop', 'shops', 'support', 'help', 'login', 'test', 'demo', 'null', 'undefined', 'static', 'assets', 'site', 'terms', 'privacy', 'refunds', 'namra', 'bank', 'payment', 'payments'];
export const LIMITS = { rows: 3000, bytes: 700000, newShopsPerIpPerDay: 3, minSecondsBetweenPublishes: 10 };
function sameText(a, b){ if(!a || !b || a.length !== b.length) return false; let d = 0; for(let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
export function normPhone(raw){
  let s = String(raw || '').trim().replace(/[\s\-().\/]/g, '');
  if(s.charAt(0) === '+') s = s.slice(1); else if(s.indexOf('00') === 0) s = s.slice(2); else if(s.charAt(0) === '0') s = '264' + s.slice(1); else if(/^[68]\d{8}$/.test(s)) s = '264' + s;
  return s.replace(/\D/g, '');
}
export function cleanRows(list){
  const out = []; let dropped = 0; const seen = new Set();
  for(const r of (Array.isArray(list) ? list : [])){
    const id = String((r && r.id) == null ? '' : r.id).trim(), n = clip(r && r.n, 120), p = Math.round(Number(r && r.p) * 100) / 100;
    if(!/^[A-Za-z0-9_-]{1,60}$/.test(id) || !n || !(p > 0) || !(p < 10000000) || seen.has(id)){ dropped++; continue; }
    seen.add(id);
    const s = Number(r.s), m = r.m == null ? null : Number(r.m);
    const row = { id, n, c: clip(r.c, 60), p, u: clip(r.u, 20), s: s === 0 || s === 1 ? s : 2, m: m != null && isFinite(m) && m >= 0 && m < 10000000 ? Math.round(m * 1000) / 1000 : null };
    if(typeof r.i === 'string' && r.i.length < 7000 && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(r.i)) row.i = r.i;   // an optional small picture, as data only
    out.push(row);
  }
  return { rows: out, dropped };
}

export async function handleShop(req, deps){
  const a = req.action || '', q = req.query || {}, b = req.body || {};
  const slugOf = v => String(v || '').trim().toLowerCase();
  const admin = () => sameText(String((req.headers && (req.headers['x-admin-token'] || req.headers['X-Admin-Token'])) || ''), String(deps.adminToken || ''));

  if(a === 'get'){
    if(req.method !== 'GET') return res(405, { error: 'get_only' });
    const slug = slugOf(q.s), row = SLUG_RE.test(slug) ? await deps.db.get(slug) : null;
    if(!row || !row.published || row.disabled) return res(404, { error: 'not_found' });
    return res(200, { shop: row.shop, phone: row.phone, intro: row.intro, how: row.how, pay: row.payurl || '', rows: row.rows, updated: row.updated_at }, { 'cache-control': 'public, max-age=30' });
  }

  if(a === 'list' || a === 'disable' || a === 'enable'){
    if(!admin()) return res(401, { error: 'admin_only' });
    if(a === 'list') return res(200, { shops: (await deps.db.list()).map(r => ({ slug: r.slug, shop: r.shop, phone: r.phone, rows: (r.rows || []).length, published: r.published, disabled: r.disabled, ref: r.ref, updated_at: r.updated_at })) });
    const row = await deps.db.get(slugOf(b.slug)); if(!row) return res(404, { error: 'not_found' });
    row.disabled = a === 'disable'; await deps.db.put(row); return res(200, { ok: true, slug: row.slug, disabled: row.disabled });
  }

  if(a === 'publish' || a === 'unpublish' || a === 'remove'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const slug = slugOf(b.slug), token = String(b.token || '');
    if(!SLUG_RE.test(slug) || RESERVED.indexOf(slug) > -1) return res(400, { error: 'bad_name' });
    if(token.length < 32 || token.length > 200) return res(400, { error: 'bad_token' });
    const hash = await deps.sha256(token), existing = await deps.db.get(slug);
    if(existing && !sameText(existing.token_hash, hash)) return res(403, { error: 'name_taken' });
    if(a === 'unpublish' || a === 'remove'){
      if(!existing) return res(404, { error: 'not_found' });
      if(a === 'remove'){ await deps.db.remove(slug); return res(200, { ok: true, removed: true }); }
      existing.published = false; await deps.db.put(existing); return res(200, { ok: true, published: false });
    }
    if(existing && existing.disabled) return res(403, { error: 'disabled' });
    const nowMs = deps.now(), nowIso = new Date(nowMs).toISOString();
    if(existing && existing.updated_at && nowMs - new Date(existing.updated_at).getTime() < LIMITS.minSecondsBetweenPublishes * 1000) return res(429, { error: 'too_fast' });
    if(!existing && deps.ipHash && (await deps.db.newFromIpSince(deps.ipHash, new Date(nowMs - 86400000).toISOString())) >= LIMITS.newShopsPerIpPerDay) return res(429, { error: 'too_many_shops' });
    let ref = existing ? existing.ref : '';
    if(deps.requireLicence){
      const lic = await deps.verifyLicence(b.licence);
      if(!lic) return res(402, { error: 'licence_needed' });
      if(lic.exp && String(lic.exp) < new Date(nowMs + 2 * 3600 * 1000).toISOString().slice(0, 10)) return res(402, { error: 'licence_expired' });
      ref = String(lic.ref || '');
    }
    const shop = clip(b.shop, 80); if(!shop) return res(400, { error: 'bad_shop' });
    const phone = normPhone(b.phone); if(!/^\d{9,15}$/.test(phone)) return res(400, { error: 'bad_phone' });
    if(JSON.stringify(b).length > LIMITS.bytes) return res(413, { error: 'too_big' });
    if(!Array.isArray(b.rows) || b.rows.length > LIMITS.rows) return res(413, { error: 'too_many_products' });
    const { rows, dropped } = cleanRows(b.rows);
    if(!rows.length || dropped > rows.length) return res(400, { error: 'bad_products' });
    const payurl = /^https:\/\/[^\s<>"']{4,280}$/.test(String(b.payurl || '').trim()) ? String(b.payurl).trim() : '';
    const row = { slug, token_hash: hash, ref, shop, phone, intro: clip(b.intro, 200), how: clip(b.how, 200), payurl, rows, published: true, disabled: false,
      created_at: existing ? existing.created_at : nowIso, updated_at: nowIso, ip_hash: existing ? existing.ip_hash : (deps.ipHash || '') };
    await deps.db.put(row);
    return res(200, { ok: true, slug, products: rows.length, skipped: dropped, updated: nowIso });
  }
  /* Orders, tracking and customer accounts (2026.10.524). Orders are plain data. The customer tracks with the reference and the last 4 digits of the phone, or with phone and PIN. */
  const STATUSES = ['received', 'confirmed', 'paid', 'ready', 'out', 'done', 'cancelled'];
  const orderPublic = o => ({ ref: o.ref, status: o.status, history: o.history, items: o.items, total: o.total, get: o.get_how, pay: o.pay, area: o.area, fee: o.fee, created_at: o.created_at, updated_at: o.updated_at });
  const ownerOf = async () => {
    const slug = slugOf(b.slug), token = String(b.token || ''), shop = SLUG_RE.test(slug) ? await deps.db.get(slug) : null;
    if(!shop || token.length < 32 || !sameText(shop.token_hash, await deps.sha256(token))) return null;
    return shop;
  };
  if(a === 'order'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const slug = slugOf(b.slug), shop = SLUG_RE.test(slug) ? await deps.db.get(slug) : null;
    if(!shop || !shop.published || shop.disabled) return res(404, { error: 'not_found' });
    const ref = String(b.ref || '').toUpperCase(); if(!/^PS[A-HJ-NP-Z2-9]{5}$/.test(ref)) return res(400, { error: 'bad_ref' });
    const phone = normPhone(b.phone); if(!/^\d{9,15}$/.test(phone)) return res(400, { error: 'bad_phone' });
    const name = clip(b.name, 80); if(!name) return res(400, { error: 'bad_name_customer' });
    if(!Array.isArray(b.items) || !b.items.length || b.items.length > 80) return res(400, { error: 'bad_items' });
    const items = []; let sum = 0;
    for(const x of b.items){ const q = Math.floor(Number(x && x.q)), p = Math.round(Number(x && x.p) * 100) / 100, n = clip(x && x.n, 120); if(!n || !(q > 0) || q > 9999 || !(p > 0) || !(p < 10000000)) return res(400, { error: 'bad_items' }); items.push({ i: clip(x.i, 60), n, q, p }); sum += q * p; }
    const fee = Math.max(0, Math.min(100000, Math.round(Number(b.fee || 0) * 100) / 100)) || 0;
    if(await deps.db.ordGet(slug, ref)) return res(409, { error: 'ref_used' });
    const nowMs = deps.now(), nowIso = new Date(nowMs).toISOString();
    if((await deps.db.ordRecent(slug, phone, new Date(nowMs - 3600000).toISOString())) >= 10) return res(429, { error: 'too_many_orders' });
    const row = { slug, ref, name, phone, items, total: Math.round((sum + fee) * 100) / 100, get_how: clip(b.get, 20), pay: clip(b.pay, 40), area: clip(b.area, 60), fee, note: clip(b.note, 300), status: 'received', history: [{ s: 'received', t: nowIso }], created_at: nowIso, updated_at: nowIso };
    await deps.db.ordPut(row);
    if(deps.push) try{ await deps.push(slug, { title: 'New online order ' + ref, text: 'N$ ' + row.total.toFixed(2) + '. Open Pesa to confirm it.', tag: ref }); }catch(e){}   // never stops the order
    let account = '';
    const pin = String(b.pin || '');
    if(/^\d{4,6}$/.test(pin)){
      const ph = await deps.sha256('pin:' + slug + ':' + phone + ':' + pin), c = await deps.db.custGet(slug, phone);
      if(!c){ await deps.db.custPut({ slug, phone, pin_hash: ph, fails: 0, locked_until: null, created_at: nowIso }); account = 'created'; }
      else account = c.pin_hash === ph ? 'ok' : 'wrong_pin';
    }
    return res(200, { ok: true, ref, total: row.total, account, pay: shop.payurl || '' });
  }
  if(a === 'track'){
    if(req.method !== 'GET') return res(405, { error: 'get_only' });
    const slug = slugOf(q.s), o = SLUG_RE.test(slug) ? await deps.db.ordGet(slug, String(q.r || '').toUpperCase()) : null;
    if(!o || !/^\d{4}$/.test(String(q.p || '')) || o.phone.slice(-4) !== String(q.p)) return res(404, { error: 'not_found' });
    const shop = await deps.db.get(slug);
    return res(200, Object.assign(orderPublic(o), { shop: shop ? shop.shop : '', shop_phone: shop ? shop.phone : '', pay_url: shop && shop.payurl ? shop.payurl : '' }), { 'cache-control': 'no-store' });
  }
  if(a === 'mine'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const slug = slugOf(b.slug), phone = normPhone(b.phone), pin = String(b.pin || '');
    if(!SLUG_RE.test(slug) || !/^\d{9,15}$/.test(phone) || !/^\d{4,6}$/.test(pin)) return res(400, { error: 'bad_login' });
    const c = await deps.db.custGet(slug, phone), nowMs = deps.now();
    if(!c) return res(403, { error: 'wrong_pin' });
    if(c.locked_until && new Date(c.locked_until).getTime() > nowMs) return res(429, { error: 'locked' });
    if(c.pin_hash !== await deps.sha256('pin:' + slug + ':' + phone + ':' + pin)){
      const fails = (c.fails || 0) + 1; c.fails = fails >= 5 ? 0 : fails; c.locked_until = fails >= 5 ? new Date(nowMs + 15 * 60000).toISOString() : null; await deps.db.custPut(c);
      return res(403, { error: 'wrong_pin' });
    }
    if(c.fails){ c.fails = 0; c.locked_until = null; await deps.db.custPut(c); }
    return res(200, { orders: (await deps.db.ordByPhone(slug, phone)).map(orderPublic) }, { 'cache-control': 'no-store' });
  }
  if(a === 'cancel'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const slug = slugOf(b.slug), o = SLUG_RE.test(slug) ? await deps.db.ordGet(slug, String(b.ref || '').toUpperCase()) : null;
    if(!o || !/^\d{4}$/.test(String(b.p || '')) || o.phone.slice(-4) !== String(b.p)) return res(404, { error: 'not_found' });
    if(o.status !== 'received') return res(409, { error: 'not_cancellable' });
    const nowIso = new Date(deps.now()).toISOString();
    o.status = 'cancelled'; o.history = (o.history || []).concat([{ s: 'cancelled', t: nowIso }]).slice(-20); o.updated_at = nowIso; await deps.db.ordPut(o);
    return res(200, { ok: true, ref: o.ref, status: o.status });
  }
  if(a === 'orders'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const shop = await ownerOf(); if(!shop) return res(403, { error: 'not_owner' });
    return res(200, { orders: (await deps.db.ordList(shop.slug)).map(o => Object.assign(orderPublic(o), { name: o.name, phone: o.phone, note: o.note })) }, { 'cache-control': 'no-store' });
  }
  if(a === 'setstatus'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const shop = await ownerOf(); if(!shop) return res(403, { error: 'not_owner' });
    const st = String(b.status || ''); if(STATUSES.indexOf(st) < 0) return res(400, { error: 'bad_status' });
    const o = await deps.db.ordGet(shop.slug, String(b.ref || '').toUpperCase()); if(!o) return res(404, { error: 'not_found' });
    const nowIso = new Date(deps.now()).toISOString();
    if(o.status !== st){ o.status = st; o.history = (o.history || []).concat([{ s: st, t: nowIso }]).slice(-20); o.updated_at = nowIso; await deps.db.ordPut(o); }
    return res(200, { ok: true, ref: o.ref, status: o.status });
  }
  /* Phone alerts (2026.10.542). Only the shop itself, with its private token, can add a phone or send a message to its own phones. */
  if(a === 'pushkey' || a === 'pushsub' || a === 'pushunsub' || a === 'pushsend' || a === 'pushchat'){
    if(req.method !== 'POST') return res(405, { error: 'post_only' });
    const shop = await ownerOf(); if(!shop) return res(403, { error: 'not_owner' });
    if(!deps.push) return res(503, { error: 'push_off' });
    if(a === 'pushkey') return res(200, { key: await deps.pushKey() }, { 'cache-control': 'no-store' });
    if(a === 'pushunsub'){ await deps.db.pushDel(shop.slug, String(b.endpoint || '')); return res(200, { ok: true }); }
    if(a === 'pushsub'){
      const s = b.sub || {}, k = s.keys || {}, ep = String(s.endpoint || '');
      if(ep.length > 1000 || !deps.pushHostOk(ep) || !/^[A-Za-z0-9_-]{80,100}$/.test(String(k.p256dh || '')) || !/^[A-Za-z0-9_-]{16,40}$/.test(String(k.auth || ''))) return res(400, { error: 'bad_phone_key' });
      if((await deps.db.pushList(shop.slug)).filter(x => x.endpoint !== ep).length >= 30) return res(429, { error: 'too_many_phones' });
      await deps.db.pushPut({ slug: shop.slug, endpoint: ep, p256dh: k.p256dh, auth: k.auth, who: clip(b.who, 60), boss: b.boss !== false, created_at: new Date(deps.now()).toISOString() });
      return res(200, { ok: true, v: 2 });
    }
    /* a chat message: only the phones of the people it is for, and only who wrote, never the words */
    if(a === 'pushchat'){
      const to = (Array.isArray(b.to) ? b.to : []).slice(0, 200).map(x => clip(x, 60)).filter(Boolean), from = clip(b.from, 60), name = clip(b.name, 60);
      if(!to.length || !name) return res(400, { error: 'bad_message' });
      if(!(await deps.pushAllow(shop.slug, 'chat'))) return res(429, { error: 'too_many_messages' });
      return res(200, { ok: true, sent: await deps.push(shop.slug, { title: (b.urgent ? 'Urgent message from ' : 'New message from ') + name, text: b.team ? 'In the team chat. Open Pesa to read it.' : 'Open Pesa to read it.', tag: 'chat-' + (b.team ? 'team' : from), open: 'chat' }, s => !!s.who && s.who !== from && to.indexOf(s.who) > -1) });
    }
    const title = clip(b.title, 80); if(!title) return res(400, { error: 'bad_message' });
    if(!(await deps.pushAllow(shop.slug))) return res(429, { error: 'too_many_messages' });
    return res(200, { ok: true, sent: await deps.push(shop.slug, { title, text: clip(b.text, 160) }) });
  }
  return res(400, { error: 'unknown_action' });
}
