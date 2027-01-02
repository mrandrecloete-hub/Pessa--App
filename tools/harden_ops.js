/* ===== Pesa hardening part 4: backup checks, recovery page, integrity report, privacy controls ===== */
var BACKUP_ARRAYS = ['users','auditLog','laybys','giftCards','depositLog','bankLines','channelLogs','entTransfers','hrLeave','hrNotes','products','customers','sales','expenses','invoices','reports','suppliers','purchaseOrders','branches','wastage','tillSessions','posDevices','posBatches','messages','workReports','stockTakes','stockMoves','supplierInvoices','supplierPayments','supplierStatements','quotes','recurring','loyaltyLog','accountingPeriods','payRuns','courseProgress','deletedRecords','clockLogs','tips','calEvents'];
/** Checks a backup before anything is restored from it. Returns { ok, problems, counts }. */
function backupCheck(data){
  var problems = [], counts = {};
  if(!data || typeof data !== 'object' || Array.isArray(data)) return { ok:false, problems:['This is not a Pesa backup file.'], counts:counts };
  if(!data.exportedAt && !data.shop && !data.sales) problems.push('The file has no Pesa data in it.');
  BACKUP_ARRAYS.forEach(function(k){
    var rows = data[k];
    if(rows === undefined || rows === null) return;
    if(!Array.isArray(rows)){ problems.push(k + ' is damaged (not a list).'); return; }
    counts[k] = rows.length;
    var seen = {}, bad = 0;
    rows.forEach(function(r){
      if(!r || typeof r !== 'object' || Array.isArray(r) || !r.id || !safeId(r.id) || r.id.indexOf('/') >= 0){ bad++; return; }
      if(seen[r.id]) bad++; seen[r.id] = 1;
    });
    if(bad) problems.push(k + ': ' + bad + ' record(s) are damaged or duplicated.');
  });
  ['sales','expenses'].forEach(function(k){
    (Array.isArray(data[k]) ? data[k] : []).forEach(function(r){
      if(r && typeof r === 'object' && r.total !== undefined && r.total !== null && !isFinite(Number(r.total))) problems.push(k + ' ' + r.id + ' has an amount that is not a number.');
    });
  });
  if(data.shop && (typeof data.shop !== 'object' || Array.isArray(data.shop))) problems.push('Shop settings are damaged.');
  if(data.shop && data.shop.syncServiceKey) problems.push('Settings contain a secret key and will not be restored.');
  if(data.ledgers && typeof data.ledgers !== 'object') problems.push('Customer ledgers are damaged.');
  return { ok: problems.length === 0, problems: problems.slice(0, 8), counts: counts };
}
function backupBody(p){ var c = Object.assign({}, p); delete c.integrity; return JSON.stringify(c); }
/** Adds a SHA-256 fingerprint so a changed or cut off file is noticed on restore. */
async function backupSeal(p){
  var chk = backupCheck(p), body = backupBody(p), sha = await sha256Hex(body);
  p.integrity = { algo:'SHA-256', sha:sha, bytes:body.length, app:APP_VERSION, records:Object.keys(chk.counts).reduce(function(s, k){ return s + chk.counts[k]; }, 0) };
  return p;
}
/** null when there is no fingerprint (an older file), true when it matches, false when it does not. */
async function backupSealOk(p){
  if(!p || !p.integrity || !p.integrity.sha) return null;
  try{ return (await sha256Hex(backupBody(p))) === p.integrity.sha; }catch(e){ return false; }
}
function backupVerKey(){ return 'pesa_backup_verified_' + WS.id; }
function backupVerifiedAt(){ try{ return parseInt(localStorage.getItem(backupVerKey()) || '0', 10) || 0; }catch(e){ return 0; } }
/** Reads a saved snapshot back and checks it is whole. Only a snapshot that passes counts as verified. */
async function backupVerifyKey(key){
  try{
    var r = await Backups.get(key);
    if(!r || !r.json) return false;
    if(r.sha && (await sha256Hex(r.json)) !== r.sha) return false;
    var d = JSON.parse(r.json), chk = backupCheck(d);
    if(!chk.ok) return false;
    try{ localStorage.setItem(backupVerKey(), String(r.at)); }catch(e){}
    return true;
  }catch(e){ return false; }
}
async function recoveryStatus(){
  var out = { last:Backups.lastAt(), verified:backupVerifiedAt(), points:0, unsynced:0, syncState:'off', used:0, quota:0, persisted:null, online:navigator.onLine };
  try{ out.points = (await Backups.list()).length; }catch(e){ out.points = -1; }
  try{ out.unsynced = Sync.pendingCount(); out.syncState = Sync.status().state; }catch(e){}
  try{
    if(navigator.storage && navigator.storage.estimate){ var e = await navigator.storage.estimate(); out.used = e.usage || 0; out.quota = e.quota || 0; }
    if(navigator.storage && navigator.storage.persisted) out.persisted = await navigator.storage.persisted();
  }catch(e){}
  var now = Date.now();
  out.health = !out.last ? 'none' : (out.verified && out.verified >= out.last - 60000 && now - out.verified < 3*DAY_MS) ? 'good' : (now - out.last < 3*DAY_MS ? 'unverified' : 'old');
  return out;
}
function openRecoverySheet(){
  if(!secAllow('manager', 'the recovery page')) return;
  var ov = openSheet('<div class="sheet-head"><h2>'+tr('Backup and recovery')+'</h2></div><div id="rcBody"><div class="empty"><div class="t">'+tr('Checking')+'</div></div></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="rcNow" type="button">'+tr('Back up and verify now')+'</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="rcList" type="button">'+tr('Recovery points and restore')+'</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="rcFull" type="button">'+tr('Download a full copy')+'</button></div>' +
    '<div class="banner" style="display:block;margin-top:10px;">'+tr('A backup only counts once it has been read back and checked. Copies kept only on this device are lost if the device is lost or its browser data is cleared, so download a copy and keep it somewhere else. Pesa cannot promise that data is permanently safe.')+'</div>');
  async function paint(){
    var s = await recoveryStatus(), pct = s.quota ? Math.round(s.used/s.quota*100) : null;
    var hl = { good:['Verified','ok'], unverified:['Saved, not yet verified','warn'], old:['Out of date','bad'], none:['No backup yet','bad'] }[s.health];
    function row(t, v, lvl){ return '<div class="row"><div class="main"><div class="title">'+tr(t)+'</div></div><div class="trail" style="text-align:right;'+(lvl==='bad'?'color:#c0392b;':lvl==='warn'?'color:#b9770e;':'')+'">'+v+'</div></div>'; }
    ov.querySelector('#rcBody').innerHTML = '<div class="rowlist">' +
      row('Last successful backup', s.last ? esc(fmtDateTime(new Date(s.last).toISOString())) : tr('Never'), s.last?'':'bad') +
      row('Backup health', tr(hl[0]), hl[1]) +
      row('Unsynced records', s.syncState === 'off' ? tr('Cloud connection is off') : String(s.unsynced), s.unsynced > 0 ? 'warn' : '') +
      row('Recovery points', s.points < 0 ? tr('Not available here') : String(s.points), s.points === 0 ? 'bad' : '') +
      row('Storage available', s.quota ? esc(fmtBytes(Math.max(0, s.quota - s.used))) + ' ('+(100-pct)+'% '+tr('{free}').replace('{free}', 'free')+')' : tr('Unknown'), pct !== null && pct > 85 ? 'bad' : '') +
      (s.persisted === false ? row('Protected from clean up', tr('No'), 'warn') : '') + '</div>';
  }
  ov.querySelector('#rcNow').addEventListener('click', async function(){
    var b = ov.querySelector('#rcNow'); b.disabled = true;
    var snap = await Backups.make('manual'); var ok = snap ? await backupVerifyKey(snap.key) : false;
    b.disabled = false; toast(snap ? (ok ? tr('Backup saved and verified') : tr('Backup saved but could not be verified')) : tr('Could not save a backup')); paint();
  });
  ov.querySelector('#rcList').addEventListener('click', function(){ openBackupsSheet(); });
  ov.querySelector('#rcFull').addEventListener('click', function(){ if(secAllow('owner', 'downloading a full copy')) secReauth('Download a full copy of the business data', exportData); });
  paint();
}

