// The licence admin server: signing keys in the vault, requests, and the two step sending. No network: the database, vault and email are in memory.
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); if (!c) fail++; };
(async () => {
  const { handle } = await import('../../supabase/functions/_shared/licadmin.mjs'); const { make } = await import('../../supabase/functions/_shared/licdocs.mjs'); const { ASSETS } = await import('../../supabase/functions/_shared/assets.mjs');
  const { verifyLicence, decryptBackup } = await import('../../supabase/functions/_shared/sign.mjs'); const { jsPDF } = require('jspdf');
  const rows = [], keys = [], vault = {}, mails = []; let n = 0, failMail = false; const SELLER = { name:'Mula Pride Technologies CC', email:'a@b.c', whatsapp:'081 821 1692', place:'Windhoek, Namibia' };
  const deps = {
    db:{ byRef:async r => rows.filter(x => x.ref === r).map(x => ({ ...x })), byId:async id => { const r = rows.find(x => x.id === id); return r ? { ...r } : null; }, insert:async r => { rows.push({ ...r }); }, update:async (id, p) => { Object.assign(rows.find(x => x.id === id), p); },
      claim:async (id, from, p) => { const r = rows.find(x => x.id === id); if (!r || from.indexOf(r.status) < 0) return null; Object.assign(r, p); return { ...r }; }, all:async () => rows.map(x => ({ ...x })),
      keyCurrent:async () => keys.filter(k => k.status === 'active')[0] || null, keyInsert:async r => { keys.push({ ...r }); }, keyRetire:async id => { keys.find(k => k.id === id).status = 'replaced'; } },
    vault:{ put:async (k, v) => { vault[k] = v; }, get:async k => vault[k], del:async k => { delete vault[k]; } },
    mail:async m => { if (failMail) throw new Error('mail 500'); mails.push(m); }, now:() => Date.now(), genId:() => 'id' + (++n), makeDocs:() => make(jsPDF, ASSETS, SELLER),
    verifyAdmin:async t => t === 'owner-token' ? 'Owner@Mula.test' : t === 'other-token' ? 'someone@else.test' : '', adminEmail:'owner@mula.test', adminUrl:'https://x.test/admin', seller:SELLER };
  const A = (action, body, token) => handle({ method:'POST', action, query:{}, headers:{ authorization:'Bearer ' + (token === undefined ? 'owner-token' : token) }, body:body || {} }, deps);
  const P = (action, body, query) => handle({ method:action === 'status' ? 'GET' : 'POST', action, query:query || {}, headers:{}, body:body || {} }, deps);

  // --- only the owner, checked on the server
  for (const a of ['me', 'keys_status', 'keys_create', 'keys_backup', 'list', 'export_csv', 'confirm', 'send', 'reject', 'cancel']) {
    const none = await A(a, { id:'x', confirm:true }, ''), other = await A(a, { id:'x', confirm:true }, 'other-token');
    if (none.status !== 401 || other.status !== 401) ck('admin action ' + a + ' refuses everyone but the owner', false, [none.status, other.status]);
  }
  ck('every admin action refuses no login and another login', true); ck('owner email matches without caring about capitals', (await A('me')).status === 200);

  // --- signing keys
  ck('no keys yet', (await A('keys_status')).body.exists === false);
  ck('cannot confirm a payment before keys exist (nothing to confirm yet)', (await A('confirm', { id:'none', amount:1 })).status === 404);
  const k1 = await A('keys_create'); const pub = k1.body.public_key;
  ck('keys created, public key has kty, crv, x, y only', k1.status === 200 && Object.keys(pub).sort().join() === 'crv,kty,x,y' && pub.crv === 'P-256' && pub.kty === 'EC', k1.body);
  ck('fingerprint is 64 hex digits in groups of four', /^([0-9A-F]{4} ){15}[0-9A-F]{4}$/.test(k1.body.fingerprint), k1.body.fingerprint);
  const privJson = Object.values(vault)[0], priv = JSON.parse(privJson);
  ck('private key is in the vault with kty, crv, x, y, d, same as the issuer tool', Object.keys(priv).sort().join() === 'crv,d,kty,x,y' && priv.x === pub.x);
  const everything = () => JSON.stringify([mails, rows, keys, k1.body]);
  ck('private key is not in the response, the key table or any email', !everything().includes(priv.d));
  ck('one email to the owner with the public key, fingerprint and date, and no private key', mails.length === 1 && mails[0].to === 'owner@mula.test' && mails[0].text.includes(JSON.stringify(pub)) && mails[0].text.includes(k1.body.fingerprint) && /\d{4}-\d{2}-\d{2}/.test(mails[0].text) && !mails[0].text.includes(priv.d));
  const again = await A('keys_create');
  ck('a second key pair is refused and warns that licences stop working', again.status === 409 && /stop working/.test(again.body.warning) && keys.length === 1, again.body);
  ck('wrong words do not replace the keys', (await A('keys_create', { confirm:'replace keys please' })).status === 409 && keys.length === 1);
  // backup
  const shortBk = await A('keys_backup', { passphrase:'short' }); ck('backup needs a long passphrase', shortBk.status === 400);
  const bk = await A('keys_backup', { passphrase:'correct horse battery staple' });
  ck('backup is encrypted: no private part in the file', bk.status === 200 && !JSON.stringify(bk.body).includes(priv.d) && bk.body.file.cipher === 'AES-256-GCM', bk.body.file && Object.keys(bk.body.file));
  const back = await decryptBackup(bk.body.file, 'correct horse battery staple'); ck('the right passphrase gives the same private key back', back.d === priv.d && back.x === priv.x);
  ck('a wrong passphrase gives nothing', await decryptBackup(bk.body.file, 'wrong passphrase here!').then(() => false, () => true));
  ck('the passphrase is not stored anywhere', !JSON.stringify([rows, keys, vault, mails]).includes('correct horse'));

  // --- a request from the Pesa app
  const REF = 'PESA-ABCD-EFGH';
  ck('bad reference refused', (await P('request', { ref:'nope', plan:'pro' })).status === 400);
  ck('a plan from the other app is refused', (await P('request', { ref:REF, plan:'standard', app:'pesa' })).status === 400);
  const r1 = await P('request', { ref:REF, shop:'Throwaway Shop', email:'shop@customer.test', plan:'pro', period:'yearly', app:'pesa' });
  ck('request saved as awaiting payment with every field', r1.status === 200 && rows.length === 1 && rows[0].status === 'awaiting_payment' && rows[0].app === 'pesa' && rows[0].amount_due === 2990 && rows[0].shop === 'Throwaway Shop' && rows[0].email === 'shop@customer.test' && rows[0].period === 'yearly', rows);
  const notice = mails[mails.length - 1]; ck('owner gets a notice with the details and a link to the admin page', notice.to === 'owner@mula.test' && /Throwaway Shop/.test(notice.text) && /PESA-ABCD-EFGH/.test(notice.text) && /N\$2,990\.00/.test(notice.text) && /yearly/.test(notice.text) && /https:\/\/x\.test\/admin/.test(notice.text) && /awaiting payment/.test(notice.text), notice.text);
  const before = mails.length; await P('request', { ref:REF, shop:'Throwaway Shop', plan:'business', period:'monthly', app:'pesa' });
  ck('asking again updates the same request and sends no second notice', rows.length === 1 && rows[0].plan === 'business' && mails.length === before);
  ck('app is told pending, and gets no key', (await P('status', {}, { ref:REF })).body.status === 'pending' && !(await P('status', {}, { ref:REF })).body.key);

  // --- the two steps cannot be skipped
  const id = rows[0].id;
  const early = await A('send', { id, confirm:true }); ck('Send is refused before Confirm payment', early.status === 409 && rows[0].status === 'awaiting_payment' && mails.length === before, early.body);
  ck('Confirm needs an amount', (await A('confirm', { id })).status === 400);
  const mailsBefore = mails.length;
  const c = await A('confirm', { id, amount:6990, paidDate:'2026-12-14', method:'EFT / bank transfer', bankRef:'FNB 123' });
  ck('Confirm payment: status ready to send, key made', c.status === 200 && rows[0].status === 'ready_to_send' && /^PESA1\./.test(rows[0].key), c.body);
  const pv = mails.slice(mailsBefore);
  ck('exactly one preview email, to the owner only, with both PDFs', pv.length === 1 && pv[0].to === 'owner@mula.test' && /PREVIEW/.test(pv[0].subject) && pv[0].attachments.length === 2 && pv[0].attachments.every(a => a.base64.length > 2000), pv.map(m => m.to));
  ck('nothing went to the customer', !mails.some(m => m.to === 'shop@customer.test'));
  const stat = await P('status', {}, { ref:REF }); ck('the app still gets no key while it is only ready to send', stat.body.status === 'pending' && !stat.body.key);
  ck('Confirm a second time is refused', (await A('confirm', { id, amount:1 })).status === 409);
  ck('Send needs the explicit confirm flag', (await A('send', { id })).status === 400 && rows[0].status === 'ready_to_send');
  // the signed key
  const pay = await verifyLicence(pub, rows[0].key);
  ck('the key verifies with the public key the owner was emailed, for this business, plan, app and a year', pay && pay.v === 1 && pay.ref === REF && pay.plan === 'business' && pay.app === 'pesa' && pay.shop === 'Throwaway Shop' && /^\d{4}-\d{2}-\d{2}$/.test(pay.exp) && pay.exp > pay.iat, pay);
  // email failure on send changes nothing
  failMail = true; const bad = await A('send', { id, confirm:true }); failMail = false;
  ck('if the email fails, nothing is sent and it stays ready to send', bad.status === 500 && rows[0].status === 'ready_to_send' && !mails.some(m => m.to === 'shop@customer.test'));
  // send
  const s = await A('send', { id, confirm:true });
  const cust = mails.filter(m => m.to === 'shop@customer.test'), copy = mails.filter(m => /^COPY/.test(m.subject));
  ck('Send to customer: issued with the date', s.status === 200 && rows[0].status === 'issued' && !!rows[0].issued_at, s.body);
  ck('customer got the key, the steps and both PDFs', cust.length === 1 && cust[0].text.includes(rows[0].key) && /Activate key/.test(cust[0].text) && cust[0].attachments.length === 2 && /Proof-of-Payment/.test(cust[0].attachments[0].filename) && /Licence-Certificate/.test(cust[0].attachments[1].filename));
  ck('the owner got a copy', copy.length === 1 && copy[0].to === 'owner@mula.test' && copy[0].attachments.length === 2);
  ck('Send a second time is refused and sends nothing more', (await A('send', { id, confirm:true })).status === 409 && mails.filter(m => m.to === 'shop@customer.test').length === 1);
  const st2 = await P('status', {}, { ref:REF }); ck('now the app can collect the key', st2.body.status === 'issued' && st2.body.key === rows[0].key && st2.body.plan === 'business');
  ck('Reject or Cancel after issuing is refused', (await A('reject', { id })).status === 409 && (await A('cancel', { id })).status === 409);

  // --- renewal, RoyalStay, reject, cancel, missing email
  const rs = await P('request', { ref:'PESA-RSRS-0001', shop:'Lodge', email:'', plan:'lite', period:'monthly', app:'royalstay' });
  const rid = rows.find(x => x.ref === 'PESA-RSRS-0001').id; ck('RoyalStay Lite request: amount N$700', rows.find(x => x.id === rid).amount_due === 700 && rows.find(x => x.id === rid).app === 'royalstay');
  await A('confirm', { id:rid, amount:700, paidDate:'2026-12-14' });
  const noMail = await A('send', { id:rid, confirm:true }); ck('no customer email: asks for one and stays ready to send', noMail.status === 400 && rows.find(x => x.id === rid).status === 'ready_to_send');
  const withMail = await A('send', { id:rid, confirm:true, email:'lodge@customer.test' }); const lm = mails.filter(m => m.to === 'lodge@customer.test')[0];
  ck('RoyalStay licence sent with RoyalStay wording and a key marked for RoyalStay', withMail.status === 200 && /RoyalStay Lite/.test(lm.subject + lm.text) && (await verifyLicence(pub, lm.text.match(/PESA1\.[\w.-]+/)[0])).app === 'royalstay');
  const rj = await P('request', { ref:'PESA-REJ0-0001', shop:'No Money', email:'n@m.test', plan:'pro', period:'monthly' }); const jid = rows.find(x => x.ref === 'PESA-REJ0-0001').id;
  ck('Reject: closed, nothing sent, app gets nothing', (await A('reject', { id:jid, note:'no payment found' })).status === 200 && rows.find(x => x.id === jid).status === 'rejected' && !mails.some(m => m.to === 'n@m.test') && (await P('status', {}, { ref:'PESA-REJ0-0001' })).body.status === 'none');
  ck('a rejected request cannot be confirmed or sent', (await A('confirm', { id:jid, amount:1 })).status === 409 && (await A('send', { id:jid, confirm:true })).status === 409);
  await P('request', { ref:'PESA-CAN0-0001', shop:'Changed Mind', plan:'pro', period:'monthly' }); const cid = rows.find(x => x.ref === 'PESA-CAN0-0001').id;
  await A('confirm', { id:cid, amount:299 }); ck('Cancel works from ready to send and removes the key', (await A('cancel', { id:cid })).status === 200 && rows.find(x => x.id === cid).status === 'cancelled' && !rows.find(x => x.id === cid).key);
  // renewal adds to the end date
  await P('request', { ref:REF, shop:'Throwaway Shop', email:'shop@customer.test', plan:'business', period:'monthly', app:'pesa' }); const nid = rows.filter(x => x.ref === REF && x.status === 'awaiting_payment')[0].id;
  await A('confirm', { id:nid, amount:699 }); const p2 = await verifyLicence(pub, rows.find(x => x.id === nid).key);
  ck('renewing early starts from the current end date', p2.exp > pay.exp, [p2.exp, pay.exp]);

  // --- records and CSV
  const li = await A('list'); ck('list shows every request and never the key', li.body.requests.length === rows.length && !JSON.stringify(li.body).includes('PESA1.'));
  rows[0].shop = '=HYPERLINK("http://evil")'; const csv = await A('export_csv');
  ck('CSV export: header, one line per request, formulas defused, no licence key', csv.file && csv.file.type === 'text/csv' && /^created_at,app,ref/.test(csv.file.text) && csv.file.text.trim().split('\r\n').length === rows.length + 1 && csv.file.text.includes("'=HYPERLINK") && !csv.file.text.includes('PESA1.'));

  // --- replacing keys, only with the words
  const rep = await A('keys_create', { confirm:'REPLACE KEYS' });
  ck('REPLACE KEYS makes a new pair, retires the old one and removes the old private key from the vault', rep.status === 200 && rep.body.replaced && keys.filter(k => k.status === 'active').length === 1 && Object.keys(vault).length === 1 && rep.body.public_key.x !== pub.x && !JSON.stringify([mails, rows]).includes(JSON.parse(Object.values(vault)[0]).d));
  ck('an old licence no longer verifies against the new public key', (await verifyLicence(rep.body.public_key, rows[0].key)) === null);
  console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL error ' + (e && e.stack || e)); process.exit(1); });
