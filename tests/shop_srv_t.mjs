// Node test of the Pesa Shop host logic. Run: node tests/shop_srv_t.mjs
import { handleShop, cleanRows, normPhone, SLUG_RE, LIMITS } from '../supabase/functions/_shared/shophandler.mjs';
import { createHash } from 'node:crypto';
let fails = 0; const ok = (c, m) => { if(!c){ fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const sha256 = async t => createHash('sha256').update(t).digest('hex');
function mk(over = {}){
  const store = new Map(), ords = new Map(), custs = new Map(); let t = 1700000000000; const cp = x => JSON.parse(JSON.stringify(x));
  const db = { get: async s => store.get(s) || null, put: async r => { store.set(r.slug, JSON.parse(JSON.stringify(r))); }, remove: async s => { store.delete(s); }, list: async () => [...store.values()],
    newFromIpSince: async (ip, since) => [...store.values()].filter(r => r.ip_hash === ip && r.created_at >= since).length,
    ordGet: async (sl, ref) => cp(ords.get(sl + '|' + ref) || null), ordPut: async r => { ords.set(r.slug + '|' + r.ref, cp(r)); },
    ordList: async sl => [...ords.values()].filter(o => o.slug === sl).map(cp).reverse(), ordByPhone: async (sl, ph) => [...ords.values()].filter(o => o.slug === sl && o.phone === ph).map(cp).reverse(),
    ordRecent: async (sl, ph, since) => [...ords.values()].filter(o => o.slug === sl && o.phone === ph && o.created_at >= since).length,
    custGet: async (sl, ph) => cp(custs.get(sl + '|' + ph) || null), custPut: async c => { custs.set(c.slug + '|' + c.phone, cp(c)); } };
  const deps = Object.assign({ db, now: () => t, sha256, ipHash: 'ip1', adminToken: 'adm-secret', requireLicence: false, verifyLicence: async () => null }, over);
  return { store, ords, custs, deps, tick: s => { t += s * 1000; }, call: (action, method, body, query = {}, headers = {}) => handleShop({ method, action, query, headers, body }, deps) };
}
const TOKEN = 'a'.repeat(40), TOKEN2 = 'b'.repeat(40);
const rows = [{ id: 'p1', n: 'Milk 1L', c: 'Dairy', p: 22, u: 'bottle', s: 2, m: 50 }, { id: 'p2', n: 'Rice 2kg', c: 'Groceries', p: 45, u: '', s: 1, m: 3 }];
const pub = (o = {}) => Object.assign({ slug: 'mama-ndapewa', token: TOKEN, shop: 'Mama Ndapewa Shop', phone: '081 234 5678', intro: 'Fresh daily', how: 'Collect', rows }, o);

ok(normPhone('081 234 5678') === '264812345678' && normPhone('+264 81 234 5678') === '264812345678', 'phone numbers are made international');
ok(SLUG_RE.test('mama-ndapewa') && SLUG_RE.test('abc') && !SLUG_RE.test('ab') && !SLUG_RE.test('-abc') && !SLUG_RE.test('a--b') && !SLUG_RE.test('Abc') && !SLUG_RE.test('a b c') && !SLUG_RE.test('x'.repeat(41)), 'shop names follow the rules');
let h = mk();
let r = await h.call('publish', 'POST', pub());
ok(r.status === 200 && r.body.ok && r.body.products === 2, 'a shop publishes');
r = await h.call('get', 'GET', null, { s: 'Mama-Ndapewa' });
ok(r.status === 200 && r.body.shop === 'Mama Ndapewa Shop' && r.body.phone === '264812345678' && r.body.rows.length === 2 && r.headers['cache-control'], 'anyone can read it, with the name in any case');
ok(!('token_hash' in r.body) && !('ip_hash' in r.body) && !('ref' in r.body) && !JSON.stringify(r.body).includes(TOKEN), 'the public data holds no token, hash or network address');
ok((await h.call('get', 'GET', null, { s: 'nobody-here' })).status === 404, 'an unknown page is 404');
h.tick(60);
ok((await h.call('publish', 'POST', pub({ token: TOKEN2 }))).status === 403, 'another token cannot take over a name');
r = await h.call('publish', 'POST', pub({ rows: [rows[0]], shop: 'Mama Ndapewa Shop 2' }));
ok(r.status === 200 && h.store.get('mama-ndapewa').rows.length === 1, 'the owner token updates it');
ok((await h.call('publish', 'POST', pub())).status === 429, 'updating twice in a few seconds is refused');
h.tick(60);
ok(h.store.get('mama-ndapewa').token_hash === await sha256(TOKEN) && !JSON.stringify([...h.store.values()]).includes(TOKEN + '"'), 'only the hash of the token is stored');
// bad input
ok((await h.call('publish', 'POST', pub({ slug: 'AB' }))).status === 400, 'a bad name is refused');
ok((await h.call('publish', 'POST', pub({ slug: 'admin', token: TOKEN2 }))).status === 400, 'a reserved name is refused');
ok((await h.call('publish', 'POST', pub({ slug: 'short-token', token: 'abc' }))).status === 400, 'a short token is refused');
ok((await h.call('publish', 'POST', pub({ slug: 'no-phone', phone: '12' }))).status === 400, 'a bad phone number is refused');
ok((await h.call('publish', 'POST', pub({ slug: 'no-name', shop: '   ' }))).status === 400, 'an empty shop name is refused');
{ const good = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', bad = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', big = 'data:image/webp;base64,' + 'A'.repeat(7000);
  const c = cleanRows([{ id: 'a', n: 'A', p: 1, i: good }, { id: 'b', n: 'B', p: 1, i: bad }, { id: 'c', n: 'C', p: 1, i: big }, { id: 'd', n: 'D', p: 1, i: '<script>' }, { id: 'e', n: 'E', p: 1 }]).rows;
  ok(c[0].i === good && c[1].i === undefined && c[2].i === undefined && c[3].i === undefined && c[4].i === undefined, 'only a small webp, png or jpeg data picture is kept; svg, huge and text pictures are dropped'); }
ok((await h.call('publish', 'POST', pub({ slug: 'no-rows', rows: [] }))).status === 400, 'no products is refused');
ok((await h.call('publish', 'POST', pub({ slug: 'too-many', rows: Array.from({ length: LIMITS.rows + 1 }, (_, i) => ({ id: 'x' + i, n: 'n', p: 1 })) }))).status === 413, 'too many products is refused');
ok((await h.call('publish', 'POST', pub({ slug: 'too-big', intro: 'x'.repeat(800000) }))).status === 413, 'an oversize request is refused');
ok((await h.call('get', 'POST', null, { s: 'mama-ndapewa' })).status === 405, 'get is read only');
// cleaning
const c = cleanRows([{ id: 'ok1', n: '<b>Bread</b>', p: '13.5', s: 9, m: -1 }, { id: 'ok1', n: 'dup', p: 1 }, { id: 'bad id', n: 'x', p: 1 }, { id: 'z', n: 'x', p: 0 }, { id: 'y', n: '', p: 1 }, { id: 'w', n: 'x', p: 1e9 }, null]);
ok(c.rows.length === 1 && c.dropped === 6 && c.rows[0].s === 2 && c.rows[0].m === null && c.rows[0].p === 13.5, 'products are cleaned: duplicates, bad ids, prices and stock are fixed or dropped');
ok(c.rows[0].n === '<b>Bread</b>', 'text is kept as plain text, the page escapes it when drawing');
// abuse limits
const h2 = mk();
for(let i = 0; i < LIMITS.newShopsPerIpPerDay; i++) ok((await h2.call('publish', 'POST', pub({ slug: 'shop-' + i + 'a' }))).status === 200, 'new shop ' + (i + 1) + ' from one address is allowed');
ok((await h2.call('publish', 'POST', pub({ slug: 'shop-extra' }))).status === 429, 'a fourth new shop in a day from one address is refused');
h2.tick(86400 + 5);
ok((await h2.call('publish', 'POST', pub({ slug: 'shop-extra' }))).status === 200, 'it is allowed again after a day');
// unpublish and remove
const h3 = mk(); await h3.call('publish', 'POST', pub());
ok((await h3.call('unpublish', 'POST', { slug: 'mama-ndapewa', token: TOKEN2 })).status === 403, 'only the owner can hide a page');
ok((await h3.call('unpublish', 'POST', { slug: 'mama-ndapewa', token: TOKEN })).status === 200 && (await h3.call('get', 'GET', null, { s: 'mama-ndapewa' })).status === 404, 'the owner hides the page');
h3.tick(60); ok((await h3.call('publish', 'POST', pub())).status === 200 && (await h3.call('get', 'GET', null, { s: 'mama-ndapewa' })).status === 200, 'publishing again shows it');
ok((await h3.call('remove', 'POST', { slug: 'mama-ndapewa', token: TOKEN })).body.removed && !h3.store.has('mama-ndapewa'), 'the owner removes the page');
// admin takedown
const h4 = mk(); await h4.call('publish', 'POST', pub());
ok((await h4.call('list', 'GET', null, {}, {})).status === 401 && (await h4.call('disable', 'POST', { slug: 'mama-ndapewa' }, {}, { 'x-admin-token': 'wrong' })).status === 401, 'admin actions need the admin token');
ok((await h4.call('list', 'GET', null, {}, { 'x-admin-token': 'adm-secret' })).body.shops.length === 1, 'the admin lists pages');
ok((await h4.call('disable', 'POST', { slug: 'mama-ndapewa' }, {}, { 'x-admin-token': 'adm-secret' })).body.disabled === true && (await h4.call('get', 'GET', null, { s: 'mama-ndapewa' })).status === 404, 'a disabled page is gone for everyone');
h4.tick(60); ok((await h4.call('publish', 'POST', pub())).status === 403, 'the owner cannot republish a disabled page');
ok((await h4.call('enable', 'POST', { slug: 'mama-ndapewa' }, {}, { 'x-admin-token': 'adm-secret' })).body.disabled === false, 'the admin can enable it again');
const h5 = mk({ adminToken: '' }); ok((await h5.call('list', 'GET', null, {}, { 'x-admin-token': '' })).status === 401, 'with no admin token set, admin actions stay closed');
// licence required
const h6 = mk({ requireLicence: true, verifyLicence: async k => k === 'GOOD' ? { ref: 'PESA-AAAA-BBBB', exp: '2027-01-01' } : (k === 'OLD' ? { ref: 'PESA-AAAA-CCCC', exp: '2020-01-01' } : null) });
ok((await h6.call('publish', 'POST', pub())).status === 402, 'with licence keys on, no key is refused');
ok((await h6.call('publish', 'POST', pub({ licence: 'OLD' }))).status === 402, 'an expired licence is refused');
r = await h6.call('publish', 'POST', pub({ licence: 'GOOD' }));
ok(r.status === 200 && h6.store.get('mama-ndapewa').ref === 'PESA-AAAA-BBBB', 'a valid licence publishes and its reference is kept');
ok((await h.call('get', 'GET', null, { s: 'mama-ndapewa' })).status === 200, 'reading never needs a licence');
ok((await h.call('nothing', 'POST', {})).status === 400, 'unknown actions are refused');

// orders, tracking, accounts and pay link (2026.10.524)
const ho = mk(); await ho.call('publish', 'POST', pub({ payurl: 'https://pay.example.com/mama' }));
ok((await ho.call('get', 'GET', null, { s: 'mama-ndapewa' })).body.pay === 'https://pay.example.com/mama', 'the pay link is published and shown on the page data');
{ const hp = mk(); await hp.call('publish', 'POST', pub({ payurl: 'javascript:alert(1)' })); ok((await hp.call('get', 'GET', null, { s: 'mama-ndapewa' })).body.pay === '', 'a pay link that is not https is dropped'); }
const ord = (o = {}) => Object.assign({ slug: 'mama-ndapewa', ref: 'PSAB3K9', name: 'Anna', phone: '081 999 1234', items: [{ i: 'p1', n: 'Milk 1L', q: 2, p: 22 }, { i: 'p2', n: 'Rice 2kg', q: 1, p: 45 }], get: 'Deliver', pay: 'EFT', area: 'Katutura', fee: 30, note: 'Gate 4' }, o);
r = await ho.call('order', 'POST', ord({ pin: '4821' }));
ok(r.status === 200 && r.body.ok && r.body.total === 119 && r.body.account === 'created' && r.body.pay === 'https://pay.example.com/mama', 'a customer order is saved with total, delivery fee and a new account');
ok(ho.ords.get('mama-ndapewa|PSAB3K9').status === 'received' && ho.ords.get('mama-ndapewa|PSAB3K9').phone === '264819991234', 'it starts as received with an international phone');
ok(!JSON.stringify([...ho.custs.values()]).includes('4821'), 'the PIN itself is never stored');
ok((await ho.call('order', 'POST', ord())).status === 409, 'the same reference cannot be used twice');
ok((await ho.call('order', 'POST', ord({ ref: 'bad' }))).status === 400 && (await ho.call('order', 'POST', ord({ ref: 'PSAB3K8', items: [] }))).status === 400 && (await ho.call('order', 'POST', ord({ ref: 'PSAB3K8', phone: '1' }))).status === 400 && (await ho.call('order', 'POST', ord({ ref: 'PSAB3K8', items: [{ n: 'x', q: -1, p: 1 }] }))).status === 400, 'bad references, items and phones are refused');
ok((await ho.call('order', 'POST', ord({ slug: 'nobody-here', ref: 'PSAB3K7' }))).status === 404, 'an order for an unknown page is refused');
ok((await ho.call('order', 'POST', ord({ ref: 'PSAB3K6', pin: '9999' }))).body.account === 'wrong_pin', 'a wrong PIN on a later order does not change the account');
r = await ho.call('track', 'GET', null, { s: 'mama-ndapewa', r: 'psab3k9', p: '1234' });
ok(r.status === 200 && r.body.status === 'received' && r.body.items.length === 2 && r.body.shop === 'Mama Ndapewa Shop' && !('phone' in r.body) && !('name' in r.body) && r.headers['cache-control'] === 'no-store', 'tracking shows status and items with the reference and last 4 digits, and no customer details');
ok((await ho.call('track', 'GET', null, { s: 'mama-ndapewa', r: 'PSAB3K9', p: '0000' })).status === 404 && (await ho.call('track', 'GET', null, { s: 'mama-ndapewa', r: 'PSAB3K9' })).status === 404, 'tracking needs the right last 4 digits');
ok((await ho.call('setstatus', 'POST', { slug: 'mama-ndapewa', token: TOKEN2, ref: 'PSAB3K9', status: 'paid' })).status === 403, 'only the shop owner can change a status');
ok((await ho.call('setstatus', 'POST', { slug: 'mama-ndapewa', token: TOKEN, ref: 'PSAB3K9', status: 'flying' })).status === 400, 'an unknown status is refused');
ho.tick(30);
r = await ho.call('setstatus', 'POST', { slug: 'mama-ndapewa', token: TOKEN, ref: 'PSAB3K9', status: 'ready' });
ok(r.status === 200 && r.body.status === 'ready', 'the owner sets the status');
r = await ho.call('track', 'GET', null, { s: 'mama-ndapewa', r: 'PSAB3K9', p: '1234' });
ok(r.body.status === 'ready' && r.body.history.length === 2 && r.body.history[1].s === 'ready', 'the customer sees the new status and the history');
ok((await ho.call('cancel', 'POST', { slug: 'mama-ndapewa', ref: 'PSAB3K6', p: '0000' })).status === 404, 'a customer cancel needs the right last 4 digits');
ok((await ho.call('cancel', 'POST', { slug: 'mama-ndapewa', ref: 'PSAB3K9', p: '1234' })).status === 409, 'an order the shop already moved on cannot be cancelled by the customer');
r = await ho.call('cancel', 'POST', { slug: 'mama-ndapewa', ref: 'PSAB3K6', p: '1234' });
ok(r.status === 200 && r.body.status === 'cancelled' && ho.ords.get('mama-ndapewa|PSAB3K6').history.slice(-1)[0].s === 'cancelled', 'a customer can cancel an order that is still received');
r = await ho.call('orders', 'POST', { slug: 'mama-ndapewa', token: TOKEN });
ok(r.status === 200 && r.body.orders.length === 2 && r.body.orders.some(o => o.name === 'Anna' && o.note === 'Gate 4'), 'the owner lists the orders with the customer details');
ok((await ho.call('orders', 'POST', { slug: 'mama-ndapewa', token: TOKEN2 })).status === 403, 'others cannot list orders');
r = await ho.call('mine', 'POST', { slug: 'mama-ndapewa', phone: '0819991234', pin: '4821' });
ok(r.status === 200 && r.body.orders.length === 2 && !JSON.stringify(r.body).includes('pin_hash'), 'a customer with the right phone and PIN sees their orders');
for(let i = 0; i < 5; i++) r = await ho.call('mine', 'POST', { slug: 'mama-ndapewa', phone: '0819991234', pin: '1111' });
ok(r.status === 403, 'wrong PINs are refused');
ok((await ho.call('mine', 'POST', { slug: 'mama-ndapewa', phone: '0819991234', pin: '4821' })).status === 429, 'after 5 wrong PINs the account is locked, even for the right PIN');
ho.tick(16 * 60);
ok((await ho.call('mine', 'POST', { slug: 'mama-ndapewa', phone: '0819991234', pin: '4821' })).status === 200, 'it unlocks after 15 minutes');
ok((await ho.call('mine', 'POST', { slug: 'mama-ndapewa', phone: '0817770000', pin: '4821' })).status === 403, 'an unknown phone cannot log in');
{ const hq = mk(); await hq.call('publish', 'POST', pub()); const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let last; for(let i = 0; i < 11; i++){ last = await hq.call('order', 'POST', ord({ ref: 'PSAAA' + AL[i] + '3' })); } ok(last.status === 429, 'more than 10 orders in an hour from one phone is refused'); }
console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