/* ---------------- Accounting Integrity Report ---------------- */
async function integrityChecks(){
  var r = [];
  function add(group, name, ok, detail, level){ r.push({ group:group, name:name, ok:!!ok, detail:detail || '', level:level || (ok ? 'ok' : 'fail') }); }
  try{ taxSelfTest().forEach(function(t){ add('VAT and rounding', t.name, t.ok, t.ok ? '' : 'got ' + t.got + ', expected ' + t.want); }); }catch(e){ add('VAT and rounding', 'Tax self test', false, String(e && e.message || e)); }
  try{ var av = auditVerify(); add('Audit trail', 'Audit log chain is unbroken (' + av.checked + ' entries checked)', av.ok, av.ok ? (av.legacy ? av.legacy + ' older entries have no fingerprint.' : '') : av.problems.slice(0, 3).join(' ')); }catch(e){ add('Audit trail', 'Audit chain check', false, String(e && e.message || e)); }
  try{
    var G = await acctGather(), B = acctBuild(G), v = acctView(G, B, B.start || todayKey(), todayKey());
    acctChecks(G, B, v).forEach(function(c){ add('Books', c.text, c.level !== 'fail', '', c.level === 'fail' ? 'fail' : (c.level === 'warn' ? 'warn' : 'ok')); });
    var bad = 0; B.journals.forEach(function(j){ var d = 0, c = 0; j.lines.forEach(function(l){ d += l.dr; c += l.cr; }); if(d !== c) bad++; });
    add('Books', B.journals.length + ' journals checked, each must balance to the cent', bad === 0, bad ? bad + ' do not balance.' : '');
  }catch(e){ add('Books', 'Books could not be built', false, String(e && e.message || e)); }
  try{
    var over = 0, noRef = 0, dupNo = {}, dups = 0, tot = 0;
    State.sales.forEach(function(s){
      if(s.refundOf || s.isRefund) return;
      try{ if(saleRefunds(s.id).reduce(function(a, x){ return a + Math.abs(Number(x.total) || 0); }, 0) > (Number(s.total) || 0) + 0.005) over++; }catch(e){}
    });
    State.invoices.forEach(function(i){ var n = i.number || i.invoiceNumber; if(!n) return; if(dupNo[n]) dups++; dupNo[n] = 1; tot++; });
    add('Documents', 'No sale is refunded for more than it was sold for', over === 0, over ? over + ' sale(s) have refunds above the sale total.' : '');
    add('Documents', 'Invoice numbers are unique (' + tot + ' checked)', dups === 0, dups ? dups + ' duplicate number(s). Check the invoice list.' : '');
  }catch(e){}
  try{
    var neg = State.products.filter(function(p){ return !p.isMock && p.stockQty != null && Number(p.stockQty) < 0; }).length;
    add('Stock', 'No product has negative stock', neg === 0, neg ? neg + ' product(s) are below zero. Do a stock take or record the missing purchase.' : '', neg ? 'warn' : 'ok');
    var nocost = State.products.filter(function(p){ return !p.isMock && !p.isService && !(Number(p.costPrice) > 0); }).length;
    add('Stock', 'Every product has a cost price', nocost === 0, nocost ? nocost + ' product(s) have none, so profit on them is not reliable.' : '', nocost ? 'warn' : 'ok');
  }catch(e){}
  try{
    var m = State.sales.filter(function(s){ var t = Number(s.total); return !isFinite(t) || t < 0 && !(s.refundOf || s.isRefund); }).length;
    add('Sales', 'Every sale has a valid amount', m === 0, m ? m + ' sale(s) have a missing or negative amount.' : '');
  }catch(e){}
  return r;
}
async function openIntegritySheet(){
  if(!secAllow('manager', 'the integrity report')) return;
  var ov = openSheet('<div class="sheet-head"><h2>'+tr('Accounting integrity report')+'</h2></div><div id="igBody"><div class="empty"><div class="t">'+tr('Running checks')+'</div></div></div>' +
    '<div class="banner" style="display:block;margin-top:10px;">'+tr(TAX_DISCLAIMER)+'</div>');
  var rows = await integrityChecks(), pass = rows.filter(function(x){ return x.level === 'ok'; }).length, fail = rows.filter(function(x){ return x.level === 'fail'; }).length, warn = rows.filter(function(x){ return x.level === 'warn'; }).length;
  var groups = {}; rows.forEach(function(x){ (groups[x.group] = groups[x.group] || []).push(x); });
  var html = '<div class="banner" style="display:block;"><b>'+pass+'</b> '+tr('passed')+' · <b>'+fail+'</b> '+tr('failed')+' · <b>'+warn+'</b> '+tr('to review')+' · '+esc(fmtDateTime(new Date().toISOString()))+'</div>';
  Object.keys(groups).forEach(function(g){
    html += '<div style="font-weight:700;margin:12px 0 4px;">'+tr(g)+'</div><div class="rowlist">' + groups[g].map(function(x){
      var mark = x.level === 'ok' ? '✔' : (x.level === 'warn' ? '!' : '✖'), col = x.level === 'ok' ? '#1e8449' : (x.level === 'warn' ? '#b9770e' : '#c0392b');
      return '<div class="row"><div class="main"><div class="title">'+esc(x.name)+'</div>'+(x.detail?'<div class="sub">'+esc(x.detail)+'</div>':'')+'</div><div class="trail" style="color:'+col+';font-weight:700;">'+mark+'</div></div>';
    }).join('') + '</div>';
  });
  ov.querySelector('#igBody').innerHTML = html;
  logAudit('other', 'integrity', null, 'Integrity report run: ' + pass + ' passed, ' + fail + ' failed, ' + warn + ' to review');
}

