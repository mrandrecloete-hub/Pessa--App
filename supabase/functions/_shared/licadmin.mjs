/* The Pesa and RoyalStay licence server, as one plain function so it can be tested without a server.
   handle(req, deps) -> { status, body }      (or { status, file:{ name, type, text } } for downloads)

   Public actions (the apps)   request  a business asks to upgrade       status  the app asks whether its key is ready
   Admin actions (the owner)   me, keys_status, keys_create, keys_backup, list, export_csv, confirm, send, reject, cancel

   Admin means: the signed in Supabase user whose email is ADMIN_EMAIL. It is checked here, on the server, on every call.

   The life of a request:   awaiting_payment --Confirm payment--> ready_to_send --Send to customer--> issued
                            awaiting_payment or ready_to_send --Reject or Cancel--> rejected or cancelled
   Confirm payment signs the key and emails ONLY the owner a preview. Send to customer is the only thing that emails the customer
   and the only thing that lets the app collect the key. Neither step can be skipped: each one checks the status on the server.

   The private key lives only in Supabase Vault. It is read here to sign, and is never returned, logged or emailed.
   The only way it leaves is keys_backup, which returns it encrypted with a passphrase the owner types (never stored).

   deps = { db, vault, mail, now(), genId(), makeDocs(), verifyAdmin(token) -> email or '', adminEmail, adminUrl, seller }
   db   = { byRef(ref), byId(id), insert(row), update(id, patch), claim(id, fromStatuses, patch) -> row or null, all(),
            keyCurrent() -> row or null, keyInsert(row), keyRetire(id) }
   vault = { put(name, secret), get(name), del(name) }
   mail = async ({ to, subject, text, attachments:[{ filename, base64 }] }) or null. Without mail everything still works: no preview and no
          email to the customer, and the shop's app collects its licence by itself after Send to customer. */