/* ---------------- Privacy and data controls ---------------- */
var PRIVACY_NOTE = 'Designed to support privacy and applicable legal requirements. The business owner remains responsible for lawful use of customer and employee information.';
function privacyServices(){
  var out = [{ n:'This device', d:'All records are saved in this browser first.', on:true }], place = dataPlace();
  function add(n, d, f){ var on = false; try{ on = !!f(); }catch(e){} out.push({ n:n, d:d, on:on }); }
  function own(n, d, f){ try{ if(f()) out.push({ n:n, d:d, on:true }); }catch(e){} }   // only listed when the shop has set it up
  add('Log in from other devices (Pesa server)', 'A locked copy of your records is kept on the Pesa server, with your log in email and staff log in names. The Pesa team cannot read the records without your password or recovery key.', function(){ return acctOn() || place === 'pesa'; });
  add('Your own cloud project (Supabase)', 'Business records are uploaded to the project you set up' + (E2E.ok() ? ', locked on the device first.' : ', not locked first.'), function(){ return place === 'own'; });
  add('Pesa email (Pesa mail service and Resend)', 'The emails and alerts you send with it, with the receiver and the PDF. The Pesa mail service keeps no copy of them. Resend, the company that delivers them, keeps them for a time.', pmCfg);
  own('EmailJS', 'Password reset codes, alerts and documents you send through your own EmailJS account.', function(){ return emailCfg() || !pmCfg() && emailAlertCfg().ejs; });
  add('Blaze (Pesa AI server, or Blaze’s computer)', 'When you ask Blaze, your question, recent messages in that chat and what he looks up in your records can be sent there, and to the AI service it uses. This can include names and amounts. Tick Never send shop data off this device in Pesa AI settings to stop it.', function(){ var c = aiCfg(); return !c.deviceOnly && (c.ready || aiBlazeSrvOn()); });
  add('Blaze’s web search', 'Only the words of your question go out, to the Pesa AI server and its search service, or to Wikipedia, Wikimedia, an exchange rate service or a weather service. Pictures he finds load from Google or Wikimedia.', aiWebOn);
  own('Studio voice', 'The words Blaze says aloud are sent to the voice service on your own server.', bvRemoteWanted);
  add('Product pictures', 'The product name or barcode goes to Open Food Facts, its sister databases or Wikimedia to find a picture.', ppAutoOn);
  add('Pesa Shop page', 'Our server keeps what the page shows and the orders customers place on it, with their name, phone number, items, area and note. This is not locked.', function(){ return shopCfg().slug; });
  add('Phone alerts', 'The words of each alert pass through our server and the alert service of your phone or browser.', function(){ return localStorage.getItem('pesa_push_who'); });
  own('PDF links', 'PDFs you send as a link are kept in your own Supabase storage for 30 days.', function(){ return pdfLinkCfg().ready; });
  own('WhatsApp sending', 'Messages and PDFs go through your own sending service and Meta.', waReady);
  own('Gmail', 'Email drafts with the PDF are made in your own Gmail account.', gmailCid);
  own('Tax record module', 'Records are kept in a local outbox and are only sent if a tax endpoint is configured.', function(){ return State.settings.fiscal && State.settings.fiscal.enabled; });
  if(ACCESS_SERVER) out.push({ n:'Access to Pesa', d:'When you ask for access, we keep your business name, your name, your phone number or email address and the date.', on:true });
  if(blOn()) out.push({ n:'Asking for bank details', d:'When you ask for our bank details, we keep your business name, your name, your phone number or email address and the date.', on:true });
  out.push({ n:'Receipts and messages you send', d:'Anything you share by WhatsApp, email or print leaves Pesa and goes to that service.', on:true });
  return out;
}
function privacyCustomerExport(c){
  return gatherLedgers().then(function(l){
    return { exportedAt:new Date().toISOString(), customer:c, ledger:l[c.id] || [], sales:State.sales.filter(function(s){ return s.customerId === c.id; }) };
  });
}
function privacyAnonymise(c){
  return refs.customers.doc(c.id).update({ name:'Anonymised customer', phone:'', email:'', address:'', idNumber:'', notes:'', anonymisedAt:new Date().toISOString() });
}
function openPrivacyControlsSheet(){
  if(!secAllow('owner', 'privacy and data controls')) return;
  var cust = State.customers.slice().sort(function(a, b){ return String(a.name || '').localeCompare(String(b.name || '')); });
  var ov = openSheet('<div class="sheet-head"><h2>'+tr('Privacy and data controls')+'</h2></div>' +
    '<div class="banner" style="display:block;">'+tr(PRIVACY_NOTE)+'</div>' +
    '<div style="font-weight:700;margin:12px 0 4px;">'+tr('Where your data goes')+'</div><div class="rowlist">' + privacyServices().map(function(s){ return '<div class="row"><div class="main"><div class="title" style="white-space:normal;">'+tr(s.n)+'</div><div class="sub" style="white-space:normal;overflow:visible;line-height:1.45;">'+tr(s.d)+'</div></div><div class="trail">'+(s.on?tr('On'):tr('Off'))+'</div></div>'; }).join('') + '</div>' +
    '<div style="font-weight:700;margin:12px 0 4px;">'+tr('One customer')+'</div>' +
    '<select class="input" id="pcCust"><option value="">'+tr('Choose a customer')+'</option>' + cust.map(function(c){ return '<option value="'+esc(c.id)+'">'+esc(c.name || '')+'</option>'; }).join('') + '</select>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="pcExp" type="button">'+tr('Download this customer’s data')+'</button></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="pcAnon" type="button">'+tr('Anonymise this customer')+'</button></div>' +
    '<div class="banner" style="display:block;margin-top:6px;">'+tr('Anonymising removes the name, phone, email, address, ID number and notes. Sales and totals stay so your books and tax records still add up. It cannot be undone.')+'</div>' +
    '<div style="font-weight:700;margin:12px 0 4px;">'+tr('Keeping records')+'</div>' +
    '<div class="banner" style="display:block;">'+tr('Tax and accounting records are usually kept for a set number of years. Check the period that applies to you with your accountant before deleting anything. Pesa never deletes sales or invoices on its own.')+'</div>' +
    '<div style="font-weight:700;margin:12px 0 4px;">'+tr('Tax and records notices')+'</div>' +
    '<div class="banner" style="display:block;">'+tr(TAX_DISCLAIMER)+'</div><div class="banner" style="display:block;margin-top:6px;">'+tr(ERECORD_NOTE)+'</div>' +
    '<div class="banner" style="display:block;margin-top:6px;">'+tr('Every export, anonymise and delete is written to the audit log with who did it and when.')+'</div>');
  function pick(){ var id = ov.querySelector('#pcCust').value; var c = cust.find(function(x){ return x.id === id; }); if(!c) toast(tr('Choose a customer first')); return c; }
  ov.querySelector('#pcExp').addEventListener('click', function(){
    var c = pick(); if(!c) return;
    secReauth('Download personal data of ' + (c.name || 'a customer'), function(){
      privacyCustomerExport(c).then(function(p){ logAudit('other', 'privacy', c.id, 'Customer data exported'); downloadTextFile('pesa-customer-'+todayKey()+'.json', JSON.stringify(p, null, 2)); });
    });
  });
  ov.querySelector('#pcAnon').addEventListener('click', function(){
    var c = pick(); if(!c) return;
    confirmSheet(tr('Anonymise this customer?'), tr('Their personal details are removed for good. Sales and balances stay.'), tr('Anonymise'), function(){
      secReauth('Anonymise ' + (c.name || 'a customer'), function(){
        privacyAnonymise(c).then(function(){ logAudit('update', 'privacy', c.id, 'Customer anonymised'); toast(tr('Customer anonymised')); closeModal(); });
      });
    }, true, true);
  });
}

/* ---------------- Clear all sales (owner only, to start clean) ---------------- */
/** Removes every sale, refund and void from view and from the sales insights. Each original is first copied into the
    archive with who, when and why, and a backup is taken first. Owner only, password required. */
async function clearAllSales(reason){
  var list = State.sales.slice();
  var snap = await Backups.make('before clear sales');
  if(!snap) throw new Error('A backup could not be saved first, so nothing was cleared.');
  secWithReason(reason || 'Cleared all sales to start clean', function(){
    list.forEach(function(s){
      var data = Object.assign({}, s); var id = s.id; delete data.id;
      archiveRemoved('sales', id, data);
      guardRun(function(){ refs.sales.doc(id).delete(); });
    });
  });
  logAudit('delete', 'sales', null, 'Cleared all sales (' + list.length + ' records, originals kept in the archive)');
  return list.length;
}
function openClearSalesSheet(){
  if(!secAllow('owner', 'clearing all sales')) return;
  var n = State.sales.length;
  if(!n){ toast(tr('There are no sales to clear')); return; }
  confirmSheet(tr('Clear all sales?'),
    tr('This clears all {0} sales, refunds and voids from Recent sales, Sales insights and reports so the app is clean. A backup is saved first and the originals are kept in the archive. Stock and customer balances are not changed. Monthly accounting files already saved may no longer match, so check with your accountant before clearing real sales.').replace('{0}', String(n)),
    tr('Clear all sales'), function(){
      secReauth('Clear all sales', function(){
        clearAllSales('Cleared all sales to start clean').then(function(c){ toast(tr('Sales cleared')); try{ render(); }catch(e){} }, function(e){ toast(String(e && e.message || tr('Could not clear sales'))); });
      });
    }, true, true);
}