import { PLANS_BY_APP, REF_RE, appForPlan, computeExp, signLicence, priceFor, generateKeyPair, fingerprint, encryptBackup } from './sign.mjs';

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const res = (status, body) => ({ status, body });
const OPEN = ['awaiting_payment', 'confirming', 'ready_to_send', 'sending'];
const latestIssued = rows => rows.filter(r => r.status === 'issued' && r.key).sort((a, b) => (a.exp < b.exp ? 1 : a.exp > b.exp ? -1 : 0))[0] || null;
const hasOpen = rows => rows.some(r => OPEN.indexOf(r.status) >= 0);
const latestAwaiting = rows => rows.filter(r => r.status === 'awaiting_payment').sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0] || null;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONEY = n => 'N$' + Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const safeName = s => String(s || 'client').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'client';
const toB64 = doc => { const u = new Uint8Array(doc.output('arraybuffer')); let s = ''; for(let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
const productOf = app => app === 'royalstay' ? 'RoyalStay' : 'Pesa';

function csvCell(v){
  let s = v == null ? '' : String(v);
  if(/^[=+\-@\t\r]/.test(s)) s = "'" + s;                  // a spreadsheet must never treat a customer's text as a formula
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const CSV_COLS = ['created_at', 'app', 'ref', 'shop', 'email', 'plan', 'period', 'amount_due', 'status', 'paid_amount', 'paid_date', 'method', 'bank_ref', 'from_date', 'exp', 'seq', 'confirmed_at', 'issued_at', 'closed_at', 'note', 'id'];
// The licence key itself is left out of the export on purpose: a spreadsheet is easy to share by mistake.

export async function handle(req, deps){
  const action = req.action, q = req.query || {}, b = req.body || {};
  const hdr = n => String((req.headers && (req.headers[n] || req.headers[n.toLowerCase()])) || '');
  const now = () => new Date(deps.now()).toISOString();

  /* ---------------- public: the apps ---------------- */
  if(action === 'request'){
    const ref = clip(b.ref, 20).toUpperCase(), plan = clip(b.plan, 20), period = b.period === 'yearly' ? 'yearly' : 'monthly';
    if(!REF_RE.test(ref)) return res(400, { error:'bad_reference' });
    const app = appForPlan(plan); if(!app) return res(400, { error:'bad_plan' });
    if(b.app && clip(b.app, 20).toLowerCase() !== app) return res(400, { error:'plan_not_for_this_app' });
    const email = clip(b.email, 120); if(email && !EMAIL_RE.test(email)) return res(400, { error:'bad_email' });
    const shop = clip(b.shop, 80), rows = await deps.db.byRef(ref), open = latestAwaiting(rows);
    const fields = { shop, email, app, plan, period, amount_due:priceFor(plan, period) };
    if(open){ const upd = Object.assign({}, fields); if(!shop) delete upd.shop; if(!email) delete upd.email; await deps.db.update(open.id, upd); return res(200, { ok:true, status:'pending' }); }   // a later request never wipes the name or email already saved
    if(hasOpen(rows)) return res(200, { ok:true, status:'pending' });     // already being handled: do not start a second one
    const all = await deps.db.all(); if(all.filter(r => r.status === 'awaiting_payment').length >= 500) return res(429, { error:'too_many_requests' });
    const row = Object.assign({ id:deps.genId(), ref, status:'awaiting_payment', created_at:now() }, fields);
    await deps.db.insert(row);
    if(deps.mail && deps.adminEmail){
      try{
        await deps.mail({ to:deps.adminEmail, subject:'New licence request: ' + (shop || ref) + ' (' + productOf(app) + ' ' + plan + ')', attachments:[],
          text:'A customer asked to upgrade.\n\nBusiness: ' + (shop || '(not given)') + '\nEmail: ' + (email || '(not given)') + '\nApp: ' + productOf(app) + '\nPlan: ' + PLANS_BY_APP[app][plan].name + ' (' + period + ')\nReference: ' + ref + '\nAmount due: ' + MONEY(fields.amount_due) + '\nStatus: awaiting payment\n\nCheck your bank. When the money is in, open the admin page and tap Confirm payment:\n' + (deps.adminUrl || '(set ADMIN_PAGE_URL)') + '\n\nNothing is sent to the customer until you also tap Send to customer.' });
      }catch(e){ console.error('notice mail failed', String(e && e.message || e).slice(0, 120)); }
    }
    return res(200, { ok:true, status:'pending' });
  }

  if(action === 'status'){
    const ref = clip(q.ref, 20).toUpperCase(); if(!REF_RE.test(ref)) return res(400, { error:'bad_reference' });
    const rows = await deps.db.byRef(ref), ok = latestIssued(rows);       // only an ISSUED licence is ever served: that means the owner tapped Send
    if(ok) return res(200, { status:'issued', key:ok.key, plan:ok.plan, exp:ok.exp });
    return res(200, { status: hasOpen(rows) ? 'pending' : 'none' });
  }

  /* ---------------- admin: checked on the server every time ---------------- */
  const adminActions = ['me', 'keys_status', 'keys_create', 'keys_backup', 'list', 'export_csv', 'confirm', 'send', 'reject', 'cancel'];
  if(adminActions.indexOf(action) < 0) return res(404, { error:'unknown_action' });
  const token = hdr('authorization').replace(/^Bearer\s+/i, '').trim();
  let who = '';
  try{ who = token ? await deps.verifyAdmin(token) : ''; }catch(e){ who = ''; }
  if(!who || !deps.adminEmail || String(who).toLowerCase() !== String(deps.adminEmail).toLowerCase()) return res(401, { error:'not_allowed' });

  if(action === 'me') return res(200, { ok:true, email:who, mail:!!deps.mail });

  if(action === 'keys_status'){
    const k = await deps.db.keyCurrent();
    return res(200, k ? { exists:true, public_key:k.public_jwk, fingerprint:k.fingerprint, created_at:k.created_at } : { exists:false });
  }

  if(action === 'keys_create'){
    const cur = await deps.db.keyCurrent();
    if(cur && clip(b.confirm, 20) !== 'REPLACE KEYS')
      return res(409, { error:'keys_exist', warning:'A key pair already exists. Making a new one means EVERY licence already issued will stop working, until each app is updated with the new public key and each customer is sent a new licence. To go ahead, type REPLACE KEYS.', fingerprint:cur.fingerprint, created_at:cur.created_at });
    const { priv, pub } = await generateKeyPair(), fp = await fingerprint(pub), id = deps.genId(), made = now(), vname = 'licence_signing_key_' + id;
    await deps.vault.put(vname, JSON.stringify(priv));
    try{ await deps.db.keyInsert({ id, public_jwk:pub, fingerprint:fp, vault_name:vname, status:'active', created_at:made }); }
    catch(e){ try{ await deps.vault.del(vname); }catch(e2){} throw e; }
    if(cur){ await deps.db.keyRetire(cur.id); try{ await deps.vault.del(cur.vault_name); }catch(e){ console.error('old key not removed from the vault'); } }
    let emailed = false, mailError = '';
    if(deps.mail && deps.adminEmail){
      try{
        await deps.mail({ to:deps.adminEmail, subject:'Pesa and RoyalStay licence signing keys ' + (cur ? 'REPLACED' : 'created'), attachments:[],
          text:'A licence signing key pair was ' + (cur ? 'REPLACED' : 'created') + ' on ' + made + '.\n\nFingerprint (SHA-256 of the public key):\n' + fp + '\n\nPublic key (this is safe to share; it goes into LIC_PUBLIC_KEY in app.js and royalstay/app.js):\n' + JSON.stringify(pub) + '\n\nThe private key is stored encrypted in Supabase Vault. It is not in this email and no one can read it from the admin page.' + (cur ? '\n\nWARNING: licences signed with the old key will not work until the apps carry the new public key.' : '') });
        emailed = true;
      }catch(e){ mailError = String(e && e.message || e).slice(0, 160); }
    }
    return res(200, { ok:true, replaced:!!cur, public_key:pub, fingerprint:fp, created_at:made, emailed, mailError });
  }

  if(action === 'keys_backup'){
    const pass = String(b.passphrase == null ? '' : b.passphrase);
    if(pass.length < 12) return res(400, { error:'passphrase_too_short', message:'Use a passphrase of at least 12 characters.' });
    const cur = await deps.db.keyCurrent(); if(!cur) return res(404, { error:'no_keys' });
    const priv = JSON.parse(await deps.vault.get(cur.vault_name));
    const file = await encryptBackup(priv, pass, { made:cur.created_at, fingerprint:cur.fingerprint });
    return res(200, { ok:true, file, filename:'licence-signing-key-backup-' + cur.created_at.slice(0, 10) + '.json' });
  }

  if(action === 'list'){
    const rows = await deps.db.all();
    rows.sort((a, c) => (a.created_at < c.created_at ? 1 : -1));
    return res(200, { requests:rows.map(r => { const o = Object.assign({}, r); delete o.key; o.has_key = !!r.key; return o; }) });
  }

  if(action === 'export_csv'){
    const rows = await deps.db.all(); rows.sort((a, c) => (a.created_at < c.created_at ? 1 : -1));
    const text = [CSV_COLS.join(',')].concat(rows.map(r => CSV_COLS.map(c => csvCell(r[c])).join(','))).join('\r\n') + '\r\n';
    return { status:200, body:{ ok:true }, file:{ name:'licence-records-' + now().slice(0, 10) + '.csv', type:'text/csv', text } };
  }

  const id = clip(b.id, 80);
  if(!id) return res(400, { error:'no_id' });

  if(action === 'reject' || action === 'cancel'){
    const row = await deps.db.claim(id, ['awaiting_payment', 'ready_to_send'], { status:action === 'reject' ? 'rejected' : 'cancelled', closed_at:now(), note:clip(b.note, 300), key:null });
    if(!row) return res(409, { error:'wrong_status', message:'Only a request that is awaiting payment or ready to send can be ' + (action === 'reject' ? 'rejected' : 'cancelled') + '.' });
    return res(200, { ok:true, status:row.status });
  }

  /* ---- step 1: Confirm payment. Signs the key, makes both PDFs, emails the OWNER a preview. Nothing goes to the customer. ---- */
  if(action === 'confirm'){
    const amount = Number(b.amount); if(!(amount >= 0) || isNaN(amount)) return res(400, { error:'bad_amount' });
    const paidDate = ISO_DAY.test(String(b.paidDate || '')) ? b.paidDate : '';
    const row = await deps.db.claim(id, ['awaiting_payment'], { status:'confirming' });
    if(!row){ const cur = await deps.db.byId(id); return res(cur ? 409 : 404, { error:cur ? 'wrong_status' : 'not_found', message:cur ? 'This request is ' + cur.status.replace(/_/g, ' ') + ', so payment cannot be confirmed now.' : '' }); }
    const undo = () => deps.db.update(id, { status:'awaiting_payment' });
    try{
      const keyRow = await deps.db.keyCurrent(); if(!keyRow){ await undo(); return res(409, { error:'no_keys', message:'Set up the signing keys first.' }); }
      const priv = JSON.parse(await deps.vault.get(keyRow.vault_name));
      const rows = await deps.db.byRef(row.ref), prev = latestIssued(rows.filter(r => r.app === row.app));
      const months = row.period === 'yearly' ? 12 : 1, t = computeExp(deps.now(), months, prev && prev.exp);
      const payload = { v:1, app:row.app, ref:row.ref, plan:row.plan, exp:t.exp, iat:t.from }; if(row.shop) payload.shop = row.shop.slice(0, 60);
      const key = await signLicence(priv, payload);
      const paid = paidDate || t.from, method = clip(b.method, 40) || 'EFT / bank transfer', bankRef = clip(b.bankRef, 60);
      const seq = rows.filter(r => r.status === 'issued').length + 1;
      const patch = { key, exp:t.exp, from_date:t.from, paid_amount:amount, paid_date:paid, method, bank_ref:bankRef, seq, confirmed_at:now() };
      if(deps.mail){ const d = docData(Object.assign({}, row, patch)), docs = deps.makeDocs();
      await deps.mail({ to:deps.adminEmail, subject:'PREVIEW, not sent to the customer: ' + (row.shop || row.ref) + ' ' + PLANS_BY_APP[row.app][row.plan].name,
        text:'This is a PREVIEW for you only. The customer has NOT been sent anything.\n\nBusiness: ' + (row.shop || '') + '\nCustomer email: ' + (row.email || '(none, add it before sending)') + '\nPlan: ' + PLANS_BY_APP[row.app][row.plan].name + ' (' + row.period + ')\nAmount confirmed: ' + MONEY(amount) + '\nValid ' + t.from + ' to ' + t.exp + '\n\nThe two PDFs are attached exactly as the customer will get them. If they look right, open the admin page and tap Send to customer:\n' + (deps.adminUrl || '') ,
        attachments:attachmentsFor(docs, d) }); }
      await deps.db.update(id, Object.assign(patch, { status:'ready_to_send' }));
      return res(200, { ok:true, status:'ready_to_send', exp:t.exp, from:t.from, previewed:!!deps.mail });
    }catch(e){
      try{ await undo(); }catch(e2){}
      console.error('confirm failed', String(e && e.message || e).slice(0, 160));
      return res(500, { error:'confirm_failed', message:'Could not confirm. Nothing was sent and the request is back to awaiting payment.' });
    }
  }

  /* ---- step 2: Send to customer. Only the owner's tap, only from ready_to_send. ---- */
  if(action === 'send'){
    if(b.confirm !== true) return res(400, { error:'confirm_required', message:'Send to customer needs your confirmation.' });
    const email = clip(b.email, 120);
    if(email && !EMAIL_RE.test(email)) return res(400, { error:'bad_email' });
    const row = await deps.db.claim(id, ['ready_to_send'], { status:'sending' });
    if(!row){ const cur = await deps.db.byId(id); return res(cur ? 409 : 404, { error:cur ? 'wrong_status' : 'not_found', message:cur ? 'This request is ' + cur.status.replace(/_/g, ' ') + '. Only a request that is ready to send can be sent.' : '' }); }
    const undo = () => deps.db.update(id, { status:'ready_to_send' });
    try{
      const to = email || clip(row.email, 120);
      if(!deps.mail){ const at = now(); await deps.db.update(id, { status:'issued', issued_at:at, email:to }); return res(200, { ok:true, status:'issued', issued_at:at, emailed:false }); }
      if(!to || !EMAIL_RE.test(to)){ await undo(); return res(400, { error:'no_customer_email', message:'This customer has no email address. Type one in the box and tap Send again.' }); }
      const full = Object.assign({}, row, { email:to }), d = docData(full), docs = deps.makeDocs(), product = productOf(row.app), plan = PLANS_BY_APP[row.app][row.plan];
      const files = attachmentsFor(docs, d);
      const text = 'Hello ' + (row.shop || '') + ',\n\nThank you for your payment of ' + MONEY(row.paid_amount) + '. Your ' + plan.name + ' licence is active until ' + row.exp + '.\n\nYour licence key:\n' + row.key + '\n\nTo switch it on: open ' + product + ' and sign in as the owner, tap the menu, then Settings, then Licence and subscription, paste the key into the Licence key box and tap Activate key. ' + product + ' also switches it on by itself when you open the app with an internet connection.\n\nAttached you will find two documents:\n1. Proof of payment\n2. Licence certificate, which carries your licence key and the same steps\n\nThis key only works for the business with Licence reference ' + row.ref + '. Please keep it private.\n\nIf you need help, message us on WhatsApp ' + (deps.seller && deps.seller.whatsapp) + '.\n\nKind regards,\n' + (deps.seller && deps.seller.name);
      await deps.mail({ to, subject:'Your ' + product + ' payment and licence certificate', text, attachments:files });
      const issuedAt = now();
      await deps.db.update(id, { status:'issued', issued_at:issuedAt, email:to });
      let copyError = '';
      if(deps.adminEmail){ try{ await deps.mail({ to:deps.adminEmail, subject:'COPY, sent to ' + to + ': ' + (row.shop || row.ref), text:'This is your copy. The licence below was sent to ' + to + ' on ' + issuedAt + '.\n\n' + text, attachments:files }); }catch(e){ copyError = 'The customer was sent the licence, but your copy could not be emailed.'; } }
      return res(200, { ok:true, status:'issued', issued_at:issuedAt, emailed:true, copyError });
    }catch(e){
      try{ await undo(); }catch(e2){}
      console.error('send failed', String(e && e.message || e).slice(0, 160));
      return res(500, { error:'send_failed', message:'The email could not be sent. Nothing was sent and the request is still ready to send.' });
    }
  }
  return res(404, { error:'unknown_action' });

  function docData(r){
    const plan = PLANS_BY_APP[r.app][r.plan];
    return { app:r.app, planName:plan.name, ref:r.ref, shop:r.shop, client:r.shop, email:r.email || '', plan:r.plan, months:r.period === 'yearly' ? 12 : 1, from:r.from_date, exp:r.exp, key:r.key, paid:r.paid_date, method:r.method, bankRef:r.bank_ref, amount:r.paid_amount, seq:r.seq };
  }
  function attachmentsFor(docs, d){
    const base = safeName(d.shop), pre = productOf(d.app);
    return [ { filename:pre + '-Proof-of-Payment-' + base + '-' + d.paid + '.pdf', base64:toB64(docs.buildProof(d)) }, { filename:pre + '-Licence-Certificate-' + base + '-' + d.ref + '.pdf', base64:toB64(docs.buildCert(d)) } ];
  }
}