/* ---------------- Removal approval sheet (manager or owner password and a reason) ---------------- */
var REMOVAL_REASONS = ['Entered by mistake', 'Duplicate record', 'Test or practice data', 'No longer needed', 'Other (write it below)'];
function askRemovalSheet(what, onApproved, onCancel){
  var bosses = State.users.filter(function(u){ return (u.role === 'manager' || u.role === 'owner') && u.active !== false && !u.pending; });
  var me = State.session ? State.session.userId : '', done = false;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Approve removal') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('You are removing') + ': <b>' + esc(what) + '</b>. ' + tr('A manager or the owner must approve this with their own password and a reason. A copy is kept in the archive.') + '</div>' +
    '<div class="field"><label>' + tr('Approved by') + '</label><select id="rmWho">' + bosses.map(function(u){ return '<option value="' + esc(u.id) + '"' + (u.id === me ? ' selected' : '') + '>' + esc(u.name) + ' (' + esc(tr(ROLE_LABELS[u.role] || u.role)) + ')</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label>' + tr('Their password') + '</label><input id="rmPass" type="password" autocomplete="off"></div>' +
    '<div class="field"><label>' + tr('Reason (required)') + '</label><select id="rmWhy">' + REMOVAL_REASONS.map(function(x){ return '<option>' + esc(tr(x)) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label>' + tr('Note') + '</label><input id="rmNote" maxlength="200" placeholder="' + esc(tr('Add detail, needed for Other')) + '"></div><div id="rmErr"></div>' +
    '<div class="actions"><button class="btn btn-danger btn-block" id="rmOk" type="button">' + tr('Remove') + '</button><button class="btn btn-ghost btn-block" id="rmNo" type="button" style="margin-top:8px;">' + tr('Cancel') + '</button></div>');
  var pass = ov.querySelector('#rmPass'), err = ov.querySelector('#rmErr'); pass.focus();
  function cancel(){ if(done) return; done = true; closeModal(); if(onCancel) onCancel(); }
  ov.querySelector('#rmNo').addEventListener('click', cancel);
  function go(){
    var u = bosses.find(function(x){ return x.id === ov.querySelector('#rmWho').value; });
    var why = ov.querySelector('#rmWhy').value, note = ov.querySelector('#rmNote').value.trim();
    var reason = (note ? why + ': ' + note : why).slice(0, 200);
    if(!u || !pass.value) return;
    if(ov.querySelector('#rmWhy').selectedIndex === REMOVAL_REASONS.length - 1 && note.length < 3){ err.innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(tr('Write the reason in the note.')) + '</span></div>'; return; }
    var key = 'approve:' + u.id, lt = authLockText(key);
    if(lt){ err.innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(lt) + '</span></div>'; pass.value = ''; return; }
    pwCheck(pass.value, u.passHash).then(function(ok){
      if(ok){ authOk(key); if(done) return; done = true; closeModal(); onApproved({ id:u.id, name:u.name }, reason); }
      else { var f = authFailed(key, u.name); pass.value = ''; err.innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + esc(f.locked ? authLockText(key) : tr('Incorrect password.')) + '</span></div>'; }
    });
  }
  ov.querySelector('#rmOk').addEventListener('click', go);
  pass.addEventListener('keydown', function(e){ if(e.key === 'Enter') go(); });
}

/** Runs fn only after a manager or owner has typed their password and given a reason. Used by every screen that removes important records. */
function withRemoval(what, fn){
  askRemovalSheet(what, function(ap, reason){
    secWithReason(reason + ' (approved by ' + ap.name + ')', function(){ _remOk++; try{ fn(ap, reason); } finally { _remOk--; } });
    logAudit('delete', 'removal', null, 'Removed ' + what + '. Approved by ' + ap.name + '. Reason: ' + reason);
  }, function(){ toast(tr('Nothing was removed')); });
}
