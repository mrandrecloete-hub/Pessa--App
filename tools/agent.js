/* ============================== PESA AI ASSISTANT (built in agent) ==============================
 * A background helper that lives inside the app. It needs no outside tool to run.
 *  - Starts when the app boots and is called from the half hour check loop (agentTick), plus a short delayed nudge when
 *    sales or till records change (this also fires when the Advanced Pesa Connection brings in new records).
 *  - Offline first: it reads only the records already on this device (State). Whatever it writes goes through the
 *    normal data layer, so offline results wait in the same waiting line as every other change and send when the
 *    connection returns. Nothing here talks to the network unless the owner sets an optional AI wording address.
 *  - Three jobs: Smart Reorder (daily), Risk and Audit Watchdog (every check), Automated Accountant (month end).
 *  - It speaks through Messages as "Pesa AI Assistant" and leaves notes in the Alert centre.
 *  - Only an owner or manager device does the work, and every note has a fixed id for its day, so two devices
 *    never create the same note twice.
 * Notes are signs worth checking, not proof that anyone did anything wrong. */
var AGENT_ID = 'pesa-ai', AGENT_NAME = 'Blaze AI Assistant';
/* messages from Blaze show as Blaze AI Assistant, also the ones kept before the rename (owner, 2026-12-20) */
function msgFromName(m){ return m && m.fromId === 'pesa-ai' ? 'Blaze AI Assistant' : (m ? m.fromName : ''); }
var _agent = { say:0, busy:false, nudge:0, last:0, lastRun:{}, started:false };

function agentOn(){ var s = State.settings || {}; return s.agentOff !== true; }
function agentCanRun(){
  try{ return !!(State.session && isManagerOrOwner() && agentOn() && !isRestricted()); }catch(e){ return false; }
}
function agentReady(){
  var r = State.ready || {};
  return !!(r.products && r.sales && r.settings && r.users && r.tills && r.messages);
}
function agentOnline(){ try{ return navigator.onLine !== false; }catch(e){ return true; } }
function agentHash(str){ var h = 5381, i; for(i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function agentNotesList(){ return Array.isArray(State.agentNotes) ? State.agentNotes : []; }
function agentHas(id){ return agentNotesList().some(function(n){ return n.id === id; }); }

/* Optional wording polish through an address the owner sets (for example their own secure function). The key never
   lives in the app. Off unless State.settings.agentAiUrl is set, and the plain text is always kept if it fails. */
function agentPolish(text){
  var url = (State.settings || {}).agentAiUrl;
  if(!url || !agentOnline() || typeof fetch !== 'function') return Promise.resolve(text);
  return fetch(url, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ task:'rewrite', text:text }) })
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(j){ return (j && typeof j.text === 'string' && j.text.length < 2000) ? j.text : text; })
    .catch(function(){ return text; });
}

/* Writes one note. Same id on the same day means it is only written once. */
function agentNote(id, note){
  if(agentHas(id)) return false;
  var doc = Object.assign({ createdAt:new Date().toISOString(), level:'info', status:'new', by:AGENT_NAME }, note);
  try{ State.agentNotes = [Object.assign({ id:id }, doc)].concat(agentNotesList()); }catch(e){}
  try{ refs.agentNotes.doc(id).set(doc); }catch(e){}
  return true;
}

/* Sends a message as the assistant. to is a staff id or 'all'. */
function agentSay(to, title, body, urgent){
  try{
    var tu = (State.users || []).find(function(u){ return u.id === to; });
    refs.messages.add({ to:to, toName: tu ? tu.name : 'All employees', fromId:AGENT_ID, fromName:AGENT_NAME, kind:'message', urgent:!!urgent,
      title:title, body:body, readBy:{}, createdAt:new Date().toISOString() });
  }catch(e){}
}
function agentOwnerIds(){
  return (State.users || []).filter(function(u){ return u.role === 'owner' && u.active !== false; }).map(function(u){ return u.id; });
}
function agentTellOwner(title, body, urgent){ agentOwnerIds().forEach(function(id){ agentSay(id, title, body, urgent); }); }

/* ---- job 1: Smart Reorder, once a day ---- */
function agentReorder(){
  var day = todayKey(), id = 'reorder-' + day;
  if(agentHas(id)) return;
  var list = reorderSuggestions().slice(0, 60);
  if(!list.length) return;
  var out = list.some(function(r){ return r.stock <= 0; });
  var lines = list.map(function(r){
    return { productId:r.product.id, name:r.product.name, stock:r.stock, qty:r.qty, perDay:Math.round(r.perDay * 100) / 100, daysLeft: r.daysLeft === Infinity ? null : Math.round(r.daysLeft * 10) / 10, supplierId:r.product.supplierId || '' };
  });
  var top = list.slice(0, 3).map(function(r){ return r.product.name; }).join(', ');
  var title = 'Draft reorder list ready: ' + list.length + (list.length === 1 ? ' product' : ' products');
  var body = 'Worked out from the last 30 days of sales. Most urgent: ' + top + '. Open the Reorder list to check the amounts before you order.';
  agentNote(id, { kind:'reorder', level: out ? 'high' : 'med', title:title, body:body, lines:lines, status:'draft', go:'reorder', label:'Open reorder list' });
  agentTellOwner('Reorder draft is ready', body, false);
}

/* ---- job 2: Risk and Audit Watchdog ---- */
function agentRiskFindings(){
  var out = [], now = Date.now(), d1 = now - 86400000, d7 = now - 7 * 86400000, k;
  // repeated till shortages at cash up (last 7 days)
  var short = {};
  (State.tillSessions || []).forEach(function(t){
    if(t.status === 'closed' && t.variance < -0.009 && new Date(t.closedAt || t.openedAt).getTime() >= d7){
      var m = short[t.cashierName || 'Unknown'] || (short[t.cashierName || 'Unknown'] = { n:0, total:0, last:'' }); m.n++; m.total += -t.variance; m.last = t.closedAt || t.openedAt;
    }
  });
  Object.keys(short).forEach(function(c){
    var m = short[c];
    if(m.n >= 2) out.push({ key:'short|' + c + '|' + m.n, level:'high', title:c + ': till short ' + m.n + ' times this week', body:'A total of ' + fmtMoney(m.total) + ' short at cash up. Check the till sessions and talk to ' + c + '.' });
  });
  // many records removed in the last day
  var del = {};
  (State.auditLog || []).forEach(function(a){
    if((a.action === 'delete' || a.action === 'invoice_deleted') && new Date(a.createdAt).getTime() >= d1){ var u = a.userName || 'Unknown'; del[u] = (del[u] || 0) + 1; }
  });
  Object.keys(del).forEach(function(u){
    if(del[u] >= 3) out.push({ key:'del|' + u + '|' + del[u], level:'med', title:u + ' removed ' + del[u] + ' records in one day', body:'Open the Activity log to see what was removed and why.' });
  });
  // alcohol or tobacco marked tax exempt, or sold below cost (last 7 days)
  var byId = {}; (State.products || []).forEach(function(p){ byId[p.id] = p; });
  var ex = [], below = [];
  (State.sales || []).forEach(function(s){
    if(new Date(s.createdAt).getTime() < d7) return;
    dpSaleLines(s).forEach(function(l){
      var it = l.it, p = byId[it.productId] || {}, sin = EL_SIN.test(String(it.name || p.name || ''));
      if(!sin) return;
      var cost = Number(it.cost) || Number(p.costPrice) || 0;
      if((p.taxCategory === 'EXEMPT' || it.taxCategory === 'EXEMPT')) ex.push(it.name || p.name);
      if(cost > 0 && l.qty > 0 && l.net / l.qty < cost - 0.004) below.push(it.name || p.name);
    });
  });
  if(ex.length) out.push({ key:'ex|' + ex.length + '|' + ex[0], level:'high', title:'Alcohol or tobacco sold as tax exempt', body:ex.length + ' sale lines this week, for example ' + ex[0] + '. These are normally charged VAT at the standard rate. Check the product tax category.' });
  tillPeopleFlags(7).forEach(function(f){ out.push(f); });
  if(below.length) out.push({ key:'below|' + below.length + '|' + below[0], level:'high', title:'Alcohol or tobacco sold below cost', body:below.length + ' sale lines this week, for example ' + below[0] + '. Check the selling price and the cost price.' });
  return out;
}
function agentWatchdog(){
  var day = todayKey();
  agentRiskFindings().forEach(function(f){
    var id = 'risk-' + agentHash(f.key) + '-' + day;
    if(agentNote(id, { kind:'risk', level:f.level, title:'Risk warning: ' + f.title, body:f.body, status:'new', go:'risk', label:'Open risk warnings' })){
      agentTellOwner('Risk warning', f.title + '. ' + f.body, f.level === 'high');
      try{ logAudit('other', 'agent', null, 'Pesa AI Assistant raised a risk warning: ' + f.title); }catch(e){}
    }
  });
}

/* ---- job 3: Automated Accountant, the moment a month has finished ---- */
function agentAccountant(){
  if(typeof acctFileMissing !== 'function' || _acctBusy) return;
  var r = State.ready || {};
  if(!(r.accountingPeriods && r.sales && r.expenses && r.products && r.customers && r.settings && r.company && r.wastage && r.suppliers && r.supplierInvoices && r.supplierPayments)) return;
  var now = new Date(), prev = new Date(now.getFullYear(), now.getMonth() - 1, 1), key = periodKeyOf(prev);
  var filed = (State.accountingPeriods || []).some(function(p){ return p.periodKey === key; });
  if(filed) return;
  _acctBusy = true;
  acctFileMissing('agent').then(function(n){
    _acctBusy = false;
    if(n > 0){
      var body = n + (n === 1 ? ' month was' : ' months were') + ' filed with its trial balance, income statement and VAT working figures, each with its verification fingerprint. Open Accountant to review it. Figures are for your records and are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.';
      agentNote('acct-' + key, { kind:'accounts', level:'info', title:'Monthly accounting pack filed', body:body, status:'done', go:'accountant', label:'Open Accountant' });
      agentTellOwner('Monthly accounting pack filed', body, false);
    }
  }, function(){ _acctBusy = false; });
}

/* ---- the loop ---- */
function agentTick(why){
  try{
    if(_agent.busy || !agentCanRun() || !agentReady()) return;
    _agent.busy = true; _agent.last = Date.now();
    try{ agentReorder(); }catch(e){}
    try{ agentWatchdog(); }catch(e){}
    try{ agentAccountant(); }catch(e){}
    _agent.busy = false;
  }catch(e){ _agent.busy = false; }
}
/* called when sales or tills change (including records arriving live from the connection); waits a moment so a burst runs once */
function agentNudge(){
  if(_agent.nudge || !agentCanRun()) return;
  _agent.nudge = setTimeout(function(){ _agent.nudge = 0; if(Date.now() - _agent.last > 60000) agentTick('nudge'); }, 20000);
}
function agentStart(){
  if(_agent.started) return; _agent.started = true;
  try{ window.addEventListener('online', function(){ setTimeout(function(){ agentTick('online'); }, 4000); }); }catch(e){}
  setTimeout(function(){ agentTick('boot'); }, 30000);
}
/* the notes shown in the Alert centre (newest first, last 10 days, not dismissed) */
function agentAlerts(){
  try{
    if(!agentOn() || !(State.session && isManagerOrOwner())) return [];
    var since = Date.now() - 10 * 86400000;
    var seenReorder = false;
    return agentNotesList().filter(function(n){
      if(n.status === 'dismissed' || n.status === 'done' || new Date(n.createdAt).getTime() < since) return false;
      if(n.kind === 'reorder'){ if(seenReorder) return false; seenReorder = true; }
      return true;
    }).slice(0, 12).map(function(n){
      return { id:'agent-' + n.id, level:n.level || 'info', title:n.title, body:n.body, go:n.go, label:n.label };
    });
  }catch(e){ return []; }
}
/* ---- pictures ---- */
var AGENT_ICON = 'assets/ui-agent-icon.webp';
var AGENT_ROBOT = 'assets/ui-agent-robot.webp';
ICON3D.agent = AGENT_ICON; ICON3D_KEY.agent = 'agent';

/*MS365:START (generated by tools/embed_block.py from tools/ms365.js, edit that file instead)*/
/* ================================ MICROSOFT 365 (owner, 2027-01-01) ================================
 * "Build Microsoft on through Pesa. They will be diverted to the page." Pesa makes the file, email or date, and the person is taken to
 * the free Microsoft web app with it. Nothing is connected: no Microsoft key, no sign in inside Pesa, and nothing leaves until the person
 * taps. A file cannot be pushed into Word on the web by a link, so it is saved first (or written to the shop's OneDrive folder on a
 * computer, or shared to the app on a phone) and the steps are shown. Pesa is not made by Microsoft and uses no Microsoft logos. */
var MS_APPS = [
  ['word', 'Word', 'W', '#2B5797', 'https://word.cloud.microsoft/'], ['excel', 'Excel', 'X', '#1E6E42', 'https://excel.cloud.microsoft/'],
  ['powerpoint', 'PowerPoint', 'P', '#B7472A', 'https://powerpoint.cloud.microsoft/'], ['outlook', 'Outlook', 'O', '#0F6CBD', 'https://outlook.live.com/mail/0/?nlp=1', 'https://outlook.office.com/mail/'],
  ['onedrive', 'OneDrive', 'D', '#1173B8', 'https://onedrive.live.com/login/', 'https://www.office.com/launch/onedrive'], ['teams', 'Teams', 'T', '#5B5FC7', 'https://teams.live.com/', 'https://teams.microsoft.com/'],
  ['todo', 'To Do', '✓', '#3A6EA5', 'https://to-do.office.com/tasks/'], ['onenote', 'OneNote', 'N', '#7B3A96', 'https://onenote.cloud.microsoft/'], ['forms', 'Forms', 'F', '#0B7A75', 'https://forms.cloud.microsoft/']
];
function msWork(){ try{ return localStorage.getItem('pesa_ms_acct') === 'work'; }catch(e){ return false; } }
function msApp(k){ return MS_APPS.find(function(a){ return a[0] === k; }); }
function msUrl(k){ var a = msApp(k); return a ? (msWork() && a[5] ? a[5] : a[4]) : ''; }
function msSignUrl(){ return msWork() ? 'https://login.microsoftonline.com/' : 'https://login.live.com/'; }
function msOutlookHost(){ return msWork() ? 'https://outlook.office.com' : 'https://outlook.live.com'; }
function msMailUrl(to, subject, body){ return msOutlookHost() + (msWork() ? '/mail' : '/mail/0') + '/deeplink/compose?to=' + encodeURIComponent(String(to || '').trim()) + '&subject=' + encodeURIComponent(String(subject || '').slice(0, 200)) + '&body=' + encodeURIComponent(String(body || '').slice(0, 1200)); }
function msNextDay(k){ var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + 1); return todayKey(d); }
function msCalUrl(title, day, body){ return msOutlookHost() + '/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&subject=' + encodeURIComponent(String(title || '').slice(0, 200)) + '&startdt=' + day + '&enddt=' + msNextDay(day) + '&allday=true&body=' + encodeURIComponent(String(body || '').slice(0, 800)); }

/* ---- the shop's OneDrive folder on a computer: Word and Excel files go straight in, and OneDrive sends them to the cloud ---- */
var MsFolder = (function(){
  var DB = 'pesa_msfolder_v1', ST = 'h';
  function supported(){ return typeof window.showDirectoryPicker === 'function' && !!window.indexedDB; }
  function run(mode, fn){ return new Promise(function(res){ try{ var r = indexedDB.open(DB, 1); r.onupgradeneeded = function(){ r.result.createObjectStore(ST); }; r.onerror = function(){ res(null); }; r.onsuccess = function(){ var db = r.result, q = fn(db.transaction(ST, mode).objectStore(ST)); q.onsuccess = function(){ res(q.result || null); db.close(); }; q.onerror = function(){ res(null); db.close(); }; }; }catch(e){ res(null); } }); }
  function get(){ return supported() ? run('readonly', function(s){ return s.get(WS.id); }) : Promise.resolve(null); }
  async function choose(){ try{ var h = await window.showDirectoryPicker({ mode:'readwrite' }); await run('readwrite', function(s){ return s.put(h, WS.id); }); return h; }catch(e){ return null; } }
  function forget(){ return run('readwrite', function(s){ return s.delete(WS.id); }); }
  async function write(name, blob){
    var h = await get(); if(!h) return null;
    try{
      var o = { mode:'readwrite' }; if((await h.queryPermission(o)) !== 'granted' && (await h.requestPermission(o)) !== 'granted') return null;
      var fh = await h.getFileHandle(name, { create:true }), w = await fh.createWritable(); await w.write(blob); await w.close(); return h.name || 'OneDrive';
    }catch(e){ return null; }
  }
  return { supported:supported, get:get, choose:choose, forget:forget, write:write };
})();

/* ---- what can be opened in Word or Excel ---- */
function msInvoices(){ return (State.invoices || []).filter(function(r){ return r && r.number && (r.items || []).length; }).sort(function(a, b){ return String(b.createdAt || b.dateStr || '') < String(a.createdAt || a.dateStr || '') ? -1 : 1; }); }
function msDocs(){
  var out = [['report', tr('Sales report, this month'), 'docx xlsx'], ['lastreport', tr('Sales report, last month'), 'docx xlsx'], ['stock', tr('Stock list'), 'xlsx'], ['owes', tr('Customers who owe'), 'xlsx'], ['expenses', tr('Expenses, this month'), 'xlsx'], ['prices', tr('Price list'), 'docx xlsx']];
  msInvoices().slice(0, 40).forEach(function(r){ out.push(['inv:' + r.id, tr(r.type === 'receipt' ? 'Receipt' : 'Invoice') + ' ' + r.number + (r.billToName ? ', ' + r.billToName : ''), 'docx xlsx']); });
  return out;
}
function msMonth(back){ var n = new Date(); return { from:new Date(n.getFullYear(), n.getMonth() - back, 1), to:new Date(n.getFullYear(), n.getMonth() - back + 1, 1) }; }
function msList(title, cols, rows, text){
  var info = [['Business', btShop()], ['Date', fmtDateNice(new Date())]];
  return acctXlsxBlocks(title, info, cols.map(function(c, i){ return { label:c, align:text.indexOf(i) > -1 ? 'left' : 'right' }; }), rows, [], []);
}
/** Makes the file: { name, blob } or { why }. */
async function msMake(key, fmt){
  var n2 = function(v){ return (Number(v) || 0).toFixed(2); }, day = todayKey(), R, rows;
  if(key === 'stock' || key === 'owes' || key === 'expenses'){
    if(key === 'stock'){
      rows = (State.products || []).filter(function(p){ return p && p.name && p.active !== false && !p.archived; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }).map(function(p){ var q = Number(p.stockQty) || 0; return [p.name, p.barcode || '', p.category || '', String(q), n2(p.costPrice), n2(p.sellPrice), n2(q * (Number(p.costPrice) || 0))]; });
      R = ['Stock list', ['Product', 'Barcode', 'Category', 'In stock', 'Cost', 'Price', 'Stock value at cost'], [0, 1, 2], 'stock-list-' + day];
    } else if(key === 'owes'){
      rows = (State.customers || []).filter(function(c){ return Number(c.balance) > 0; }).sort(function(a, b){ return b.balance - a.balance; }).map(function(c){ return [c.name || '', c.phone || '', c.email || '', n2(c.balance)]; });
      R = ['Customers who owe', ['Customer', 'Phone', 'Email', 'Amount owed'], [0, 1, 2], 'customers-who-owe-' + day];
    } else {
      var M = msMonth(0);
      rows = (State.expenses || []).filter(function(e){ var t = new Date(e.createdAt); return t >= M.from && t < M.to; }).sort(function(a, b){ return a.createdAt < b.createdAt ? -1 : 1; }).map(function(e){ return [todayKey(new Date(e.createdAt)), tr(e.category || 'Other'), e.note || '', n2(e.amount)]; });
      R = ['Expenses, this month', ['Date', 'Category', 'Note', 'Amount'], [0, 1, 2], 'expenses-' + day.slice(0, 7)];
    }
    if(!rows.length) return { why:tr('There is nothing in this list yet.') };
    return { name:R[3] + '.xlsx', blob:await xpXlsx(msList(R[0], R[1], rows, R[2]), tr(R[0])) };
  }
  if(!(await ensureJsPDF())) return { why:tr('Couldn’t load the PDF engine. Check your connection and try again') };
  var doc = null, base = '';
  if(key === 'report' || key === 'lastreport'){ var P = msMonth(key === 'report' ? 0 : 1); base = 'sales-report-' + todayKey(P.from).slice(0, 7); doc = buildReportPdf(P.from, P.to, P.from.toLocaleDateString(uiLocale(), { month:'long', year:'numeric' })); }
  else if(key === 'prices'){ if(!stPriceRows().length) return { why:tr('There is nothing in this list yet.') }; base = 'price-list-' + day; doc = buildPriceListPdf(); }
  else if(key.indexOf('inv:') === 0){
    var r = (State.invoices || []).find(function(x){ return x.id === key.slice(4); }); if(!r) return { why:tr('That document was not found.') };
    base = (r.type || 'invoice') + '-' + String(r.number).replace(/[^A-Za-z0-9_-]+/g, '-'); doc = r.type === 'receipt' ? buildReceiptPdf(r) : buildInvoicePdf(r);
  }
  if(!doc || !doc.__cap) return { why:tr('Couldn’t make that format. Try PDF instead.') };
  return { name:base + '.' + fmt, blob:await xpBlob(doc, fmt, base + '.pdf') };
}

/* ---- the page ---- */
function msA(url, text, id, cls){ return '<a class="btn ' + (cls || 'btn-primary') + ' btn-block ms-a"' + (id ? ' id="' + id + '"' : '') + ' target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' + esc(text) + '</a>'; }
function msDueList(){ var t = todayKey(); return (State.invoices || []).filter(function(i){ return sdInvOpen(i) && String(i.dueDateStr || '').slice(0, 10) >= t; }).sort(function(a, b){ return a.dueDateStr < b.dueDateStr ? -1 : 1; }).slice(0, 30); }
function msDueText(i){ return tr('Invoice due') + ' ' + (i.number || '') + (i.billToName ? ', ' + i.billToName : ''); }
function msIcs(list){
  var e = function(s){ return String(s || '').replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n'); }, d = function(k){ return k.replace(/-/g, ''); };
  var fold = function(l){ var o = ''; while(l.length > 60){ o += l.slice(0, 60) + '\r\n '; l = l.slice(60); } return o + l; }, now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  return Array.prototype.concat.apply(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pesa//Due dates//EN', 'CALSCALE:GREGORIAN'], list.map(function(i){
    var k = String(i.dueDateStr).slice(0, 10);
    return ['BEGIN:VEVENT', 'UID:' + e(i.id || i.number) + '@pesa', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + d(k), 'DTEND;VALUE=DATE:' + d(msNextDay(k)), fold('SUMMARY:' + e(msDueText(i) + ' ' + fmtMoney(Number(i.total) || 0))), 'END:VEVENT'];
  })).concat(['END:VCALENDAR', '']).join('\r\n');
}
function msCss(){
  if(document.getElementById('pchartMsCss')) return; var c = document.createElement('style'); c.id = 'pchartMsCss';
  c.textContent = '.pchart-ms{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px;margin:8px 0 14px;}.pchart-ms a{display:flex;flex-direction:column;align-items:center;gap:7px;padding:12px 4px;border:1px solid var(--border);border-radius:14px;background:var(--surface);color:var(--text);text-decoration:none;font-size:13px;font-weight:600;min-height:44px;}' +
    '.pchart-ms a:focus-visible{outline:3px solid #C9A227;}.pchart-msi{width:42px;height:42px;border-radius:11px;display:flex;align-items:center;justify-content:center;color:#fff !important;font-size:21px;font-weight:800;}' +
    '.ms-a{display:flex !important;align-items:center;justify-content:center;text-decoration:none;text-align:center;}.ms-step{margin:10px 0 4px;padding-left:20px;line-height:1.6;font-size:14px;}.ms-out{border:1px solid var(--border);border-radius:14px;padding:12px;margin:12px 0;}.ms-two{display:flex;gap:10px;flex-wrap:wrap;}.ms-two>*{flex:1 1 140px;}' +
    '.ms-bar{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));max-width:460px;margin:0 auto;z-index:100000;background:#0B3B2C;color:#fff;border-radius:14px;padding:10px 12px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.3);font-size:14px;}.ms-bar span{flex:1;min-width:0;}.ms-bar a{background:#F2C25A !important;color:#1B1B1B !important;border-radius:10px;padding:10px 12px;font-weight:700;text-decoration:none;white-space:nowrap;}.ms-bar button{background:none;border:0;color:#fff !important;font-size:20px;min-width:40px;min-height:40px;}';
  document.head.appendChild(c);
}
function msResult(out, r, fmt){
  var app = fmt === 'docx' ? 'word' : 'excel', nm = msApp(app)[1], file = null, can = false;
  try{ file = new File([r.blob], r.name, { type:r.blob.type || 'application/octet-stream' }); can = !bkIsComputer() && !!(navigator.canShare && navigator.canShare({ files:[file] })); }catch(e){}
  out.className = 'ms-out'; out.innerHTML = '<b>' + esc(tr(r.folder ? 'Saved in your OneDrive folder' : 'The file is saved')) + '</b><div style="font-size:13px;color:var(--text-muted);margin:4px 0 8px;word-break:break-word;">' + esc((r.folder ? r.folder + ' / ' : '') + r.name) + '</div>' +
    (can ? '<button class="btn btn-accent btn-block" type="button" id="msShare" style="margin-bottom:8px;">' + esc(tr('Send to the {0} or OneDrive app').replace('{0}', nm)) + '</button>' : '') +
    msA(msUrl(r.folder ? 'onedrive' : app), tr('Go to {0} now').replace('{0}', r.folder ? 'OneDrive' : nm), 'msGo') +
    '<ol class="ms-step">' + (r.folder ? ['Sign in with the same Microsoft account.', 'Open the file there. It can take a minute to appear.'] : ['Sign in with your Microsoft account.', 'Tap Upload, or Upload a file.', 'Choose the file above from your Downloads.']).map(function(s){ return '<li>' + esc(tr(s)) + '</li>'; }).join('') + '</ol>';
  var b = out.querySelector('#msShare'); if(b) b.addEventListener('click', function(){ navigator.share({ files:[file], title:r.name }).catch(function(e){ if(e && e.name !== 'AbortError') toast(tr('Sharing did not work. Use the other button.')); }); });
  try{ out.scrollIntoView({ block:'nearest', behavior:'smooth' }); }catch(e){}
}
async function msRun(ov, key, fmt){
  var out = ov.querySelector('#msOut'); if(!out || out.__busy) return; out.__busy = true; out.className = 'ms-out'; out.textContent = tr('Making the file…');
  var r; try{ r = await msMake(key, fmt); }catch(e){ r = { why:tr('Couldn’t make that format. Try PDF instead.') }; }
  out.__busy = false; if(!ov.isConnected) return;
  if(!r.blob){ out.textContent = r.why; return; }
  r.folder = await MsFolder.write(r.name, r.blob);
  if(!r.folder && !(await saveBlobFile(r.name, r.blob))){ out.textContent = tr('Couldn’t save the file, try again'); return; }
  try{ logAudit('export', 'document', r.name, 'Made for Microsoft ' + (fmt === 'docx' ? 'Word' : 'Excel')); }catch(e){}
  msResult(out, r, fmt);
}
function openMicrosoftSheet(go){
  if(!isManagerOrOwner()){ toast(tr('Only owners and managers can open this page.')); return; }
  msCss(); go = String(go || '');
  var docs = msDocs(), due = msDueList(), cust = (State.customers || []).filter(function(c){ return looksLikeEmail(c.email); }), app = go.indexOf('app:') === 0 ? msApp(go.slice(4)) : null;
  var sec = function(t){ return '<div class="section-title">' + esc(tr(t)) + '</div>'; };
  var ov = openSheet(stHead('Microsoft', '365', 'Make it in Pesa, then open it in the free Microsoft apps', 'bolt') +
    (app ? '<div class="ms-out">' + msA(msUrl(app[0]), tr('Go to {0} now').replace('{0}', app[1]), 'msAppGo') + '</div>' : '') +
    '<div class="banner" style="display:block;">' + esc(tr('The Microsoft pages open beside Pesa. Pesa sends nothing to Microsoft by itself: only the email or date you tap goes there, and you choose which files to upload.')) + '</div>' +
    sec('Your Microsoft account') +
    '<div class="field"><label for="msAcct">' + esc(tr('Kind of account')) + '</label><select id="msAcct"><option value="free">' + esc(tr('Free personal account')) + '</option><option value="work"' + (msWork() ? ' selected' : '') + '>' + esc(tr('Work or school account')) + '</option></select></div>' +
    '<div class="ms-two">' + msA(msSignUrl(), tr('Sign in to Microsoft'), 'msSign', 'btn-ghost') + msA('https://signup.live.com/', tr('Create a free account'), 'msJoin', 'btn-ghost') + '</div>' +
    '<div class="sub" style="font-size:13px;color:var(--text-muted);margin:6px 0 12px;">' + esc(tr('Sign in first. Without it, Outlook opens without your text or date.')) + '</div>' +
    sec('Open a document in Word or Excel') +
    '<div class="field"><label for="msDoc">' + esc(tr('Document')) + '</label><select id="msDoc">' + docs.map(function(d){ return '<option value="' + esc(d[0]) + '">' + esc(d[1]) + '</option>'; }).join('') + '</select></div>' +
    '<div class="ms-two"><button class="btn btn-primary" id="msWord" type="button">' + esc(tr('Open in Word')) + '</button><button class="btn btn-primary" id="msExcel" type="button">' + esc(tr('Open in Excel')) + '</button></div><div id="msOut" aria-live="polite"></div><div id="msFold" style="margin:10px 0 14px;"></div>' +
    sec('Write an Outlook email') +
    '<div class="field"><label for="msTo">' + esc(tr('To')) + '</label><input id="msTo" type="email" list="msToL" autocomplete="off" placeholder="name@mail.com"><datalist id="msToL">' + cust.slice(0, 300).map(function(c){ return '<option value="' + esc(c.email) + '">' + esc(c.name || '') + '</option>'; }).join('') + '</datalist></div>' +
    '<div class="field"><label for="msSub">' + esc(tr('Subject')) + '</label><input id="msSub" maxlength="200"></div><div class="field"><label for="msBody">' + esc(tr('Message')) + '</label><textarea id="msBody" rows="4" maxlength="1200"></textarea></div>' + msA(msMailUrl('', '', ''), tr('Open in Outlook'), 'msMail') +
    '<div class="sub" style="font-size:13px;color:var(--text-muted);margin:6px 0 14px;">' + esc(tr('You read it and send it in Outlook. A link cannot attach a file: to send an invoice with its PDF, use Email on the invoice itself.')) + '</div>' +
    sec('Put a date in the Outlook calendar') +
    '<div class="ms-two"><div class="field"><label for="msEvT">' + esc(tr('What is it')) + '</label><input id="msEvT" maxlength="200"></div><div class="field"><label for="msEvD">' + esc(tr('Date')) + '</label><input id="msEvD" type="date" value="' + todayKey() + '"></div></div>' + msA(msCalUrl('', todayKey(), ''), tr('Add to the Outlook calendar'), 'msCal') +
    (due.length ? '<div class="rowlist" style="margin-top:12px;" id="msDue">' + due.map(function(i, n){ return '<div class="row"><div class="main"><div class="title">' + esc(msDueText(i)) + '</div><div class="sub">' + esc(fmtDateNice(new Date(String(i.dueDateStr).slice(0, 10) + 'T12:00:00')) + ', ' + fmtMoney(Number(i.total) || 0)) + '</div></div><div class="trail"><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" data-msdue="' + n + '" aria-label="' + esc(tr('Add to the Outlook calendar') + ': ' + msDueText(i)) + '" href="#">' + esc(tr('Add')) + '</a></div></div>'; }).join('') + '</div><div class="actions"><button class="btn btn-ghost btn-block" id="msIcs" type="button">' + esc(tr('Save all due dates as a calendar file')) + '</button></div>'
      : '<div class="sub" style="font-size:13px;color:var(--text-muted);margin:8px 0;">' + esc(tr('Unpaid invoices with a due date show here.')) + '</div>') +
    sec('Microsoft apps') + '<div class="pchart-ms" id="msApps"></div>' +
    '<div class="sub" style="font-size:12.5px;color:var(--text-muted);margin:4px 0 12px;">' + esc(tr('Word, Excel, Outlook and the other names belong to Microsoft. Pesa is not made by Microsoft. What is free is decided by Microsoft and can change.')) + '</div>' + smartBackBtn());
  stMarkSheet(ov); wireSmartBack(ov);
  var g = function(id){ return ov.querySelector('#' + id); };
  function links(){
    g('msSign').href = msSignUrl(); if(g('msAppGo')) g('msAppGo').href = msUrl(app[0]);
    g('msMail').href = msMailUrl(g('msTo').value, g('msSub').value, g('msBody').value); g('msCal').href = msCalUrl(g('msEvT').value || tr('Reminder'), g('msEvD').value || todayKey(), btShop());
    ov.querySelectorAll('[data-msdue]').forEach(function(a){ var i = due[+a.getAttribute('data-msdue')]; a.href = msCalUrl(msDueText(i), String(i.dueDateStr).slice(0, 10), fmtMoney(Number(i.total) || 0) + ', ' + btShop()); });
    g('msApps').innerHTML = MS_APPS.map(function(a){ return '<a target="_blank" rel="noopener noreferrer" data-msapp="' + a[0] + '" href="' + esc(msUrl(a[0])) + '"><span class="pchart-msi" aria-hidden="true" style="background:' + a[3] + ' !important;">' + a[2] + '</span>' + a[1] + '</a>'; }).join('');
  }
  function kinds(){ var d = docs.find(function(x){ return x[0] === g('msDoc').value; }) || docs[0]; g('msWord').disabled = d[2].indexOf('docx') < 0; g('msWord').textContent = tr(g('msWord').disabled ? 'This list opens in Excel' : 'Open in Word'); }
  async function folder(){
    var box = g('msFold'); if(!box) return; if(!MsFolder.supported()){ box.innerHTML = ''; return; }
    var h = await MsFolder.get(); if(!box.isConnected) return;
    box.innerHTML = '<div class="sub" style="font-size:13px;color:var(--text-muted);margin-bottom:6px;">' + esc(h ? tr('Files go straight into this folder') + ': ' + h.name : tr('OneDrive on this computer? Choose its folder once, and Pesa saves these files there by itself.')) + '</div><button class="btn btn-ghost" type="button" id="msPick">' + esc(tr(h ? 'Stop using this folder' : 'Choose my OneDrive folder')) + '</button>';
    box.querySelector('#msPick').addEventListener('click', async function(){ if(h) await MsFolder.forget(); else await MsFolder.choose(); folder(); });
  }
  g('msAcct').addEventListener('change', function(){ try{ localStorage.setItem('pesa_ms_acct', this.value); }catch(e){} links(); });
  ['msTo', 'msSub', 'msBody', 'msEvT', 'msEvD'].forEach(function(id){ g(id).addEventListener('input', links); });
  g('msTo').addEventListener('change', function(){
    var v = this.value.trim().toLowerCase(), c = cust.find(function(x){ return String(x.email).toLowerCase() === v; }); if(!c || g('msBody').value) return;
    g('msSub').value = btShop(); g('msBody').value = Number(c.balance) > 0 ? btReminderText(c, 0) : 'Hello ' + (c.name || '') + ',\n\n\n' + btShop(); links();
  });
  g('msDoc').addEventListener('change', kinds); g('msWord').addEventListener('click', function(){ msRun(ov, g('msDoc').value, 'docx'); }); g('msExcel').addEventListener('click', function(){ msRun(ov, g('msDoc').value, 'xlsx'); });
  if(g('msIcs')) g('msIcs').addEventListener('click', function(){ saveBlobFile('due-dates.ics', new Blob([msIcs(due)], { type:'text/calendar;charset=utf-8' })).then(function(ok){ if(ok) toast(tr('Saved. In Outlook, open Calendar, Add calendar, Upload from file.')); }); });
  links(); kinds(); folder();
  var m = go.match(/^doc:(.+):(docx|xlsx)$/);
  if(m && docs.some(function(d){ return d[0] === m[1]; })){ g('msDoc').value = m[1]; kinds(); msRun(ov, m[1], m[2]); }
  else if(go === 'mail' || go === 'cal') setTimeout(function(){ try{ var el = g(go === 'mail' ? 'msTo' : 'msEvT'); el.scrollIntoView({ block:'center' }); el.focus(); }catch(e){} }, 120);
  return ov;
}
/* After any Word or Excel download anywhere in Pesa: one tap to the Microsoft app. It goes away by itself. */
function msAfterSave(fmt){
  if(fmt !== 'docx' && fmt !== 'xlsx') return; msCss(); var old = document.querySelector('.ms-bar'); if(old) old.remove();
  var a = msApp(fmt === 'docx' ? 'word' : 'excel'), b = document.createElement('div'); b.className = 'ms-bar'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>' + esc(tr('Saved. Open it in {0}?').replace('{0}', a[1])) + '</span><a target="_blank" rel="noopener noreferrer" href="' + esc(msUrl(a[0])) + '">' + esc(tr('Go to {0}').replace('{0}', a[1])) + '</a><button type="button" aria-label="' + esc(tr('Close')) + '">&times;</button>';
  var end = function(){ b.remove(); }; b.querySelector('a').addEventListener('click', function(){ setTimeout(end, 50); }); b.querySelector('button').addEventListener('click', end); document.body.appendChild(b); setTimeout(end, 12000);
}
/* ---- Blaze: "open Excel", "put the stock list in Excel", "open my last invoice in Word" ---- */
function ms365Parse(text){
  var q = String(text || '').toLowerCase().replace(/[?!.]+$/, '').replace(/^(?:please|blaze|can you|could you)[\s,]+/g, '').trim(), m;
  if((m = q.match(/^(?:open|go to|launch|start|take me to)\s+(?:my |the )?(?:ms |microsoft )?(word|excel|powerpoint|power point|outlook|onedrive|one drive|microsoft teams|ms teams|teams|to ?do|onenote|one note|forms)(?: online| app| page| website)?$/))){
    if(/^(teams|forms|to ?do)$/.test(m[1]) && !/microsoft|ms /.test(q)) return null;
    var k = m[1].replace(/microsoft |ms /, '').replace(/\s/g, ''), a = msApp(k); if(a) return { text:'Opening the Microsoft page. Tap Go to ' + a[1] + ' now.', page:'ms365:app:' + k, open:true };
  }
  if(/^(?:open|put|show|send|make|save|export|get|give me|take)\b/.test(q) && (m = q.match(/\b(?:in|into|to|as|with)\s+(?:an? |my )?(?:ms |microsoft )?(word|excel)(?: file| document| sheet)?$/))){
    var fmt = m[1] === 'word' ? 'docx' : 'xlsx', key = '', name = '', inv, num = (text.match(/\b[A-Z]{2,5}-[A-Z0-9-]*\d+\b/i) || [])[0];
    if(num){ inv = msInvoices().find(function(r){ return String(r.number).toLowerCase() === num.toLowerCase(); }); if(!inv) return { text:'I could not find ' + num + '.', page:'ms365', label:'Open Microsoft 365' }; }
    else if(/\b(invoice|receipt)\b/.test(q) && /\b(last|latest|newest)\b/.test(q)) inv = msInvoices().find(function(r){ return /receipt/.test(q) ? r.type === 'receipt' : r.type !== 'receipt'; });
    if(inv){ key = 'inv:' + inv.id; name = inv.number; }
    else if(/\bprice ?list\b|\bprices\b/.test(q)){ key = 'prices'; name = 'the price list'; }
    else if(/\b(stock|products?|inventory)\b/.test(q)){ key = 'stock'; name = 'the stock list'; fmt = 'xlsx'; }
    else if(/\b(owe|owes|owing|debtors?)\b/.test(q)){ key = 'owes'; name = 'the customers who owe'; fmt = 'xlsx'; }
    else if(/\bexpenses?\b/.test(q)){ key = 'expenses'; name = 'the expenses'; fmt = 'xlsx'; }
    else if(/\b(sales|month(?:ly)?)\b.*\breport\b|\breport\b.*\bmonth\b/.test(q)){ key = /\blast month/.test(q) ? 'lastreport' : 'report'; name = 'the sales report'; }
    if(key) return { text:'Making ' + name + ' for ' + (fmt === 'docx' ? 'Word' : 'Excel') + '. Then tap Go to ' + (fmt === 'docx' ? 'Word' : 'Excel') + ' now.', page:'ms365:doc:' + key + ':' + fmt, open:true };
  }
  if(/\boutlook\b/.test(q) && /^(?:write|send|make|create|compose|open|add|put|new)\b/.test(q)){
    if(/\b(calendar|date|event|appointment)\b/.test(q)) return { text:'Opening the Outlook calendar part of the Microsoft page.', page:'ms365:cal', open:true };
    if(/\b(e?mail|message)\b/.test(q)) return { text:'Opening the Outlook email part of the Microsoft page.', page:'ms365:mail', open:true };
  }
  return null;
}
/*MS365:END*/
/* ---- understanding what the owner asks, and doing it ----
 * Plain rules, no outside service. Questions are answered by Pesa Brain, pages are opened, and changes (an expense, a
 * product, stock, a price, a message, a month end) are shown first and only done after the owner taps Confirm.
 * Removing records is never done here: it needs a manager or owner password and a reason on the page itself. */
var AGENT_PAGES = [
  [/\bmicrosoft\b|\boffice 365\b|\bm365\b/, 'ms365', 'Microsoft 365'],
  [/point of sale|\bpos\b/, 'terminal', 'Point of sale'], [/\bhr\b|human resource|leave and attendance/, 'dept-hr', 'HR department'], [/finance/, 'dept-fin', 'Finance and Accounting'],
  [/pay for pesa/, 'pay', 'Pay for Pesa'], [/pesa ad\b/, 'pesaad', 'Pesa Ad'], [/set ?up guide/, 'setup', 'Setup guide'],
  [/security/, 'security', 'Security'], [/activity log|audit/, 'audit', 'Activity log'], [/forensi/, 'forensic', 'Forensics'], [/licen[cs]e/, 'licence', 'Licence'], [/voucher/, 'vouchers', 'Vouchers'], [/text size|display/, 'display', 'Text size'], [/search help/, 'helpsearch', 'Search help'],
  [/stock take|stocktake|count stock/, 'stocktake', 'Stock take'], [/purchase order/, 'pos', 'Purchase orders'], [/supplier/, 'suppliers', 'Suppliers'],
  [/trial balance|accountant|accounting|bookkeeping|books\b|ledger/, 'accountant', 'Accountant'], [/\bvat\b/, 'vat', 'VAT'],
  [/branch/, 'branches', 'Branches'], [/wastage|shrinkage/, 'wastage', 'Wastage'], [/reconcil/, 'tab-reconcile', 'Reconciliation'],
  [/employee|staff|team/, 'tab-team', 'Employee tracking'], [/invoice/, 'tab-invoices', 'Invoices'], [/expense/, 'tab-expenses', 'Expenses'],
  [/\btill\b|cash up/, 'tab-till', 'Till'], [/credit|debtor|customer/, 'tab-credit', 'Credit'], [/report/, 'tab-reports', 'Reports'],
  [/insight/, 'insights', 'Sales insights'], [/business tools|import|labels/, 'bizhub', 'Business tools'], [/smart tools/, 'smart', 'Pesa Smart Tools'],
  [/message|inbox|chat/, 'inbox', 'Messages'], [/setting/, 'settings', 'Settings'], [/training/, 'training', 'Training'],
  [/privacy|legal/, 'legal', 'Legal and privacy'], [/\babout\b/, 'about', 'About Pesa'], [/dashboard|home/, 'tab-dashboard', 'Dashboard'],
  [/\bstock\b|inventory|product/, 'tab-stock', 'Stock'], [/\bsell\b|checkout|new sale/, 'tab-sell', 'Sell']
];
function agentFindProduct(text){
  var q = String(text || '').toLowerCase(), best = null;
  (State.products || []).forEach(function(p){
    var n = String(p.name || '').toLowerCase(); if(!n) return;
    if(q.indexOf(n) > -1 && (!best || n.length > best.name.length)) best = p;
  });
  return best;
}
function agentFindUser(text){
  var q = String(text || '').toLowerCase(), best = null;
  (State.users || []).forEach(function(u){
    var n = String(u.name || '').toLowerCase(); if(!n || u.active === false) return;
    var first = n.split(' ')[0];
    if(new RegExp('\\b' + first.replace(/[^a-z0-9]/g, '') + '\\b').test(q) && (!best || first.length > best.first.length)) best = { u:u, first:first };
  });
  return best ? best.u : null;
}
function agentNum(s){ var m = String(s || '').match(/(\d+(?:[.,]\d+)?)/); return m ? parseFloat(m[1].replace(',', '.')) : NaN; }
function agentMoneyAfter(q, words){ var m = q.match(new RegExp('(?:' + words + ')\\s*(?:of|is|at|to|for|=)?\\s*n?\\$?\\s*(\\d+(?:[.,]\\d+)?)')); return m ? parseFloat(m[1].replace(',', '.')) : NaN; }

/* "Draft a greeting message": Blaze writes it and puts it in the message form. The owner reads it and taps Send. */
function agentDraftMessage(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, ''), q = t.toLowerCase();
  if(!/^(?:(?:please|blaze|can you|could you|i want you to)[\s,]+)*(?:dra[a-z]{0,3}|write|compose|create|prepare|type|make)\b/.test(q)) return null;
  if(!/\b(message|greeting|instruction)\b/.test(q) || /\b(customers?|clients?|suppliers?|debtors?|owes?|whatsapp|sms|email|post|reminder|birthday)\b/.test(q)) return null;
  var tm = t.match(/\b(?:saying(?: that)?|that says|to say|about|telling (?:them|him|her)(?: to| that)?)\s+(.+)$/i), topic = tm ? tm[1].trim() : '';
  var head = (tm ? t.slice(0, tm.index) : t).toLowerCase(), who = null, team = /\b(team|staff|employees|everyone)\b/.test(head);
  var nm = head.match(/\b(?:to|for)\s+([a-z]+)\b/); if(nm && !/^(the|my|all|team|staff|employees|everyone|me|us|a|an)$/.test(nm[1])){ who = agentFindUser(nm[1]); if(!who) return null; }
  var open = !!document.getElementById('cmBody'), greet = /\b(greeting|good (morning|afternoon|evening|day)|hello)\b/.test(head);
  if(!open && !who && !team && topic && !greet) return null;   // general writing keeps its own page
  if(!greet && !topic) return { text:'What should the message say? For example: write a message to the team saying please count the bread before closing.' };
  var h = new Date().getHours(), hello = 'Good ' + (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening') + ' ' + (who ? String(who.name).split(' ')[0] : 'team') + '.';
  var cap = topic ? topic.charAt(0).toUpperCase() + topic.slice(1).replace(/\.$/, '') + '.' : 'I hope you are well. Thank you for your good work, and have a great day.';
  var body = hello + ' ' + cap + '\n\n' + senderIdentity().name;
  if(!open) openComposeMessageSheet(who ? who.id : 'all');
  var box = document.getElementById('cmBody'); if(!box) return null;
  box.value = body; box.dispatchEvent(new Event('input', { bubbles:true }));
  var sel = document.getElementById('cmTo'); if(sel && (who || team)) sel.value = who ? who.id : 'all';
  if(/\binstruction\b/.test(head)){ var ib = document.querySelector('[data-cmk="instruction"]'); if(ib) ib.click(); }
  toast(tr('Blaze wrote your message. Check it, then tap Send.'));
  setTimeout(function(){ agWatchShow(function(){}, 'Writing your message'); }, 300);
  return { text:'I wrote the message in the form. Read it, change what you like, then tap Send.', lines:[body] };
}
/* invoices, quotes, statements, delivery notes and letters written from plain wording, with small spelling slips in the verb (2026-12-16) */
var DOC_VERB = '(?:make|create|prepare|write|dra[a-z]{0,3}|generate|do|issue|raise|send|type)';
function agentDraftDocument(raw){
  var t = String(raw || '').trim().replace(/[?!.]+$/, '').replace(/(\d),(\d{3})\b/g, '$1$2'), m;
  if(/^(how|where|what|why|when|can i|explain|tell me|show)\b/i.test(t)) return null;
  var lead = '^(?:(?:please|blaze|can you|could you|i want you to)[\\s,]+)*';
  var art = '(?:me\\s+)?(?:(?:a|an|the|new)\\s+)?';
  if((m = t.match(new RegExp(lead + '(?:' + DOC_VERB + '\\s+)?' + art + '(proforma invoice|pro forma invoice|proforma|tax invoice|invoice|quotation|quote|bill)\\s+(?:(?:for|to)\\s+)?(.+)$', 'i')))){
    var kind = /quot|forma/i.test(m[1]) ? 'quote' : 'invoice', rest = m[2].trim(), who = '', list = '', s;
    if(/\b(recurring|list|report|reminder|reminders|history|number)\b/i.test(rest) || /^(this|last|today|yesterday)\b/i.test(rest)) return null;
    var fc = docFindCustomerIn(rest);
    if((s = rest.match(/^([^:]+?)\s*(?::|\bwith\b)\s*(.+)$/i))){ who = s[1]; list = s[2]; }
    else if(fc && !fc.before.trim()){ who = fc.c.name; list = fc.after; }
    else if((s = rest.match(/^(\D+?)\s+(?:for\s+)?((?:n\$\s*|\$\s*)?\d.*)$/i))){ who = s[1]; list = s[2]; }
    else who = rest;
    who = who.replace(/\s+for$/i, '').trim(); list = list.replace(/^[\s,:;\-]*(?:for\s+|of\s+|and\s+)?/i, '').trim();
    if(!who || /^(the|my|a|an)$/i.test(who)) return null;
    if(!list){   // a name only: open the form filled with the customer, whatever way the verb was spelt
      if(who.split(/\s+/).length > 4) return null;
      return docsAiParse('make ' + (kind === 'quote' ? 'a quote' : 'an invoice') + ' for ' + who);
    }
    var d = docSaleDocument(kind, who, list);
    if(d && d.draft && new RegExp(lead + 'dra[a-z]{0,3}\\b', 'i').test(t)) d = agentOpenDraft(kind, d);   // "draft ..." fills the form and saves nothing
    if(d && /forma/i.test(m[1])) d.lines = ['I make a proforma as a quote.'].concat(d.lines || []);
    return d;
  }
  if((m = t.match(new RegExp(lead + DOC_VERB + '\\s+' + art + '(?:customer )?(statement(?: of account)?)\\s+(?:for|of|to)\\s+(.+)$', 'i')))) return docStatementRequest('make a statement for ' + m[2]) || { text:'I could not find a customer called ' + m[2] + '. Check the name under Credit.' };
  if((m = t.match(new RegExp(lead + DOC_VERB + '\\s+' + art + 'delivery note\\s+(?:for|to)\\s+(\\D+?)\\s+(?:for\\s+|with\\s+|:\\s*)?(\\d.*)$', 'i')))){
    var found = docItems(m[2]), name = m[1].trim().replace(/\b\w/g, function(x){ return x.toUpperCase(); });
    var rows = found.items.length && !found.problems.length ? found.items.map(function(i){ return i.qty + ' x ' + i.desc; }) : m[2].split(/\s*(?:,|;|\band\b)\s*/i);
    var note = ['DELIVERY NOTE', fmtDateNice(new Date()), '', 'To: ' + name, 'From: ' + senderIdentity().name, ''].concat(rows).concat(['', 'Received by: ____________________', 'Signature: ____________________', 'Date: ____________________']).join('\n');
    return { text:'I wrote the delivery note for ' + name + '. Check it, then download or print it.', lines:rows, open:true, run:function(){ openLetterSheet('Delivery note', note, '', ''); } };
  }
  if(/\b(credit note|debit note|payslip|pay slip|receipt)\b/i.test(t) && new RegExp(lead + DOC_VERB + '\\b', 'i').test(t)) return { text:'I cannot make that document from here yet. Nothing was changed.' };
  if((m = t.match(new RegExp(lead + DOC_VERB + '\\s+' + art + '((?:[a-z]+\\s+){0,3}?letter)(?:\\s+(?:to|for)\\s+(.+?))?(?:\\s+(?:about|regarding|saying(?: that)?)\\s+(.+))?$', 'i')))){
    var known = docsAiParse(t); if(known) return known;   // letters Blaze already handles keep their confirm step
    var lk = m[1].toLowerCase(), to = (m[2] || '').trim().replace(/^the\s+/i, '').replace(/\b\w/g, function(x){ return x.toUpperCase(); }), topic = (m[3] || '').trim();
    if(/reminder|demand/.test(lk) || (!to && !topic)) return null;
    var title = lk.charAt(0).toUpperCase() + lk.slice(1), body = docLetterTemplate('letter', to || 'Sir or Madam', null, topic || (lk === 'letter' ? '' : 'the ' + lk.replace(/\s*letter$/, '')));
    var ask = 'Write a ' + lk + (to ? ' to ' + to : '') + ' from ' + senderIdentity().name + (topic ? ' about: ' + topic.slice(0, 500) : '') + '. Clear and short. Give only the letter. Do not use dashes. Do not invent amounts, dates or promises.';
    return { text:'I drafted the ' + lk + (to ? ' to ' + to : '') + '. Read it, change what you like, then download it.', open:true, run:function(){ openLetterSheet(title, body, ask, '', true); } };
  }
  return null;
}
function agentOpenDraft(kind, d){
  var x = d.draft;
  return { text:'I filled in the ' + kind + ' for ' + x.billToName + '. Nothing is saved yet. Check it, then save it there.', lines:d.lines, open:true, run:function(){ if(kind === 'quote') openDocForm('quote', x); else openInvoiceSheet(x); } };
}
/* "Send Maria a message saying your order is ready": nothing goes out until the owner taps Confirm */
function agentSendNamed(raw){
  var m = String(raw || '').trim().match(/^(?:(?:please|blaze|can you|could you)[\s,]+)*(?:send|text|whatsapp)\s+(?!(?:an?|the|my|all)\b)(.+?)\s+(?:an?\s+)?(?:message|whatsapp|sms|text)\s*(?:saying(?: that)?|that says|that|:)\s*(.+)$/i);
  if(!m) return null;
  var name = m[1].replace(/^to\s+/i, '').trim(), body = m[2].trim(); body = body.charAt(0).toUpperCase() + body.slice(1);
  var c = docCustomer(name), u = c.one ? null : agentFindUser(name.toLowerCase());
  if(!c.one && c.several && c.several.length > 1) return { text:'Which customer do you mean?', lines:c.several.slice(0, 6).map(function(x){ return x.name; }) };
  if(c.one){
    if(!c.one.phone) return { text:c.one.name + ' has no phone number saved. Add it on the customer page first.' };
    return { text:'Send this WhatsApp message to ' + c.one.name + '?', lines:[body], confirmLabel:'Open WhatsApp', confirm:function(){ try{ window.open(buildWhatsAppUrl(c.one.phone, body), '_blank', 'noopener'); }catch(e){} return 'WhatsApp is open with the message. Tap send there.'; } };
  }
  if(u) return { text:'Send this message to ' + u.name + '?', lines:[body], confirm:function(){ return bzSendMessage({ channel:'staff', to:u.id, toName:u.name, text:body }); } };
  return { text:'I could not find a customer or staff member called ' + name + '.' };
}
/* requests Blaze's action tools can do from start to finish. Used only when the owner switched "Blaze does the drafting first" on. */
function agentBlazeJob(t){
  try{
    var q = String(t || '').toLowerCase();
    if(/supplier orders?|debtors|all customers|statement|receipt|credit note|debit note|payslip|e-?mail|reminder|birthday|demo|delete|remove|erase/.test(q)) return false;
    return !!aiCfg().first && aiReady() && blazeWantsAct(t) && /invoice|bill|quote|quotation|message|text|whatsapp|expense|paid|pays|payment|delivery note|letter|purchase order|customer|supplier|product|draft|stock|send it/.test(q);
  }catch(e){ return false; }
}
/* The Blaze bar (2026-12-17): once given work, Blaze stays at the bottom of the screen on every page and waits for the next instruction
   until the owner closes him. Invoices and quotes are built over several messages; nothing is saved until Confirm. */
var _bzJob = null;
var BZ_JOB_RE = /^(?:(?:please|blaze|can you|could you|i want you to|i need you to)[\s,]+)*(?:make|create|prepare|write|dra[a-z]{0,3}|generate|gene?rate|do|issue|raise|start|new)\s+(?:me\s+)?(?:(?:a|an|the|new)\s+)*(invoice|invice|invoic|inovice|quotation|quote)\b\s*(.*)$/i;
function agJobMatch(t){
  var m = String(t || '').trim().replace(/[?!.]+$/, '').match(BZ_JOB_RE);
  if(!m || /\b(recurring|list|report|reminders?|history|number|template|settings)\b/i.test(m[2])) return null;
  return { kind:/^q/i.test(m[1]) ? 'quote' : 'invoice', rest:m[2].replace(/^(?:for|to)\s+/i, '').trim() };
}
/* Blaze shows he is busy (owner, 2026-12-19: "he must indicate thinking ... showing he's busy"): moving dots and the words Blaze is thinking.
   The work waits a moment so the dots can be seen (shorter in automated browsers). */
var BZ_THINK_MS = (typeof navigator !== 'undefined' && navigator.webdriver) ? 150 : 600;
var BZ_THINK_CSS = '@keyframes bzthink{0%,80%,100%{opacity:.3;transform:scale(.7)}40%{opacity:1;transform:scale(1)}}' +
  '@media (prefers-reduced-motion:no-preference){html .ag-page .ag-think i,html #bzDock .bz-think i,html .ag-page .ag-pill.busy i{animation:bzthink 1s ease-in-out infinite !important;}' +
  'html .ag-page .ag-think i:nth-child(2),html #bzDock .bz-think i:nth-child(2){animation:bzthink 1s ease-in-out .16s infinite !important;}html .ag-page .ag-think i:nth-child(3),html #bzDock .bz-think i:nth-child(3){animation:bzthink 1s ease-in-out .32s infinite !important;}}';
function agThinkHtml(words){ return '<div class="ag-msg ag-think" role="status" aria-label="' + esc(tr('Blaze is thinking')) + '"><i></i><i></i><i></i>' + (words ? '<span>' + esc(tr('Blaze is thinking')) + '</span>' : '') + '</div>'; }
function agDockThink(){
  agDock('Working on it');   /* the same words as before, so the blocks that wrap agDock see no change; the dots replace them below */
  var d = document.getElementById('bzDock'); if(!d) return;
  d.querySelector('#bzMsg').innerHTML = '<div class="bz-think" role="status"><i></i><i></i><i></i><b>' + esc(tr('Blaze is thinking')) + '</b></div>';
  d.querySelector('#bzBtns').innerHTML = '';
  var s = d.querySelector('div > span'); if(s) s.textContent = tr('Blaze is busy');
}
function agDockClose(){ var d = document.getElementById('bzDock'), s = document.getElementById('bzDockCss'); if(d) d.remove(); if(s) s.remove(); _bzJob = null; }
/* the Blaze bar's look (owner's picture, 2026-12-19, "but green"): a dark rounded panel with a green glowing edge; a header with the
   Blaze flame, a divider, a green dot and what Blaze is doing, and a round X; the question in bold beside an icon, with its key words
   in green ([[like this]] in the text) and a lightbulb before an example line; pill answer buttons; a rounded "Tell Blaze what to do"
   box with a pencil and a green Send button with a paper plane. Always dark in light and dark mode, like Blaze's own page. No motion. */
var BZ_ICON = {
  flame:'<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><defs><linearGradient id="bzFl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#0FA36B"/><stop offset=".6" stop-color="#2BEA9F"/><stop offset="1" stop-color="#F2C25A"/></linearGradient></defs><path fill="url(#bzFl)" d="M16 2c1.2 4.6-1.6 6.8-3.8 9.6C10 14.4 8 17 8 20.6 8 25.3 11.6 29 16 29s8-3.7 8-8.4c0-3.4-1.6-6-3.4-7.8.2 2.4-.6 4-2 4.8.6-4.8-.4-11.2-2.6-15.6Z"/><path fill="#03231C" opacity=".35" d="M16.4 15c.6 2.6-1.8 3.8-2.6 5.6-.9 2-.1 4.8 2.4 5 2.6.2 4.2-2 3.6-4.6-.4-1.8-1.6-3-3.4-6Z"/></svg>',
  cal:'<svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true"><rect x="5" y="9" width="34" height="32" rx="6" fill="#EAF6F0"/><path d="M5 15a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v4H5Z" fill="#12C784"/><g fill="#9AAFA6"><rect x="10" y="23" width="5" height="4" rx="1"/><rect x="18" y="23" width="5" height="4" rx="1"/><rect x="26" y="23" width="5" height="4" rx="1"/><rect x="10" y="30" width="5" height="4" rx="1"/><rect x="18" y="30" width="5" height="4" rx="1"/></g><g stroke="#6B7F77" stroke-width="2.4" stroke-linecap="round"><path d="M13 5v7M22 5v7M31 5v7"/></g><circle cx="35" cy="35" r="9" fill="#0FA36B" stroke="#EAF6F0" stroke-width="2"/><path d="M35 30v5l3 2" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  ask:'<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d="M8 10h32a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H22l-9 7v-7H8a5 5 0 0 1-5-5V15a5 5 0 0 1 5-5Z" fill="#12C784"/><circle cx="16" cy="22.5" r="2.6" fill="#03231C"/><circle cx="24" cy="22.5" r="2.6" fill="#03231C"/><circle cx="32" cy="22.5" r="2.6" fill="#03231C"/></svg>',
  bulb:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z"/></svg>',
  day:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M12 14h2M8 17h2"/></svg>',
  pen:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4.2-1 10.6-10.6a2.1 2.1 0 0 0-3-3L5.2 16 4 20Z"/><path d="M14.5 6.5l3 3"/></svg>',
  plane:'<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M21.5 2.6 2.8 10.2c-.8.3-.8 1.4 0 1.7l6.4 2.4 2.4 6.4c.3.8 1.4.8 1.7 0L21 2.9c.1-.2-.1-.4-.3-.3Z"/><path d="M9.2 14.3 20.6 3.4" stroke="#04251C" stroke-width="1.6"/></svg>'
};
var BZ_DATE_RE = /\b(month|months|date|day|days|week|year|period|january|february|march|april|may|june|july|august|september|october|november|december|today|yesterday)\b/i;
var BZ_DOCK_CSS = '#bzDock{position:fixed;left:8px;right:8px;bottom:8px;max-width:720px;margin:0 auto;z-index:99990;box-sizing:border-box;color:#F4FFF9;font-size:13.5px;line-height:1.35;' +
    'background:radial-gradient(120% 90% at 100% 0%,rgba(18,238,154,.16),transparent 55%),linear-gradient(180deg,#0A1915,#050D0B);border:1.5px solid rgba(43,234,159,.75);border-radius:18px;padding:8px 10px 10px;' +
    'box-shadow:0 0 0 1px rgba(43,234,159,.18),0 0 18px rgba(18,238,154,.38),0 10px 28px rgba(0,0,0,.55),inset 0 0 22px rgba(18,238,154,.08);}' +
  '#bzDock .bz-top{display:flex;align-items:center;gap:9px;padding:0 0 7px;border-bottom:1px solid rgba(255,255,255,.1);}' +
  '#bzDock .bz-logo{display:flex;flex:none;filter:drop-shadow(0 0 6px rgba(43,234,159,.45));}#bzDock .bz-name{font-size:17px;font-weight:800;color:#fff;flex:none;}' +
  '#bzDock .bz-top > span{flex:1;min-width:0;display:flex;align-items:center;gap:7px;padding-left:10px;border-left:1px solid rgba(255,255,255,.25);color:#CFE9DE;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
  '#bzDock .bz-top > span:before{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:#22E58F;box-shadow:0 0 7px #22E58F;}' +
  '#bzX{all:unset;box-sizing:border-box;flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;background:#0B1512;border:1px solid rgba(255,255,255,.22);}' +
  '#bzX:focus-visible,#bzDock .bz-opt:focus-visible,#bzGo:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '#bzMsg{max-height:120px;overflow:auto;margin:8px 0 6px;}#bzMsg .bz-q{display:flex;align-items:flex-start;gap:10px;}#bzMsg .bz-qi{flex:none;display:flex;padding-right:10px;border-right:2px solid rgba(43,234,159,.6);}' +
  '#bzMsg .bz-qt{flex:1;min-width:0;}#bzMsg .bz-qh{font-size:15.5px;font-weight:800;line-height:1.3;color:#fff;}#bzMsg .bz-qh em{font-style:normal;color:#2BEA9F;}' +
  '#bzMsg .bz-ln{margin-top:3px;color:#C9DCD4;font-size:13px;}#bzMsg .bz-ln.bz-eg{display:flex;align-items:center;gap:6px;}#bzMsg .bz-ln.bz-eg svg{flex:none;color:#F2C25A;}' +
  '#bzBtns{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 8px;}#bzBtns:empty{display:none;}#bzBtns #bzYes{margin:0 !important;}' +
  '#bzDock .bz-opt{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:7px 14px;border-radius:999px;font-weight:700;font-size:13px;color:#fff;background:linear-gradient(180deg,#1A2420,#0E1613);border:1px solid rgba(255,255,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);}' +
  '#bzDock .bz-opt:hover{border-color:#2BEA9F;}#bzDock .bz-opt svg{flex:none;color:#DFF7EC;}' +
  '#bzDock .bz-row{display:flex;gap:8px;align-items:stretch;}#bzDock .bz-in{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:14px;background:#0E1613;border:1px solid rgba(255,255,255,.2);color:#9FB3AA;}' +
  '#bzDock .bz-in:focus-within{border-color:#2BEA9F;}#bzIn{all:unset;flex:1;min-width:0;padding:10px 0;font-size:16px;color:#fff;}#bzIn::placeholder{color:#8FA59C;opacity:1;}' +
  '#bzGo{all:unset;box-sizing:border-box;flex:none;cursor:pointer;display:flex;align-items:center;gap:7px;padding:0 16px;border-radius:14px;font-weight:800;font-size:14.5px;color:#04251C;background:linear-gradient(180deg,#2BEA9F,#0FB574);box-shadow:0 0 12px rgba(18,238,154,.45);}' +
  '#bzMsg.bz-tall,#bzMsg.bz-long{max-height:min(52vh,430px);}#bzDock .bz-form{display:flex;flex-direction:column;gap:10px;margin-top:10px;}#bzDock .bz-f{display:flex;flex-direction:column;gap:4px;}' +
  '#bzDock .bz-fl{font-size:13px;font-weight:700;color:#DFF7EC;}#bzDock .bz-f.bz-cur .bz-fl{color:#2BEA9F;}' +
  '#bzDock .bz-f input,#bzDock .bz-f textarea,#bzDock .bz-f select{box-sizing:border-box;width:100%;padding:9px 12px;border-radius:12px;background:#0E1613;border:1px solid rgba(255,255,255,.22);color:#fff;font:inherit;font-size:16px;outline:0;}' +
  '#bzDock .bz-f input:focus,#bzDock .bz-f textarea:focus,#bzDock .bz-f select:focus{border-color:#2BEA9F;}#bzDock .bz-f input::placeholder,#bzDock .bz-f textarea::placeholder{color:#7F948B;}#bzDock .bz-f input[type=date]{color-scheme:dark;}#bzDock .bz-f select option{color:#111;background:#fff;}' +
  '@media (max-width:420px){#bzDock .bz-name{font-size:15px;}#bzMsg .bz-qh{font-size:14.5px;}#bzMsg .bz-qi svg{width:38px;height:38px;}}';
/* All questions at once (owner, 2026-12-19: "list all questions underneath each other with spaces to fill, so that all questions can be
   answered at once"). A job sets _bzFormNext before agDock: every open question is shown under the other with its own box, and Fill them in
   answers them together. Empty boxes are skipped. Typing in the bottom box still answers the first question (marked bz-cur), as before.
   Nothing is saved here: the job's own Confirm step still comes after. */
var _bzFormNext = null;
function bzFormHtml(f){
  return '<div class="bz-form">' + f.fields.map(function(x, i){
    var id = 'bzF_' + x.key, v = x.value == null ? '' : String(x.value), box;
    if(x.type === 'select') box = '<select id="' + id + '" data-bzf="' + esc(x.key) + '">' + (x.options || []).map(function(o){ return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if(x.type === 'textarea') box = '<textarea id="' + id + '" data-bzf="' + esc(x.key) + '" rows="2" placeholder="' + esc(x.hint || '') + '">' + esc(v) + '</textarea>';
    else box = '<input id="' + id + '" data-bzf="' + esc(x.key) + '" type="' + (x.type === 'date' ? 'date' : x.type === 'number' ? 'text' : 'text') + '"' + (x.type === 'number' ? ' inputmode="decimal"' : '') + ' autocomplete="off" value="' + esc(v) + '" placeholder="' + esc(x.hint || '') + '">';
    return '<label class="bz-f' + (i === 0 ? ' bz-cur' : '') + '" for="' + id + '"><span class="bz-fl">' + esc(x.label) + '</span>' + box + '</label>';
  }).join('') + '</div>';
}
function bzFormValues(){
  var out = {}; Array.prototype.forEach.call(document.querySelectorAll('#bzMsg [data-bzf]'), function(el){ out[el.getAttribute('data-bzf')] = String(el.value || '').trim(); }); return out;
}
/* [[words]] in Blaze's text are the key words, shown in green */
function bzMark(t){ return esc(String(t)).replace(/\[\[(.+?)\]\]/g, '<em>$1</em>'); }
function bzPlain(t){ return String(t).replace(/\[\[(.+?)\]\]/g, '$1'); }
/* one Blaze window at a time (owner, 2026-12-27: "blaze still confuses me"): when the bar speaks his page closes, and while his page is open the
   bar is out of sight. A question that was open in the bar is still there when the page closes. */
function agPageOpen(){ var r = document.getElementById('agentRoot'); return !!(r && r.querySelector('.ag-page')); }
function agDock(text, lines, confirmLabel, onConfirm, options, onPick){
  if(text !== 'Working on it' && agPageOpen()) closeAgentPanel();
  var d = document.getElementById('bzDock');
  if(!d){
    var st = document.createElement('style'); st.id = 'bzDockCss'; st.textContent = 'html:has(#agentRoot .ag-page) #bzDock{display:none !important;}#modalRoot .overlay{padding-bottom:var(--bzh,150px);} .app{padding-bottom:var(--bzh,150px);} .ai-dock{display:none !important;}' + BZ_DOCK_CSS +
      '#bzDock .bz-think{display:flex;align-items:center;gap:6px;padding:4px 0;}#bzDock .bz-think i{width:8px;height:8px;border-radius:50%;background:#2BEA9F;display:inline-block;}#bzDock .bz-think b{margin-left:6px;}' + BZ_THINK_CSS +
      '#bzDock{background:linear-gradient(180deg,rgba(5,13,11,.74),rgba(5,13,11,.9)),url(' + AGENT_ART + ') right center/cover no-repeat,#050D0B;}' +
      '#bzDock .bz-logo{filter:none;}#bzDock .bz-face{display:block;width:34px;height:34px;border-radius:50%;border:2px solid #F2C25A;box-shadow:0 0 8px rgba(43,234,159,.55);object-fit:cover;}'; document.head.appendChild(st);
    d = document.createElement('div'); d.id = 'bzDock';
    d.innerHTML = '<div class="bz-top"><i class="bz-logo"><img class="bz-face" alt="" draggable="false" src="' + BZ_FACE + '"></i><b class="bz-name">Blaze</b><span>' + esc(tr('Waiting for your instructions')) + '</span><button type="button" id="bzX" aria-label="' + esc(tr('Close')) + '"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div id="bzMsg"></div><div id="bzBtns"></div>' +
      '<div class="bz-row"><label class="bz-in">' + BZ_ICON.pen + '<input id="bzIn" autocomplete="off" placeholder="' + esc(tr('Tell Blaze what to do')) + '"></label><button type="button" id="bzGo">' + BZ_ICON.plane + '<span>' + esc(tr('Send')) + '</span></button></div>';
    document.body.appendChild(d);
    var inp = d.querySelector('#bzIn'), go = function(){ var v = inp.value.trim(); if(!v) return; inp.value = ''; agDockThink(); setTimeout(function(){ agDockSay(v); }, BZ_THINK_MS); };
    d.querySelector('#bzGo').addEventListener('click', go);
    inp.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key === 'Enter') go(); });
    d.querySelector('#bzX').addEventListener('click', agDockClose);
  }
  var fm = _bzFormNext; _bzFormNext = null;
  var tx = text || 'Done. What next?', dated = !fm && (BZ_DATE_RE.test(bzPlain(tx)) || (options || []).some(function(o){ return BZ_DATE_RE.test(o); }));
  d.querySelector('#bzMsg').innerHTML = /^\s*$/.test(tx) ? '' : '<div class="bz-q"><i class="bz-qi">' + (dated ? BZ_ICON.cal : BZ_ICON.ask) + '</i><div class="bz-qt"><div class="bz-qh">' + bzMark(tx) + '</div>' +
    (lines || []).map(function(l){ var eg = /^(for example|e\.g\.|example)\b/i.test(String(l)); return '<div class="bz-ln' + (eg ? ' bz-eg' : '') + '">' + (eg ? BZ_ICON.bulb : '') + '<span>' + esc(l) + '</span></div>'; }).join('') + (fm ? bzFormHtml(fm) : '') + '</div></div>';
  d.querySelector('#bzMsg').classList.toggle('bz-tall', !!fm); d.querySelector('#bzMsg').classList.toggle('bz-long', !fm && !!lines && lines.length > 2 && !document.querySelector('#modalRoot .overlay'));      // steps and lists are read at once, without scrolling
  var b = d.querySelector('#bzBtns'); b.innerHTML = '';
  if(fm){
    var fb = document.createElement('button'); fb.type = 'button'; fb.id = 'bzFill'; fb.className = 'btn btn-primary'; fb.textContent = tr(fm.label || 'Fill them in');
    fb.addEventListener('click', function(){ var v = bzFormValues(); fb.disabled = true; agDockThink(); setTimeout(function(){ fm.submit(v); }, BZ_THINK_MS); }); b.appendChild(fb);
    Array.prototype.forEach.call(d.querySelectorAll('#bzMsg [data-bzf]'), function(el){ el.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key === 'Enter' && el.tagName !== 'TEXTAREA'){ e.preventDefault(); fb.click(); } }); });
  }
  if(onConfirm){
    var y = document.createElement('button'); y.type = 'button'; y.id = 'bzYes'; y.className = 'btn btn-primary'; y.textContent = tr(confirmLabel || 'Confirm');
    y.addEventListener('click', function(){ y.disabled = true; onConfirm(); }); b.appendChild(y);
  }
  (options || []).forEach(function(o){
    var c = document.createElement('button'); c.type = 'button'; c.className = 'bz-opt';
    c.innerHTML = (BZ_DATE_RE.test(o) ? BZ_ICON.day : '') + '<span>' + esc(o) + '</span>';
    c.addEventListener('click', function(){ (onPick || agJobPick)(o); }); b.appendChild(c);
  });
  document.documentElement.style.setProperty('--bzh', (d.offsetHeight + 16) + 'px');
}
/* if the owner saves, sends or downloads from the form himself, the job is finished: Confirm must not make a second one */
document.addEventListener('click', function(e){
  var b = _bzJob && (_bzJob.pending || (_bzJob.form && e.isTrusted)) && e.target && e.target.closest ? e.target.closest('#modalRoot button') : null;
  if(b && /save|download|send|receipt|print/i.test(b.textContent)){ _bzJob = null; agDock('You saved it from the form. What next?'); }
}, true);
function agJobAsk(){
  var j = _bzJob;
  return !j.who ? ['Who is the ' + j.kind + ' for, and what must be on it?', 'For example: Maria, 2 bread and 1 milk'] : ['What must go on the ' + j.kind + ' for ' + j.who + '?', 'For example: 2 bread and 1 milk'];
}
/* who and what goes on it, asked together as two boxes */
function agJobStartForm(){
  var j = _bzJob; if(!j) return;
  _bzFormNext = { fields:(j.who ? [] : [{ key:'who', label:tr('Who is it for?'), type:'text', hint:tr('Customer name') }]).concat([{ key:'items', label:tr('What must go on it?'), type:'text', hint:tr('For example: 2 bread and 1 milk') }]),
    submit:function(v){ var jj = _bzJob; if(!jj || jj.mail || jj.form) return; if(!v.items && !(v.who && !jj.who)){ agJobBuild(); return; } agJobAdd(jj.who ? (v.items || '') : ((v.who || '') + (v.items ? ': ' + v.items : ''))); } };
}
/* ---- an item Blaze cannot place (owner, 2026-12-27: "after pesa says not in stock, it gets stuck, when i say something else") ----
   Before, every next sentence was taken as one more product, so "leave it out" gave "leave it out: not in your stock list". Now the item stays
   on the list as open, Blaze asks what to do with it and offers buttons, and he understands the normal answers: another product, a price,
   leave it out, add it to stock, cancel. Anything else gets its own answer and the invoice, quote or order waits. */
function agJobKey(j){ return j.form ? 'raw' : 'list'; }
function agJobRedo(){
  var j = _bzJob; if(!j) return;
  if(!j.form){ agJobBuild(); return; }
  if(j.open || j.field === 'items' || (j.form.items && !j.shown && j.x)){ if((j.raw || []).length) agOrderBuild(); else agDock('What must be on the order for ' + j.x.name + '?', ['For example: 10 bread and 5 milk']); return; }
  if(j.form.who && !j.x){ agFormAskWho(); return; }
  /* the answer opened another page: the form comes back with everything that was on it */
  var had = j.vals; j.vals = null; if(!agFormBoxes().length || !document.getElementById(j.form.save)) j.shown = false; else had = null;
  agFormNext(); if(!had) return;
  setTimeout(function(){ if(_bzJob !== j) return; Object.keys(had).forEach(function(id){ if(had[id] !== '') agJobPut(id, had[id]); }); j.shown = true; agFormNext(); }, 60);
}
function agJobPark(){ var j = _bzJob; if(!j || !j.form) return; var bx = agFormBoxes(); if(!bx.length) return; j.vals = {}; bx.forEach(function(e){ j.vals[e.id] = e.value; }); }
/* one item per line on the list; gives back the first item that is not clear, with its place on the list */
function agJobSort(j){
  var out = [], open = null;
  (j[agJobKey(j)] || []).forEach(function(el){
    var e = docInvoiceExtras(el), d = e.text ? docItems(e.text) : { items:[], bad:[] };
    if(!d.bad.length){ out.push(el); return; }
    d.items.forEach(function(i){ var p = i.productId && State.products.filter(function(x){ return x.id === i.productId; })[0]; out.push(i.qty + ' ' + i.desc + (p && Number(p.sellPrice) === i.unitPrice ? '' : ' at ' + i.unitPrice)); });
    d.bad.forEach(function(b){ if(!open) open = { name:b.name, qty:b.qty > 0 ? b.qty : 1, options:b.options || null, at:out.length }; out.push((b.qty > 0 ? b.qty : 1) + ' ' + b.name); });
    if(e.text !== el && el.indexOf(e.text) === 0) out.push(el.slice(e.text.length).replace(/^[\s,;]+/, ''));      // "due in 14 days" stays
  });
  j[agJobKey(j)] = out; return open;
}
/* products with nearly the same name: a shared word, or one or two letters different */
function agNear(name){
  var far = function(a, b){ var p = [], i, k; for(k = 0; k <= b.length; k++) p[k] = k; for(i = 1; i <= a.length; i++){ var q = [i]; for(k = 1; k <= b.length; k++) q[k] = Math.min(p[k] + 1, q[k - 1] + 1, p[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); p = q; } return p[b.length]; };
  var ws = agPlain(name).split(' ').filter(function(w){ return w.length > 2 && !/^\d/.test(w); });
  return (State.products || []).map(function(p){
    var pw = agPlain(p.name).split(' '), n = 0;
    ws.forEach(function(w){ if(pw.some(function(x){ return x.length > 2 && (x === w || (w.length > 3 && x.length > 3 && far(w, x) <= (w.length > 6 ? 2 : 1))); })) n++; });
    return { name:p.name, n:n };
  }).filter(function(x){ return x.n; }).sort(function(a, b){ return b.n - a.n; }).slice(0, 3).map(function(x){ return x.name; });
}
function agOpenAsk(problem){
  var j = _bzJob, o = j && j.open; if(!o) return;
  var kind = j.form ? j.form.name : j.kind, out = tr('Leave it out'), stock = tr('Add it to stock'), quit = tr('Cancel'), pre = problem ? problem + ' ' : '';
  var rest = (j[agJobKey(j)] || []).filter(function(x, i){ return i !== o.at; }), lines = rest.length ? [tr('On it so far') + ': ' + rest.join(', ')] : [];
  var pick = function(x){ agJobSaid(x === out ? { act:'drop' } : x === stock ? { act:'stock' } : x === quit ? { act:'cancel' } : { act:'swap', items:[o.qty + ' ' + x] }); };
  if(o.options){ agDock(pre + 'Which ' + o.name + ' do you mean? Tap one.', lines, null, null, o.options.concat([out]), pick); return; }
  if(!j.form) _bzFormNext = { label:'Put it on', fields:[{ key:'price', label:tr('Price for one, to put it on anyway (N$)'), type:'number', hint:tr('For example 20') }],
    submit:function(v){ var n = agPrice(v.price); if(n == null) agOpenAsk(tr('Please give a price.')); else agJobSaid({ act:'price', price:n }); } };
  agDock(pre + '[[' + o.name + ']] ' + tr('is not in your stock list. What must I do?'), lines, null, null, o.near.concat([out]).concat(isManagerOrOwner() ? [stock] : []).concat([quit]), pick);
}
function agPrice(t){ var m = String(t || '').replace(/\s/g, '').match(/^(?:n\$|nad|\$)?(\d+(?:[.,]\d{1,2})?)$/i), n = m ? Number(m[1].replace(',', '.')) : 0; return n > 0 ? n : null; }
/* what did the owner answer about the open item? null when it is about something else */
function agOpenRead(text){
  var j = _bzJob, o = j.open, t = agPlain(String(text || '').replace(/[?!.]+\s*$/, '')).replace(/^(?:(?:please|blaze|ok(?:ay)?|then|so|well|no|nee|nein)\s*,\s*|(?:please|blaze|then|so)\s+)+/, '').replace(/[\s,]+(?:please|thanks|then|asseblief|bitte)$/, '').trim();
  if(!t) return null;
  var nm = agPlain(o.name), it = function(x){ x = x.replace(/^(?:the|die|das|den)\s+/, '').trim(); return !x || /^(?:it|that|this|them|these|one|that one|this one|item|product|dit|es)$/.test(x) || x === nm || x === o.qty + ' ' + nm; }, m;
  if(/^(?:close|end|quit|exit)(?:\s+(?:it|this|the (?:invoice|quote|order)))?$/.test(t)) return { act:'cancel' };
  if(/^(?:try|check|look)\s+again$/.test(t)) return { act:'redo' };
  if(j.wait && /^(?:done|ready|ok(?:ay)?|yes|ja|saved|added|i (?:have |did )?(?:add|save)(?:ed)?(?: it)?|it is (?:added|saved)|carry on|continue|go on|klaar|fertig)(?:\s+with\s+.+)?$/.test(t)) return { act:'redo' };
  if(/^(?:no|none|nothing|nee|nein|skip|carry on|continue|go on|proceed|weglassen|überspringen|not needed|none of (?:these|them|those))(?:\s+with(?:out| the (?:rest|others?)).*)?$/.test(t)) return { act:'drop' };
  if((m = t.match(/^(?:just\s+)?(?:leave|skip|drop|remove|forget|ignore|delete|without|no|take|los|laat|sonder|ohne|lass)\s*(.*?)\s*(out|off|away|uit|weg|for now|about it)?$/)) && it(m[1]) && !(/^take/.test(t) && !m[2])) return { act:'drop' };
  if(/\b(?:add|put|save|create|sit|voeg)\b.*\b(?:stock|products?|voorraad)\b/.test(t) && (t.indexOf(nm) >= 0 || /\b(?:it|that|this|dit)\b/.test(t))) return { act:'stock' };
  if((m = t.match(/^(?:(?:it|that|one|the|price|is|its|it's|sell|put|make|on|at|for|each|teen|vir|für)\s+)*((?:n\$|nad|\$)?\s*\d+(?:[.,]\d{1,2})?)\s*(?:n\$|nad|dollars?)?\s*(?:each|per \w+|for one|elk|je)?$/)) && !j.form){ var n = agPrice(m[1]); if(n != null) return { act:'price', price:n }; }
  var say = t.replace(/^(?:(?:i mean|i meant|i want|use|take|make it|make that|change (?:it|that) to|replace (?:it|that) with|put|give|rather|instead|only|just|with|the|die)\s+)+/, '').replace(/\s+(?:only|instead|rather|alone|one)$/, '').trim(), hits = (o.options || []).concat(o.near || []).filter(function(x){ return (' ' + agPlain(x)).indexOf(' ' + say) >= 0 || say.split(' ').every(function(w){ return (' ' + agPlain(x)).indexOf(' ' + w) >= 0; }); });
  if(hits.length === 1) return { act:'swap', items:[o.qty + ' ' + hits[0]] };
  var d = docItems(say), counted = /\d/.test(say);
  if(!d.items.length && !(d.bad.length && (d.bad[0].options || /^\d+\s*x?\s*\S+(?:\s+\S+){0,3}$/.test(say)))) return null;
  if(!counted && d.items.length === 1 && !d.bad.length){
    var on = (j[agJobKey(j)] || []).some(function(x, i){ return i !== o.at && docItems(x).items.some(function(q){ return q.productId && q.productId === d.items[0].productId; }); });
    return on ? { act:'drop' } : { act:'swap', items:[o.qty + ' ' + d.items[0].desc] };      // "brown bread only": it is on the list already
  }
  return { act:'swap', items:counted ? say.split(/\s*(?:,|;|\+|\band\b)\s*/i).filter(Boolean) : [o.qty + ' ' + say] };
}
function agJobSaid(a){
  var j = _bzJob, o = j && j.open; if(!o) return;
  var k = agJobKey(j), put = function(l){ j[k] = j[k].slice(0, o.at).concat(l, j[k].slice(o.at + 1)); };
  if(a.act === 'cancel'){ agDockSay('cancel'); return; }
  if(a.act === 'stock'){
    j.wait = true; agWatchShow(function(){ openProductSheet(null); var e = document.getElementById('pfName'); if(e) e.value = o.name.charAt(0).toUpperCase() + o.name.slice(1); }, 'Opening Add product');
    agDock(tr('Fill in the price and the stock for') + ' [[' + o.name + ']] ' + tr('and save it. Then tap Carry on.'), [], null, null, [tr('Carry on'), tr('Leave it out')], function(x){ agJobSaid({ act:x === tr('Leave it out') ? 'drop' : 'redo' }); }); return;
  }
  if(a.act === 'drop') put([]); else if(a.act === 'swap') put(a.items); else if(a.act === 'price') put([o.qty + ' ' + o.name + ' at ' + a.price]);
  j.open = null; if(a.act !== 'redo') j.wait = false; agJobRedo();
}
/* asks about the first unclear item, true when there is one */
function agOpenFind(){
  var j = _bzJob, o = agJobSort(j); j.open = o; if(!o) return false;
  o.near = o.options ? [] : agNear(o.name); if(!j.form) j.field = 'open';
  agOpenAsk(j.wait ? tr('I still cannot find it.') : ''); j.wait = false; return true;
}
function agOrderBuild(){
  var j = _bzJob; if(agOpenFind()) return;
  var d = docItems(j.raw.join(', ')); j.open = null;
  if(!d.items.length){ j.raw = []; agDock('What must be on the order for ' + j.x.name + '?', ['For example: 10 bread and 5 milk']); return; }
  j.list = d.items.map(function(i){ var p = State.products.filter(function(x){ return x.id === i.productId; })[0]; return { productId:i.productId, name:i.desc, qty:i.qty, cost:p ? Number(p.costPrice) || 0 : i.unitPrice }; });
  j.field = null; agFormNext();
}
/* he answered something else while a job is open: one tap goes back to it */
function agJobBackName(){ var j = _bzJob; return j && !j.mail && !j.rep ? tr('Back to the') + ' ' + tr(j.form ? j.form.name : j.kind) : ''; }
/* gives back false when the words are not about the invoice or quote: then they get a normal answer */
/* Words that are not an answer to the question he asked: a call for help, a new request or a question. They are never written on a form or taken
   as a name or a product (2026-12-27: "help" landed in the customer's TIN). */
function agAsk(text, form){
  var t = String(text || '').trim(); if(!t) return false;
  if(/\?\s*$/.test(t) || (typeof bdDaily === 'function' && bdDaily(t, true))) return true;
  if(/^(?:please\s+)?(?:add|create|make|new)\s+(?:a|an|another|new)\s+(?:new\s+)?(?:product|customer|supplier|cashier|employee|worker|user|expense|branch|invoice|quote|special|voucher)\b/i.test(t)) return true;
  if(/^(?:help|hulp|i (?:want|need|would like|can ?not|can't|do ?n[o']t)\b|the (?:customer|client) (?:wants?|says|needs)\b|(?:my|the) (?:printer|till|app|screen|scanner)\b|(?:sell|refund|pay|print|open|show|tell|explain|teach)\s+\S)/i.test(t)) return true;
  return typeof BD_NEW !== 'undefined' && BD_NEW.test(t) && !/^(?:order|email|call|close|check)\b/i.test(t) && (form || /\b(?:to|in|into|on) (?:my |the )?(?:stock|shop|cart)\b/i.test(t) || !/^(?:add|remove|delete|change|set|make)\b/i.test(t)) && !/^(?:is|can|will|do)\s*$/i.test(t);
}
/* does it look like an answer for this kind of box? */
function agFits(kind, text){
  var t = String(text || '').trim();
  if(/^(?:skip(?: (?:the )?(?:rest|all))?|no|none|nothing|next|yes|ok(?:ay)?|keep(?: it)?|no notes?|today|tomorrow|full|all|everything|paid(?: in full)?)[.!]?$/i.test(t)) return true;
  if(agAsk(t)) return false;
  return /^(?:tin|date|due|valid|received|number)$/.test(kind) ? /\d/.test(t) : true;
}
function agJobAdd(text){
  if(_bzJob && !_bzJob.open && agAsk(text) && !(!_bzJob.who && /\d/.test(text) && !/\?\s*$/.test(text))) return false;
  var j = _bzJob, more = /^(?:and|also|add|plus)\b/i.test(text);
  if(j.open && !(more && !/\bstock\b/i.test(text))){
    var a = agOpenRead(text);
    if(a){ agJobSaid(a); return true; }
    if(!/^(?:remove|take off|delete)\s/i.test(text)) return false;
  }
  /* "2 brown bread" while he asks for the contact is one more item, not the customer's contact */
  var item = /^(?:contact|tin)$/.test(j.field || '') && /^\d{1,3}\s*x?\s+[A-Za-z]/.test(String(text).trim()) ? docItems(text) : null, isItem = !!(item && item.items.length && !item.bad.length);
  if(j.field && j.field !== 'open' && !isItem && !/^(?:and|also|add|plus|put|remove|take off|delete)\b/i.test(text)){ if(agAsk(text)) return false; if(!agFits(j.field, text)){ agJobNext(tr(j.field === 'tin' ? 'A TIN is a number.' : j.field === 'received' ? 'Please give an amount in figures.' : 'I did not understand that date.')); return true; } agJobAnswer(text); return true; }
  var tel = !j.field && j.pending && /^\+?\d[\d ()\-]{6,}$/.test(String(text).trim());      // a phone number while he shows the invoice is the customer's
  if(tel){ j.more.contact = String(text).trim(); agJobFill(); agJobReview(); return true; }
  var t = text.replace(/^(?:and|also|add|plus|put)\s+/i, '').trim(), m;
  if((m = t.match(/^(?:remove|take off|delete)\s+(.+)$/i))){ var w = m[1].toLowerCase().replace(/^the\s+/, ''); j.list = j.list.filter(function(x){ return x.toLowerCase().indexOf(w) < 0; }); agJobBuild(); return true; }
  if(j.who && j.list.length && !more && !/\d/.test(t)){ var known = docItems(t); if(!known.items.length && !known.ask.length) return false; }      // "looks good" is not a product
  if(!j.who){
    var fc = docFindCustomerIn(t);
    if((m = t.match(/^(?:for\s+|to\s+)?([^:,]+?)\s*(?::|,|\bwith\b)\s*(.+)$/i))){ j.who = m[1].trim(); t = m[2]; }
    else if(fc && !fc.before.trim()){ j.who = fc.c.name; t = fc.after; }
    else if((m = t.match(/^(?:for\s+|to\s+)?(\D+?)\s+(?:for\s+)?((?:n\$\s*|\$\s*)?\d.*)$/i))){ j.who = m[1].trim(); t = m[2]; }
    else { j.who = t.replace(/^(?:for|to)\s+/i, ''); t = ''; }
  }
  t = t.replace(/^[\s,:;\-]*(?:for\s+|of\s+|and\s+)?/i, '').trim();
  if(t) j.list = j.list.concat(t.split(/\s*(?:,|;|\+|\band\b)\s*/i).filter(Boolean));
  agJobBuild(); return true;
}
function agPlain(s){ return String(s || '').toLowerCase().replace(/\(demo\)/g, '').replace(/\s+/g, ' ').trim(); }
/* the product the owner picked for a short name ("bread") */
function agJobPick(product){ var j = _bzJob; if(j && j.open) agJobSaid({ act:'swap', items:[j.open.qty + ' ' + product] }); }
/* the other boxes on the form, asked one at a time: [key, question, form box] */
function agJobFields(kind){
  return kind === 'quote'
    ? [['contact', 'Customer phone, email or address?', 'dfContact'], ['valid', 'Valid until which date?', 'dfValid'], ['notes', 'Any notes for the quote?', 'dfNotes']]
    : [['contact', 'Customer contact, phone or address?', 'invBillContact'], ['tin', 'Customer TIN? Only needed for business customers.', 'invBillTin'], ['date', 'Invoice date?', 'invDate'],
       ['due', 'Due date?', 'invDue'], ['notes', 'Any notes on the invoice?', 'invNotes'], ['received', 'Amount received already?', 'invReceived']];
}
/* "today", "tomorrow", "in 14 days", "31/12/2026", "31 December": returns yyyy-mm-dd or '' */
function agDate(s){
  var t = String(s || '').toLowerCase().trim(), now = new Date(), m, d = null;
  var on = function(y, mo, day){ var x = new Date(y, mo, day); return x.getFullYear() === y && x.getMonth() === mo && x.getDate() === day ? x : null; };
  if(/^today$/.test(t)) d = now;
  else if(/^tomorrow$/.test(t)) d = new Date(Date.now() + 86400000);
  else if((m = t.match(/^(?:in\s+)?(\d{1,3})\s*days?$/))) d = new Date(Date.now() + Number(m[1]) * 86400000);
  else if((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) d = on(+m[1], m[2] - 1, +m[3]);
  else if((m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))) d = on(+m[3], m[2] - 1, +m[1]);
  else if((m = t.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,})(?:\s+(\d{4}))?$/))){
    var mo = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].slice(0, 3));
    if(mo > -1) d = on(m[3] ? +m[3] : now.getFullYear(), mo, +m[1]);
  }
  return d ? todayKey(d) : '';
}
function agJobPut(id, v){ var el = document.getElementById(id); if(el && v != null){ el.value = v; el.dispatchEvent(new Event('input', { bubbles:true })); } }
function agJobFill(){ var j = _bzJob; agJobFields(j.kind).forEach(function(f){ if(j.more[f[0]] != null) agJobPut(f[2], j.more[f[0]]); }); }
function agJobDoc(){ var j = _bzJob; return docSaleDocument(j.kind, j.who, j.list.join(', '), j.more); }
function agJobSave(){
  var jj = _bzJob; if(!jj || !jj.pending) return;
  /* what stands on the form is what is saved, also when the owner typed it there himself */
  agJobFields(jj.kind).forEach(function(f){ var el = document.getElementById(f[2]); if(!el) return; var v = String(el.value || '').trim(); if(f[0] === 'received'){ if(v !== '' && Number(v) >= 0) jj.more.received = Number(v); } else if(v) jj.more[f[0]] = v; else if(f[0] === 'notes') jj.more.notes = ''; });
  var p = agJobDoc(); if(!p.draft){ agDock(p.text, p.lines); return; }
  _bzJob = null; agDock(p.confirm() + ' ' + tr('What next?'));
}
/* what he already has is enough: the finished invoice or quote is shown at once, with Looks good, Add details and Cancel (owner, 2026-12-27) */
function agJobReview(problem){
  var j = _bzJob; if(!j) return; j.field = null;
  var d = agJobDoc(); if(!d.draft){ agDock(d.text, d.lines); return; }
  j.pending = d;
  var left = agJobFields(j.kind).some(function(f){ return j.more[f[0]] === undefined; }), more = tr('Add details'), quit = tr('Cancel');
  agDock((problem ? problem + ' ' : '') + tr(j.kind === 'quote' ? 'Here is the quote for' : 'Here is the invoice for') + ' [[' + d.draft.billToName + ']]. ' + tr('Nothing is saved yet. Is it right?'), d.lines, 'Looks good', agJobSave, (left ? [more] : []).concat([quit]), function(x){ if(x === quit) agDockSay('cancel'); else { _bzJob.asked = true; agJobNext(); } });
}
function agJobNext(problem){
  var j = _bzJob, f = agJobFields(j.kind).filter(function(x){ return j.more[x[0]] === undefined; })[0];
  if(f){
    j.field = f[0];
    var el = document.getElementById(f[2]), now = el ? el.value : '', hint = [], opts = ['Skip', 'Skip the rest'];
    if(now && f[0] !== 'date') hint.push('On the form now: ' + now);
    if(f[0] === 'date'){ hint.push('Today, or for example 31/12/2026'); opts = ['Today', 'Skip the rest']; }
    if(f[0] === 'due' || f[0] === 'valid'){ hint.push('For example: in 14 days, or 31/12/2026'); opts = ['In 7 days', 'In 14 days', 'In 30 days'].concat(opts); }
    if(f[0] === 'notes') opts = ['No note'].concat(opts);
    if(f[0] === 'received') opts = ['Paid in full'].concat(opts);
    hint = [];   /* the boxes show what is on the form now */
    if(j.pending && j.shown !== j.list.join('|')){ j.shown = j.list.join('|'); hint = j.pending.lines.slice(); }
    var rest = agJobFields(j.kind).filter(function(x){ return j.more[x[0]] === undefined; });
    _bzFormNext = { fields:rest.map(function(x){ var e = document.getElementById(x[2]), dt = /^(date|due|valid)$/.test(x[0]);
        /* owner, 2026-12-20 ("fixed dates, so no dates get mixed up"): a date box starts on the form's own date, or today for the invoice date,
           so it never shows an empty mm/dd/yyyy; the date in words is shown under it */
        return { key:x[0], label:x[1], type:dt ? 'date' : x[0] === 'received' ? 'number' : x[0] === 'notes' ? 'textarea' : 'text', value:(e && e.value) || (x[0] === 'date' ? todayKey() : ''),
          hint:x[0] === 'received' ? tr('For example 50, or type full') : '' }; }), submit:agJobAll };
    agDock((problem ? problem + ' ' : '') + tr('A few details for the') + ' [[' + j.kind + ']]. ' + tr('Fill in what you know and leave the rest empty, then tap Fill them in.'), hint, null, null, ['Skip the rest', tr('Cancel')], function(x){ if(x === tr('Cancel')) agDockSay('cancel'); else agJobAnswer(x); });
    return;
  }
  agJobReview();
}
/* all the details at once from the Blaze bar's boxes: the same checks as one by one, empty boxes keep what the form shows */
function agJobAll(vals){
  var j = _bzJob; if(!j || j.mail || j.form) return;
  var bad = [];
  agJobFields(j.kind).forEach(function(f){
    var key = f[0]; if(j.more[key] !== undefined || !(key in vals)) return;
    var t = vals[key], el = document.getElementById(f[2]);
    if(!t){ j.more[key] = key === 'notes' && el ? el.value : null; return; }
    if(key === 'date' || key === 'due' || key === 'valid'){ var dk = agDate(t); if(dk) j.more[key] = dk; else bad.push(f[1].replace(/\?$/, '')); return; }
    if(key === 'received'){ var full = /full|all|everything/i.test(t), n = Number(t.replace(/n\$|nad|\$|,|\s/gi, '')); if(!full && !(n >= 0)){ bad.push(f[1].replace(/\?$/, '')); return; } var dd = agJobDoc(); j.more[key] = full && dd.draft ? btItemsTotal(dd.draft.items) : n; return; }
    j.more[key] = t;
  });
  agJobFill(); agJobNext(bad.length ? tr('Please check') + ': ' + bad.join(', ') + '.' : '');
}
function agJobAnswer(text){
  var j = _bzJob; if(!j || !j.field) return;
  var key = j.field, t = String(text || '').trim(), skip = /^(skip|no|none|nothing|next|yes|ok(ay)?|keep( it)?)[.!]?$/i.test(t), v = t;
  if(/^skip (the )?(rest|all)[.!]?$/i.test(t)){ agJobFields(j.kind).forEach(function(f){ if(j.more[f[0]] === undefined) j.more[f[0]] = null; }); agJobNext(); return; }
  if(key === 'notes' && /^no( note)?s?[.!]?$/i.test(t)){ v = ''; skip = false; }
  if(skip){
    /* skipping the note keeps the standard note the form already shows */
    var el = key === 'notes' ? document.getElementById(agJobFields(j.kind).filter(function(f){ return f[0] === 'notes'; })[0][2]) : null;
    j.more[key] = el ? el.value : null;
  } else if(key === 'date' || key === 'due' || key === 'valid'){
    v = agDate(t); if(!v){ agJobNext('I did not understand that date.'); return; }
    j.more[key] = v;
  } else if(key === 'received'){
    var full = /full|all|everything/i.test(t), n = Number(t.replace(/n\$|nad|\$|,|\s/gi, ''));
    if(!full && !(t && n >= 0)){ agJobNext('Please give an amount.'); return; }
    var d = agJobDoc(); j.more[key] = full && d.draft ? btItemsTotal(d.draft.items) : n;
  } else j.more[key] = v;
  agJobFill(); agJobNext();
}
function agJobBuild(){ /* items first, then the other boxes */
  var j = _bzJob; j.field = null;
  if(!j.list.length){ j.pending = null; var q = agJobAsk(); agJobStartForm(); agDock(q[0], [q[1]]); return; }
  var d = agJobDoc();
  j.open = null;
  if(!d.draft){
    j.pending = null;
    if(/customers match/i.test(d.text)){ j.who = ''; agDock(d.text, [], null, null, d.lines, agDockSay); return; }
    if(agOpenFind()) return;
    j.list = []; agDock(d.text, d.lines); return;
  }
  j.pending = d; j.shown = '';
  closeModal();
  agWatchShow(function(){ if(j.kind === 'quote') openDocForm('quote', d.draft); else openInvoiceSheet(d.draft); agJobFill(); }, 'Filling in the ' + j.kind);
  if(j.asked) agJobNext(); else agJobReview();
}
function agDockSay(text){
  if(!State.session){ agDockClose(); return; }
  agDockThink();
  var df = _bzJob ? null : doFirst(text); if(df){ agDockShow(df, ''); return; }
  if(BZ_NEWS_RE.test(text)){ _bzJob = null; closeModal(); agNewsShow(agNewsList()); return; }
  if(!_bzJob && aiWebOn() && aiWebWanted(text)){ agDock('Let me look on the web.'); openAgentSheet(); var wq = document.getElementById('agQ'), wg = document.getElementById('agGo'); if(wq && wg){ wq.value = text; wg.click(); } return; }
  var em = agMailMatch(text);
  if(em){ agMailStart(em); return; }
  if(_bzJob && _bzJob.mail){
    if(/^(cancel|stop|never ?mind|forget it)\b/i.test(text)){ _bzJob = null; agDock('Cancelled. No email was sent.'); return; }
    agMailAnswer(text); return;
  }
  var fm = agFormMatch(text);
  if(fm){ agFormStart(fm); return; }
  if(_bzJob && _bzJob.rep){
    if(/^(cancel|stop|never ?mind|forget it)\b/i.test(text)){ _bzJob = null; agDock('Cancelled.'); return; }
    if(agPeriod(text)){ agReportAnswer(text); return; }
    _bzJob = null;
  }
  if(_bzJob && _bzJob.form){
    if(/^(cancel|stop|never ?mind|forget it)\b/i.test(text)){ _bzJob = null; closeModal(); agDock('Cancelled. Nothing was saved.'); return; }
    if(_bzJob.open){ var fa = agOpenRead(text); if(fa){ agJobSaid(fa); return; } }
    else if(agAsk(text, true)) agJobPark();      /* a new request in the middle of a form: it gets its own answer and the form waits */
    else if(_bzJob.field){ var fel = document.getElementById(_bzJob.field); if(fel && !agFits(fel.type === 'number' || fel.type === 'date' ? fel.type : 'text', text)){ agFormNext(tr(fel.type === 'date' ? 'I did not understand that date.' : 'Please give an amount in figures.')); return; } agFormAnswer(text); return; }
    else if(/^(yes|confirm|save( it)?|ok(ay)?)[.!]?$/i.test(text)){ agFormSave(); return; }
    else _bzJob = null;
  }
  var nj = agJobMatch(text);
  if(nj){
    _bzJob = { kind:nj.kind, who:'', list:[], pending:null, more:{}, field:null };
    closeModal(); closeAgentPanel();
    if(!agWatchOn()) try{ handleDrawerAction('tab-invoices'); }catch(e){}   /* when watching, Blaze's pointer goes there itself */
    if(nj.rest) agJobAdd(nj.rest); else { var q = agJobAsk(); agWatchShow(function(){ openInvoiceOrQuote(nj.kind); }, 'Opening a new ' + nj.kind); agJobStartForm(); agDock(q[0], [q[1]]); }
    return;
  }
  if(_bzJob && !_bzJob.form){
    if(/^(cancel|stop|never ?mind|forget it)\b/i.test(text) && !(_bzJob.open && /^forget it\W*$/i.test(text) && _bzJob.list.length > 1)){ _bzJob = null; closeModal(); agDock('Cancelled. Nothing was saved.'); return; }
    if(/^(yes|confirm|save( it)?|finish( it)?|done|create it|ok(ay)?|(?:it |that )?looks? (?:good|right|fine|ok(?:ay)?)|(?:it |that )?is (?:right|correct)|correct|perfect|ja|lyk goed|sieht gut aus)[.!]?$/i.test(text) && _bzJob.pending && !_bzJob.field){ agJobSave(); return; }
    if(_bzJob.pending && !_bzJob.field && /^(?:no|nope|nee|nein|not (?:yet|right)|wrong)[.!]?$/i.test(text)){ agJobReview(tr('Tell me what to change, for example: add 2 milk, or remove bread.')); return; }
    if(!/^(open|go to|show|send|record|how|what|why|where|who|when|which)\b/i.test(text) && agJobAdd(text)) return;
  }
  var r; try{ r = docSmartParse(text); }catch(e){ r = null; }
  var stuck = _bzJob && _bzJob.open, back = agJobBackName();
  if(stuck && (!r || /^I cannot do that one by myself yet|^I am not sure|did not understand/i.test(r.text))){ agOpenAsk(tr('I did not get that.')); return; }
  if(!r || /^I cannot do that one by myself yet|^I am not sure|did not understand/i.test(r.text) || (aiWebOn() && aiWebOverGuess(text, r))){
    if(!aiReady() && !(aiWebOn() && (aiWebWanted(text) || aiWebSoft(text)))){      /* nothing more to ask: he says so here, in the same bar */
      agDockShow({ text:tr('I am not sure what you mean. Did you want one of these?'), lines:[], ask:true, choices:tcMiss(text) }, back); return;
    }
    if(back) agDock(tr('Your answer is on my page.'), [], null, null, [back], function(){ closeModal(); agJobRedo(); }); else agDockClose();
    openAgentSheet(); var q2 = document.getElementById('agQ'), g = document.getElementById('agGo'); if(q2 && g){ q2.value = text; g.click(); } return;
  }
  agDockShow(r, back);
}
function agDockShow(r, back){
  if(r.ask && r.choices){ agDock(r.text, r.lines, null, null, r.choices.map(function(c){ return tr(c[0]); }).concat(back ? [back] : []), function(x){ if(back && x === back){ closeModal(); agJobRedo(); return; } var c = r.choices.filter(function(y){ return tr(y[0]) === x; })[0]; agDockSay(c ? c[1] : x); }); return; }
  agDock(r.text, r.lines, r.confirmLabel, r.confirm ? function(){ Promise.resolve().then(r.confirm).then(function(m){ agDock((m || 'Done.') + ' What next?'); }, function(){ agDock('That did not work. Nothing was changed.'); }); } : null, (r.next ? [r.next.label] : []).concat(back && !r.confirm ? [back] : []), function(x){ if(back && x === back){ closeModal(); agJobRedo(); } else if(r.next) agDockSay(r.next.say); });
  if(r.confirm) return;
  if(r.run) agWatchShow(r.run); else if(r.page && r.open !== false) handleDrawerAction(r.page); else if(r.go) openSmartSection(r.go);
}
function openInvoiceOrQuote(kind){ if(kind === 'quote') openDocForm('quote'); else openInvoiceSheet(); }
/* Pesa tells Blaze (2026-12-17): the app's own checks (smartAlerts) are handed to Blaze, who shows them and helps. Opening and drafting only:
   nothing is sent, saved or ordered without the owner's own tap. */
var BZ_NEWS_RE = /^(?:(?:blaze|pesa|please)[\s,]+)*(?:what(?:'s| is| does)?\s+(?:pesa\s+(?:say|saying)|(?:needs?|wants?)\s+(?:my\s+)?attention)|what\s+should\s+i\s+do(?:\s+(?:now|today|next))?|anything\s+(?:new|i should know)|(?:check|ask)\s+(?:with\s+)?pesa|news)[?!.]*$/i;
var _bzSeen = null;
function agNewsList(){
  try{
    if(!(State.session && isManagerOrOwner() && !isRestricted())) return [];
    var rank = { high:0, med:1, info:2 };
    return smartAlerts().filter(function(a){ return String(a.id).indexOf('agent-') !== 0; }).sort(function(a, b){ return (rank[a.level] == null ? 2 : rank[a.level]) - (rank[b.level] == null ? 2 : rank[b.level]); });
  }catch(e){ return []; }
}
function agNewsShow(list, head){
  var top = list.slice(0, 3);
  if(!top.length){ agDock('Pesa has nothing that needs your attention right now.'); return; }
  agDock(head || 'Pesa says these need your attention. Tap one and I will help.', top.map(function(a){ return a.title + (a.body ? ': ' + a.body : ''); }), null, null,
    top.map(function(a){ return a.title; }), function(t){ var a = top.filter(function(x){ return x.title === t; })[0]; if(a) agNewsHelp(a); });
}
function agNewsHelp(a){
  _bzJob = null; closeModal(); closeAgentPanel();
  if(a.id === 'reorder' && State.suppliers.length){
    var re = reorderSuggestions(), sid = (re.filter(function(r){ return r.product.supplierId; })[0] || { product:{} }).product.supplierId || State.suppliers[0].id;
    var items = re.filter(function(r){ return !r.product.supplierId || r.product.supplierId === sid; }).slice(0, 30).map(function(r){ return { productId:r.product.id, name:r.product.name, qty:r.qty, cost:Number(r.product.costPrice) || 0 }; });
    agWatchShow(function(){ openPOFormSheet(null, { supplierId:sid, items:items }); }, 'Drafting the order');
    agDock('I drafted a purchase order from what is running low. Check it, then save it yourself.'); return;
  }
  if(a.id === 'late' || a.id === 'overlimit'){
    var c = (a.id === 'late' ? lateCustomers() : overLimitCustomers())[0];
    if(c){
      agWatchShow(function(){
        openSendSheet(paymentReminderSendCtx(c));
        var sel = document.querySelector('#modalRoot select'); if(sel){ sel.value = 'c:' + c.id; sel.dispatchEvent(new Event('change', { bubbles:true })); }
      }, 'Preparing a reminder');
      agDock('A reminder for ' + c.name + ' is ready. Nothing is sent until you choose how to send it.'); return;
    }
  }
  if(a.id === 'reorder'){ agWatchShow(function(){ openReorderSheet(); }); agDock('Here is the reorder list. Add a supplier and I can draft the order for you.'); return; }
  if(a.go) openSmartSection(a.go); else if(a.page) handleDrawerAction(a.page);
  agDock(a.title + (a.body ? ': ' + a.body : ''));
}
/* Pesa speaks up on its own only when something NEW needs attention, and never in the middle of a job or while a form is open */
function agPesaCheck(force){
  if(!force && navigator.webdriver) return;
  if(agPageOpen()) return;   /* he is talking to somebody on his page */
  var st = State.settings || {};
  if(st.agentOff === true || !State.session || _bzJob) return;
  var list = agNewsList().filter(function(a){ return a.level !== 'info'; });
  var key = 'pesaBzSeen', seen = _bzSeen;
  if(!seen){ try{ seen = JSON.parse(sessionStorage.getItem(key) || '{}'); }catch(e){ seen = {}; } }
  var fresh = list.filter(function(a){ return seen[a.id] !== a.title; });
  if(!fresh.length) return;
  var root = document.getElementById('modalRoot');
  if(root && root.querySelector('.overlay')) return;   /* try again later */
  fresh.forEach(function(a){ seen[a.id] = a.title; }); _bzSeen = seen;
  try{ sessionStorage.setItem(key, JSON.stringify(seen)); }catch(e){}
  agNewsShow(fresh, 'Pesa just told me about this. Tap one and I will help.');
}
setInterval(function(){ try{ agPesaCheck(); }catch(e){} }, 45000);
/* ---- the other accounting documents (2026-12-17): Blaze asks for each box on the real form, fills it, and presses its Save
   button only after Confirm. Reports are opened for the owner to pick the period. ---- */
var BZ_FORM_PRE = '^(?:(?:please|blaze|can you|could you|i want you to|i need you to)[\\s,]+)*(?:i\\s+(?:need|want)|give|draw\\s+up|make|create|prepare|write|dra[a-z]{0,3}|generate|gene?rate|do|raise|start|new|add|record|capture|open|show|print|get)\\s+(?:me\\s+)?(?:(?:a|an|the|new)\\s+)*';
function agForms(){
  return [
    { k:'sinv', re:'supplier\\s+(?:invoice|bill)', name:'supplier invoice', who:'supplier', open:function(x){ openSupplierInvoiceSheet(x.id); }, save:'siSave' },
    { k:'spay', re:'(?:supplier\\s+payment|payment\\s+to\\s+(?:a\\s+)?supplier)', name:'supplier payment', who:'supplier', open:function(x){ openSupplierPaymentSheet(x.id); }, save:'spSave', need:'spAmt' },
    { k:'cpay', re:'(?:(?:customer\\s+)?payment(?:\\s+from\\s+(?:a\\s+)?customer)?|customer\\s+payment)', name:'customer payment', who:'customer', open:function(x){ openPaymentSheet(x); }, save:'paySave', need:'payAmt' },
    { k:'po', re:'(?:purchase\\s+order|order\\s+to\\s+(?:a\\s+)?supplier)', name:'purchase order', who:'supplier', items:true, open:function(x, items){ openPOFormSheet(null, { supplierId:x.id, items:items }); }, save:'poSaveBtn' },
    { k:'exp', re:'expense(?:\\s+(?:voucher|record|claim))?', name:'expense', open:function(){ openExpenseSheet(); }, save:'efSave', need:'efAmt' },
    { k:'stmt', re:'(?:customer\\s+)?statement(?:\\s+of\\s+account)?', name:'statement', who:'customer', view:true, open:function(x){ openStatementSheet(x); } }
  ];
}
var BZ_REPORTS = [['vat', /\bvat\b/, 'VAT return figures'], ['journal', /\bjournal\b/, 'Journal'], ['tb', /trial balance/, 'Trial balance'],
  ['pack', /(accounting pack|income statement|balance sheet|profit (?:and|&) loss|financial statements?|cash ?flow|management accounts)/, 'Monthly accounting pack']];
/* common spelling slips in document names */
function agTypos(t){
  return String(t || '').replace(/\btr(?:ail|ial|iel|aial|il)\b(?=\s+bal)/gi, 'trial').replace(/\bbal(?:ence|ane|nce)\b/gi, 'balance').replace(/\b(?:jornal|journel|jounal)\b/gi, 'journal')
    .replace(/\b(?:statment|statemnt|stament)(s?)\b/gi, 'statement$1').replace(/\b(?:expence|expens)\b/gi, 'expense').replace(/\b(?:recipt|reciept)\b/gi, 'receipt').replace(/\b(?:quatation|qoutation)\b/gi, 'quotation').replace(/\b(?:suplier|supllier)\b/gi, 'supplier');
}
/* "december 2026", "dec", "last month", "this month", "2026-12", "12/2026": returns yyyy-mm or '' */
function agPeriod(s){
  var t = String(s || '').toLowerCase(), now = new Date(), key = function(y, m){ return y + '-' + String(m + 1).padStart(2, '0'); }, m;
  if(/\b(this|current)\s+month\b|\bso far\b/.test(t)) return key(now.getFullYear(), now.getMonth());
  if(/\b(last|previous)\s+month\b/.test(t)){ var p = new Date(now.getFullYear(), now.getMonth() - 1, 1); return key(p.getFullYear(), p.getMonth()); }
  if((m = t.match(/\b(20\d\d)-(0?[1-9]|1[0-2])\b/))) return key(+m[1], m[2] - 1);
  if((m = t.match(/\b(0?[1-9]|1[0-2])\/(20\d\d)\b/))) return key(+m[2], m[1] - 1);
  if((m = t.match(/\b(jan(?:uary)?|feb(?:ruary|uary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember|emeber)?)\b(?:\s+(20\d\d))?/))){
    var mo = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[1].slice(0, 3));
    return key(m[2] ? +m[2] : (mo > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear()), mo);
  }
  return '';
}
function agReportOpen(rep, period){
  var nowKey = agPeriod('this month');
  if(period && period > nowKey){ _bzJob = { rep:rep }; agDock('That month has not happened yet. Which month do you want?', [], null, null, ['This month', 'Last month'], agReportAnswer); return; }
  if(!period){ _bzJob = { rep:rep }; agDock('Which month must the [[' + rep[2] + ']] be for?', ['For example: December 2026'], null, null, ['This month', 'Last month'], agReportAnswer); return; }
  _bzJob = null; closeModal();
  agWatchShow(function(){
    openAcctDocSheet(rep[0]);
    var pick = document.getElementById('adPick'), go = document.getElementById('adPickGo');
    if(pick && go){ pick.value = period; go.click(); }
  }, 'Preparing the ' + rep[2]);
  agDock(rep[2] + ' for ' + acctLabelOf(period) + ' is on the screen. What next?');
}
function agReportAnswer(text){
  var j = _bzJob; if(!j || !j.rep) return;
  var p = agPeriod(text);
  if(!p){ agDock('I need a month. For example: December 2026, or tap one.', [], null, null, ['This month', 'Last month'], agReportAnswer); return; }
  agReportOpen(j.rep, p);
}
/* "generate a report / document / financial statements" without saying which one: ask */
var BZ_DOCS = ['Invoice', 'Quote', 'Expense', 'Supplier invoice', 'Purchase order', 'Customer payment', 'Supplier payment', 'Statement', 'Trial balance', 'Journal', 'VAT figures', 'Accounting pack'];
function agAskWhich(){
  _bzJob = null; closeModal(); closeAgentPanel();
  agDock('Which document must I generate? Tap one.', [], null, null, BZ_DOCS, function(o){ agDockSay('generate ' + o.toLowerCase()); });
}
/* only a bare request starts the questions; a command that already carries the details goes to the page agents */
function agFormMatch(t){
  var s = agTypos(t).trim().replace(/[?!.]+$/, ''), pre = new RegExp(BZ_FORM_PRE, 'i');
  if(!pre.test(s)) return null;
  var rest = s.replace(pre, '');
  var rep = BZ_REPORTS.filter(function(r){ return r[1].test(rest.toLowerCase()); })[0];
  if(rep && !/\b(e-?mail|send)\b/i.test(rest)) return { report:rep, period:agPeriod(rest) };
  if(/^(?:(?:financial|accounting|business)\s+)?(?:report|document|doc|statements|books|accounts)s?(?:\s+for\s+.*)?$/i.test(rest) && !/\b(?:statements?\s+for\s+(?!(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|this|last|20)))/i.test(rest)) return { which:true };
  var list = agForms();
  for(var i = 0; i < list.length; i++){
    var m = rest.match(new RegExp('^' + list[i].re + '(?:\\s+(?:for|to|from)\\s+(.+))?$', 'i'));
    if(m) return { def:list[i], who:(m[1] || '').trim() };
  }
  return null;
}
function agFormStart(fm){
  if(fm.which){ agAskWhich(); return; }
  _bzJob = null; closeModal(); closeAgentPanel();
  if(!(State.session && isManagerOrOwner())){ agDock('Only the owner or a manager can do that.'); return; }
  if(fm.report){ agReportOpen(fm.report, fm.period); return; }
  _bzJob = { form:fm.def, x:null, list:[], done:{}, field:null, shown:false };
  if(fm.def.who){ if(fm.who){ _bzJob.field = 'who'; agFormAnswer(fm.who); } else agFormAskWho(); } else agFormNext();
}
function agFormAskWho(){
  var j = _bzJob, all = (j.form.who === 'supplier' ? State.suppliers : State.customers) || [];
  j.field = 'who';
  if(!all.length){ _bzJob = null; agDock('There is no ' + j.form.who + ' saved yet. Add one first, then ask me again.'); return; }
  agDock('Which ' + j.form.who + ' is the ' + j.form.name + ' for?', [], null, null, all.slice(0, 8).map(function(c){ return c.name; }), agFormAnswer);
}
/* the next box on the open form that has not been asked */
function agFormBoxes(){
  var ov = document.querySelector('#modalRoot .overlay'); if(!ov) return [];
  return Array.prototype.filter.call(ov.querySelectorAll('.field input, .field select, .field textarea, .ae-row input, .ae-row select, .ae-row textarea'), function(el){
    return el.id && !el.disabled && el.offsetParent !== null && !/^(checkbox|radio|file|search|hidden|button)$/.test(el.type) && !/Search$|^poProdSelect$|^poQty$|^poCost$/.test(el.id);
  });
}
function agFormLabel(el){ var f = el.closest('.field, .ae-row'), l = f && f.querySelector('label'); return (l ? l.textContent : el.placeholder || el.id).replace(/\s*\((?:N\$, )?optional\)/i, '').trim(); }
function agFormNext(problem){
  var j = _bzJob; if(!j || !j.form) return;
  if(!j.shown){
    j.shown = true;
    agWatchShow(function(){ j.form.open(j.x, j.list); }, 'Opening the ' + j.form.name);
  }
  if(j.form.view){ _bzJob = null; agDock('This is the ' + j.form.name + ' for ' + j.x.name + '. Choose the period, then download, print or send it.'); return; }
  var el = agFormBoxes().filter(function(e){ return !j.done[e.id]; })[0];
  if(el){
    j.field = el.id;
    var isSel = el.tagName === 'SELECT', now = isSel ? (el.options[el.selectedIndex] || {}).text : el.value, opts = ['Skip', 'Skip the rest'], hint = now ? ['On the form now: ' + now] : [];
    if(isSel && el.options.length <= 8) opts = Array.prototype.map.call(el.options, function(o){ return o.text; }).concat(opts);
    if(el.type === 'date') opts = ['Today'].concat(opts);
    hint = [];   /* the boxes show what is on the form now */
    var boxes = agFormBoxes().filter(function(e){ return !j.done[e.id]; });
    _bzFormNext = { fields:boxes.map(function(e){ var sel = e.tagName === 'SELECT';
        return { key:e.id, label:agFormLabel(e) + '?', type:sel ? 'select' : e.type === 'date' ? 'date' : e.type === 'number' ? 'number' : e.tagName === 'TEXTAREA' ? 'textarea' : 'text', value:e.value,
          options:sel ? Array.prototype.map.call(e.options, function(o){ return [o.value, o.text]; }) : null, hint:e.id === j.form.need ? tr('Needed') : '' }; }), submit:agFormAll };
    agDock((problem ? problem + ' ' : '') + tr('Fill in the') + ' [[' + j.form.name + ']]: ' + tr('answer what you know and leave the rest empty, then tap Fill them in.'), hint, null, null, ['Skip the rest', tr('Cancel')], function(x){ if(x === tr('Cancel')) agDockSay('cancel'); else agFormAnswer(x); });
    return;
  }
  j.field = null;
  var lines = agFormBoxes().map(function(e){ var v = e.tagName === 'SELECT' ? (e.options[e.selectedIndex] || {}).text : e.value; return v ? agFormLabel(e) + ': ' + v : ''; }).filter(Boolean);
  if(j.form.items) lines = j.list.map(function(i){ return i.qty + ' x ' + i.name; }).concat(lines);
  agDock('Check the ' + j.form.name + ', then tap Confirm to save it.', lines, 'Confirm, save the ' + j.form.name, agFormSave);
}
function agFormSave(){
  var j = _bzJob; if(!j || !j.form) return;
  var b = document.getElementById(j.form.save), name = j.form.name;
  if(!b){ _bzJob = null; agDock('The form was closed, so nothing was saved. Ask me again.'); return; }
  _bzJob = null; b.click();
  setTimeout(function(){
    if(!b.isConnected || b.offsetParent === null) agDock('The ' + name + ' is saved. What next?');
    else { _bzJob = j; agDock('The form did not save. Check the message on it, then tap Confirm again.', [], 'Confirm, save the ' + name, agFormSave); }
  }, 900);
}
/* the open form's boxes all at once: each value goes into its box with the same checks as one by one */
function agFormAll(vals){
  var j = _bzJob; if(!j || !j.form) return;
  var bad = [];
  agFormBoxes().filter(function(e){ return !j.done[e.id] && (e.id in vals); }).forEach(function(el){
    var t = vals[el.id], lab = agFormLabel(el);
    if(el.tagName === 'SELECT'){ if(t !== el.value){ agJobPut(el.id, t); el.dispatchEvent(new Event('change', { bubbles:true })); } j.done[el.id] = 1; return; }
    if(!t){ if(el.id === j.form.need && !(Number(el.value) > 0)){ bad.push(lab); return; } j.done[el.id] = 1; return; }
    if(el.type === 'date'){ var dk = agDate(t); if(!dk){ bad.push(lab); return; } agJobPut(el.id, dk); }
    else if(el.type === 'number'){ var n = t.replace(/n\$|nad|\$|,|\s/gi, ''); if(!/^\d+(\.\d+)?$/.test(n) || (el.id === j.form.need && !(Number(n) > 0))){ bad.push(lab); return; } agJobPut(el.id, n); }
    else agJobPut(el.id, t);
    j.done[el.id] = 1;
  });
  j.field = null; agFormNext(bad.length ? tr('Please check') + ': ' + bad.join(', ') + '.' : '');
}
function agFormAnswer(text){
  var j = _bzJob; if(!j || !j.form) return;
  var t = String(text || '').trim();
  if(j.field === 'who'){
    var all = (j.form.who === 'supplier' ? State.suppliers : State.customers) || [], q = t.toLowerCase();
    var hit = all.filter(function(c){ return String(c.name).toLowerCase() === q; });
    if(!hit.length) hit = all.filter(function(c){ return String(c.name).toLowerCase().indexOf(q) > -1; });
    if(hit.length !== 1){ agFormAskWho(); return; }
    j.x = hit[0]; j.field = null;
    if(j.form.items){ j.field = 'items'; agDock('What must be on the order for ' + j.x.name + '?', ['For example: 10 bread and 5 milk']); return; }
    agFormNext(); return;
  }
  if(j.field === 'items'){
    j.raw = t.split(/\s*(?:,|;|\+|\band\b)\s*/i).filter(Boolean); agOrderBuild(); return;
  }
  var el = document.getElementById(j.field);
  if(!el){ _bzJob = null; agDock('The form was closed, so nothing was saved. Ask me again.'); return; }
  if(/^skip (the )?(rest|all)[.!]?$/i.test(t)){
    if(j.form.need && !(Number((document.getElementById(j.form.need) || {}).value) > 0)){ j.field = j.form.need; agDock('I still need the amount. How much?'); return; }
    agFormBoxes().forEach(function(e){ j.done[e.id] = 1; }); agFormNext(); return;
  }
  if(/^(skip|no|none|next|keep( it)?|ok(ay)?|yes)[.!]?$/i.test(t)){
    if(el.id === j.form.need && !(Number(el.value) > 0)){ agFormNext('I need this one.'); return; }
  } else if(el.tagName === 'SELECT'){
    var o = Array.prototype.filter.call(el.options, function(x){ return x.text.toLowerCase() === t.toLowerCase(); })[0] || Array.prototype.filter.call(el.options, function(x){ return x.text.toLowerCase().indexOf(t.toLowerCase()) > -1; })[0];
    if(!o){ agFormNext('That is not on the list.'); return; }
    agJobPut(el.id, o.value); el.dispatchEvent(new Event('change', { bubbles:true }));
  } else if(el.type === 'date'){
    var dk = agDate(t); if(!dk){ agFormNext('I did not understand that date.'); return; } agJobPut(el.id, dk);
  } else if(el.type === 'number'){
    var n = t.replace(/n\$|nad|\$|,|\s/gi, ''); if(!/^\d+(\.\d+)?$/.test(n) || (el.id === j.form.need && !(Number(n) > 0))){ agFormNext('Please give an amount in figures.'); return; } agJobPut(el.id, n);
  } else agJobPut(el.id, t);
  j.done[el.id] = 1; j.field = null; agFormNext();
}
/* ---- email on request (2026-12-17): "send an email", "email Maria", "email the last invoice to Maria". Blaze asks for whatever is
   missing (who, address, what to say) and then hands the job to the Email agent, which sends only after the Send tap. ---- */
var BZ_MAIL_RE = /^(?:(?:please|blaze|can you|could you|i want you to|i need you to|i want to|i need to)[\s,]+)*(?:(?:send|write|dra[a-z]{0,3}|compose|create|prepare)\s+(?:an?\s+|the\s+)?(?:e-?mail|mail)\b|e-?mail\b(?!\s+(?:settings|setup|alerts?|notifications?))|(?:send|forward)\b(?=.*\bby\s+e-?mail\b))(.*)$/i;
function agMailMatch(t){
  if(typeof paEmailAct !== 'function') return null;
  var s = String(t || '').trim(), m = s.match(BZ_MAIL_RE); if(!m) return null;
  var rest = m[1].replace(/\bby\s+e-?mail\b/i, ' '), body = '';
  var b = rest.match(/\b(?:saying(?: that)?|that says|to say|and say|telling (?:them|him|her)(?: that| to)?)\s*:?\s+([\s\S]+)$/i);
  if(b){ body = b[1].trim(); rest = rest.slice(0, b.index); }
  var to = paEmailIn(rest); if(to) rest = rest.replace(to, ' ');
  var kind = (rest.match(/\b(invoice|receipt|quotation|quote|statement)s?\b/i) || [])[1] || '';
  var num = (rest.match(/\b[A-Z]{2,4}-\d+\b/i) || [])[0] || '';
  var who = rest.replace(/\b(?:the|my|a|an|last|latest|invoice|receipt|quotation|quote|statement)s?\b/gi, ' ').replace(/\b[A-Z]{2,4}-\d+\b/i, ' ').replace(/^\s*(?:to|for)\b/i, ' ').replace(/\b(?:to|for)\s*$/i, ' ').replace(/\b(?:to|for)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return { to:to, who:who, kind:kind.toLowerCase(), num:num, body:body };
}
function agMailStart(m){
  _bzJob = { mail:m }; closeModal(); closeAgentPanel();
  if(!(State.session && isManagerOrOwner())){ _bzJob = null; agDock('Only the owner or a manager can send email.'); return; }
  if(!m.to && m.who) agMailWho(m.who);
  else agMailNext();
}
function agMailWho(name){
  var j = _bzJob, m = j.mail, q = String(name).toLowerCase().replace(/^(?:to|for)\s+/, ''), all = (State.customers || []).concat(State.suppliers || []);
  var hit = all.filter(function(c){ return String(c.name).toLowerCase() === q; });
  if(!hit.length) hit = all.filter(function(c){ return (' ' + String(c.name).toLowerCase()).indexOf(' ' + q) > -1; });
  if(hit.length > 1){ j.field = 'who'; agDock('Which one do you mean?', [], null, null, hit.slice(0, 6).map(function(c){ return c.name; }), agMailAnswer); return; }
  if(hit.length === 1){
    m.who = hit[0].name;
    if(hit[0].email){ m.to = hit[0].email; agMailNext(); return; }
    j.field = 'to'; agDock(hit[0].name + ' has no email address saved. What is the address?'); return;
  }
  m.who = ''; agMailNext('I could not find ' + name + '.');
}
function agMailNext(problem){
  var j = _bzJob, m = j.mail;
  if(!m.to && !m.kind && !m.body && !problem){
    j.field = 'who';
    _bzFormNext = { fields:[{ key:'to', label:tr('Who must the email go to?'), type:'text', hint:tr('An address, or a customer name') }, { key:'body', label:tr('What must the email say?'), type:'textarea' }],
      submit:function(v){ var jj = _bzJob; if(!jj || !jj.mail) return; if(v.body) jj.mail.body = v.body; var a = paEmailIn(v.to); if(a){ jj.mail.to = a; agMailNext(); } else if(v.to) agMailWho(v.to); else agMailNext(); } };
    agDock(tr('Who must the email go to, and what must it say?'), [], null, null, null, agMailAnswer); return;
  }
  if(!m.to){
    j.field = 'who';
    var known = (State.customers || []).filter(function(c){ return c.email; }).slice(0, 6).map(function(c){ return c.name; });
    agDock((problem ? problem + ' ' : '') + 'Who must the email go to? Type the address or a customer name.', [], null, null, known, agMailAnswer); return;
  }
  if(!m.kind && !m.body){ j.field = 'body'; agDock('What must the email to ' + m.to + ' say?'); return; }
  var t = m.kind ? 'email ' + (m.kind === 'statement' ? 'statement for ' + m.who : 'the ' + m.kind + ' ' + (m.num || m.who || 'last ' + m.kind)) + ' to ' + m.to : 'email ' + m.to + ' saying ' + m.body;
  if(m.kind === 'statement' && !m.who){ j.field = 'cust'; agDock('Whose statement?', [], null, null, (State.customers || []).slice(0, 6).map(function(c){ return c.name; }), agMailAnswer); return; }
  _bzJob = null;
  var r = paEmailAct(t, paLow(t));
  if(!r){ agDock('I could not prepare that email. Try: email name@mail.com saying the order is ready.'); return; }
  if(typeof _paMail !== 'undefined' && _paMail){ _paMail = null; _bzJob = j; j.field = 'doc'; agDock(r.text.replace(/^[^:]+: /, '')); return; }
  if(r.confirm) agDock(r.text, r.lines, r.confirmLabel, function(){ Promise.resolve().then(r.confirm).then(function(x){ agDock((x || 'Done.') + ' What next?'); }, function(){ agDock('That did not work. Nothing was sent.'); }); });
  else agDock(r.text, r.lines);
}
function agMailAnswer(text){
  var j = _bzJob; if(!j || !j.mail) return;
  var m = j.mail, t = String(text || '').trim(), addr = paEmailIn(t);
  if(j.field === 'who'){ if(addr){ m.to = addr; agMailNext(); } else agMailWho(t); return; }
  if(j.field === 'to'){ if(!addr){ agDock('That is not an email address. Type it like name@mail.com.'); return; } m.to = addr; agMailNext(); return; }
  if(j.field === 'body'){ m.body = t; agMailNext(); return; }
  if(j.field === 'cust'){ m.who = t; agMailNext(); return; }
  if(j.field === 'doc'){ var n = (t.match(/\b[A-Z]{2,4}-\d+\b/i) || [])[0]; if(n) m.num = n; else m.who = /\b(last|latest)\b/i.test(t) ? '' : t; if(/\b(last|latest)\b/i.test(t)) m.num = ''; agMailNext(); }
}
function agentParse(raw){
  var text = String(raw || '').trim(), q = text.toLowerCase().replace(/[?!.]+$/, ''), m, p;
  if(!q) return { text:'Type or say what you need, for example: how much did I sell today?' };
  var staff = true; try{ staff = isManagerOrOwner(); }catch(e){}
  if(!staff) return { text:'The assistant helps owners and managers.' };
  var rem = text.match(/^(?:please\s+)?remember(?:\s+that)?[:\s]+(.{3,300})$/i);
  if(rem){ var note = rem[1].trim(); return { text:'Save this note? It stays on this phone and you can delete it any time.', lines:[note], confirm:function(){ aiNoteAdd(note); return 'Saved. See and delete notes under Pesa AI, My saved notes.'; } }; }
  if(/^(what do you remember|what have you remembered|show (my )?(saved )?notes|my saved notes|forget (everything|all))$/.test(q)) return { text:'Opening your saved notes. You can edit or delete any of them there.', go:'ainotes', open:true };

  // removals are never done from here
  if(/^(delete|remove|erase|clear|wipe)\b/.test(q)) return { text:'Removing records needs a manager or owner password and a reason, so I will not do it from here. Open the page and remove it there.', go:'', pages:AGENT_PAGES.filter(function(x){ return x[0].test(q); }).slice(0, 1) };

  // quotes, invoices, reports, reminders and letters
  var mso = ms365Parse(text); if(mso) return mso;
  var sn = agentSendNamed(text); if(sn) return sn;
  var dm = agentDraftMessage(text); if(dm) return dm;
  var dd = agentDraftDocument(text); if(dd) return dd;
  var dq = docsAiParse(text); if(dq) return dq;
  // add an expense
  if((m = q.match(/\b(add|record|log|capture)\b.*\bexpense\b/)) || /^(paid|spent)\b/.test(q)){
    var amt = agentNum(q.replace(/expense/g, ''));
    if(!isFinite(amt) || amt <= 0) return { text:'How much was the expense? For example: add expense 150 for transport.' };
    var cat = (EXPENSE_CATEGORIES || []).find(function(c){ return q.indexOf(c.toLowerCase().split('/')[0]) > -1; }) || 'Other';
    var note = (q.match(/\bfor\s+(.+)$/) || [])[1] || ''; if(note && cat.toLowerCase().indexOf(note.toLowerCase()) === 0) note = '';
    return { text:'Record an expense of ' + fmtMoney(amt) + ' under ' + cat + (note ? ' (' + note + ')' : '') + '?', confirm:function(){
      refs.expenses.doc().set({ category:cat, amount:amt, note:note, paidFrom:'Cash drawer', ref:'', createdAt:new Date().toISOString() });
      logAudit('create', 'expense', null, 'Pesa AI Assistant added expense ' + fmtMoney(amt) + ' (' + cat + ') at the owner request'); syncNowSafe();
      return 'Expense recorded.';
    } };
  }
  // send a message or an instruction to staff
  if((m = q.match(/^(?:send (?:a )?message to|message|tell|instruct|notify|ask)\s+(everyone|all(?: employees| staff)?|[a-z]+)\b[\s:,]*(?:to |that )?(.*)$/)) && m[2] && !/^(me|us|you|him|her|them|it|about|what|how|why|who|when|where|if|my|a|the|this|that)$/.test(m[1])){
    var all = /^(everyone|all)/.test(m[1]), who = all ? null : agentFindUser(m[1]);
    if(!all && !who) return { text:'I could not find a staff member called ' + m[1] + '. Check the name under Employee tracking.' };
    var body = text.slice(text.toLowerCase().indexOf(m[2])), instr = /^(tell|instruct|ask)\b/.test(q);
    return { text:'Send ' + (instr ? 'an instruction' : 'a message') + ' to ' + (who ? who.name : 'all employees') + ': "' + body + '"?', confirm:function(){
      var me = State.session ? State.session.name : 'the owner';
      refs.messages.add({ to: who ? who.id : 'all', toName: who ? who.name : 'All employees', fromId:AGENT_ID, fromName:AGENT_NAME, kind: instr ? 'instruction' : 'message', urgent:false,
        title: instr ? 'Instruction from ' + me : 'Message from ' + me, body:body, readBy:{}, createdAt:new Date().toISOString() });
      logAudit('other', 'message', null, 'Pesa AI Assistant sent a message to ' + (who ? who.name : 'all employees') + ' for ' + me); syncNowSafe();
      return 'Sent.';
    } };
  }
  // add a product
  if((m = q.match(/^(?:add|create|new)\s+(?:a\s+|new\s+)?product\s+(.+)$/))){
    var rest = m[1], nm = rest.split(/\s+(?:price|sell|selling|cost|stock|qty|quantity|at|for)\b/)[0].trim();
    var sell = agentMoneyAfter(rest, 'price|sell|selling|at|for'), cost = agentMoneyAfter(rest, 'cost'), qty = agentMoneyAfter(rest, 'stock|qty|quantity');
    if(!nm || !isFinite(sell)) return { text:'Tell me the name and the selling price, for example: add product Bread price 18 cost 12 stock 20.' };
    var nice = nm.replace(/\b\w/g, function(c){ return c.toUpperCase(); });
    if((State.products || []).some(function(x){ return String(x.name).toLowerCase() === nm; })) return { text:nice + ' is already in your stock list.', go:'tab-stock', label:'Open Stock' };
    return { text:'Add product ' + nice + ' at ' + fmtMoney(sell) + (isFinite(cost) ? ', cost ' + fmtMoney(cost) : '') + (isFinite(qty) ? ', stock ' + qty : '') + '?', confirm:function(){
      var nq = isFinite(qty) ? Math.round(qty) : 0, cp = isFinite(cost) ? cost : 0;
      if(nq) recordStockMove('manual', nq, nq * cp, nq * sell, 'Added ' + nice);
      refs.products.doc().set({ name:nice, category:'', unit:'', costPrice:cp, sellPrice:sell, stockQty:nq, lowStock:null, barcode:'', expiryDate:'', supplierId:'', createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() });
      logAudit('create', 'product', null, 'Pesa AI Assistant added ' + nice + ' at the owner request'); syncNowSafe();
      return nice + ' added.';
    } };
  }
  // add stock to a product
  if((m = q.match(/^(?:add|receive|restock|received)\s+(\d+)\s+(?:more\s+|units?\s+of\s+|stock\s+(?:to|for|of)\s+)?(.+)$/)) && (p = agentFindProduct(m[2]))){
    var add = parseInt(m[1], 10);
    return { text:'Add ' + add + ' to the stock of ' + p.name + ' (now ' + (p.stockQty || 0) + ', would be ' + ((p.stockQty || 0) + add) + ')?', confirm:function(){
      recordStockMove('manual', add, add * (p.costPrice || 0), add * (p.sellPrice || 0), 'Added stock to ' + p.name);
      refs.products.doc(p.id).update({ stockQty:(p.stockQty || 0) + add, updatedAt:new Date().toISOString() });
      logAudit('update', 'product', p.id, 'Pesa AI Assistant added ' + add + ' stock to ' + p.name); syncNowSafe();
      return 'Stock updated.';
    } };
  }
  // change a price
  if((m = q.match(/(?:set|change|update|make)\s+(?:the\s+)?(?:selling\s+)?price\s+(?:of\s+|for\s+)?(.+?)\s+(?:to|at)\s+n?\$?\s*(\d+(?:[.,]\d+)?)$/)) && (p = agentFindProduct(m[1]))){
    var np = parseFloat(m[2].replace(',', '.'));
    return { text:'Change the price of ' + p.name + ' from ' + fmtMoney(p.sellPrice || 0) + ' to ' + fmtMoney(np) + '?', confirm:function(){
      refs.products.doc(p.id).update({ sellPrice:np, updatedAt:new Date().toISOString() });
      logAudit('update', 'product', p.id, 'Pesa AI Assistant changed the price of ' + p.name + ' to ' + fmtMoney(np)); syncNowSafe();
      return 'Price changed.';
    } };
  }
  // put something in the cart
  if((m = q.match(/^(?:sell|add to (?:the )?cart|ring up)\s+(?:(\d+)\s+)?(.+)$/)) && (p = agentFindProduct(m[2]))){
    var n = Math.max(1, parseInt(m[1] || '1', 10));
    return { text:'Put ' + n + ' x ' + p.name + ' (' + fmtMoney(p.sellPrice || 0) + ' each) in the cart and open Sell?', confirm:function(){
      for(var i = 0; i < n; i++) addToCart(p.id);
      setTab('sell'); return 'In the cart. Take payment on the Sell page.';
    }, keepOpen:false };
  }
  // jobs the assistant runs itself
  if(/\b(back ?up)\b/.test(q) && /\b(make|do|run|take|create|now)\b|^back ?up/.test(q)){
    return { text:'Make a backup of your shop records on this device now?', confirm:function(){ return Backups.make('Pesa AI Assistant').then(function(){ return 'Backup saved.'; }, function(){ return 'The backup could not be saved.'; }); } };
  }
  if(/\b(file|close|run|do)\b.*\b(month|accounts|books)\b|month end|file (the )?accounts/.test(q)){
    return { text:'File every finished month in Accountant now (trial balance, income statement, VAT working figures, each with its fingerprint)?', confirm:function(){
      return acctFileMissing('agent').then(function(n){ return n ? n + ' month' + (n === 1 ? '' : 's') + ' filed. Open Accountant to review.' : 'Nothing to file: every finished month is already filed.'; }, function(){ return 'Filing did not finish. Try again from Accountant.'; });
    } };
  }
  if(/\b(check|scan|audit|watch)\b.*\b(risk|till|fraud|anomal|suspicious|problems?)\b|risk check|run (the )?checks?/.test(q)){
    var f = agentRiskFindings();
    agentTick('asked');
    return f.length ? { text:f.length + ' sign' + (f.length === 1 ? '' : 's') + ' worth checking.', lines:f.map(function(x){ return x.title + '. ' + x.body; }), go:'risk', label:'Open risk warnings' } : { text:'I checked your tills, removals and prices. Nothing unusual found.' };
  }
  if(/reorder|restock|running low|low stock|what should i (order|buy)/.test(q) && !/^add\b/.test(q) && !/\b(message|whatsapp|sms|text|saying|email)\b/.test(q)){
    var ro = reorderSuggestions().slice(0, 8);
    if(!ro.length) return { text:'Nothing needs reordering right now.' };
    return { text:ro.length + ' product' + (ro.length === 1 ? '' : 's') + ' need restocking, most urgent first.', lines:ro.map(function(r){ return r.product.name + ': ' + r.stock + ' left, suggest ' + r.qty; }), go:'reorder', label:'Open reorder list' };
  }
  // open a page
  var nav = /^(open|go to|goto|show me the|take me to|launch|view|start)\b/.test(q) || q.split(/\s+/).length <= 3;
  if(nav){
    var pg = AGENT_PAGES.find(function(x){ return x[0].test(q); });
    if(pg){ if(/^(alerts?|alert centre)$/.test(q)) return { text:'Opening the Alert centre.', go:'alerts', open:true }; return { text:'Opening ' + pg[2] + '.', page:pg[1], open:true }; }
    if(/alert/.test(q)) return { text:'Opening the Alert centre.', go:'alerts', open:true };
  }
  // offline analysis: forecasts, comparisons, unusual days, weekday patterns and price what ifs (no AI service, no internet)
  try{ var la = localAnswer(text); if(la) return la; }catch(e){}
  // questions about the shop
  var r = brainAnswer(text);
  if(r && !/^I did not understand/.test(r.text)) return r;
  var pg2 = AGENT_PAGES.find(function(x){ return x[0].test(q); });
  if(pg2) return { text:(/^(?:please\s+)?(?:add|send|make|create|record|change|update|write|draft|set|pay|order|print|save|prepare|fill)\b/.test(q) ? 'I cannot do that one by myself yet. I can open ' + pg2[2] + ' for you.' : 'I can open ' + pg2[2] + ' for you.'), page:pg2[1], label:'Open ' + pg2[2] };
  return { text:'I did not understand that yet. I can answer questions about your sales, stock and customers, open any page, add an expense, a product or stock, change a price, message your team, make a backup and file the month. Try one of the examples.' + (aiReady() ? '' : ' For open questions like this one, turn on Blaze: tap the Blaze line under the question box.') };
}

/* ---- the page ---- */
var AGENT_CSS = '<style>' +
  '.ag-hero{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:6px;margin:6px 0 14px;min-height:150px;}.ag-hero .tx{flex:1 1 58%;}' +
  '.ag-hello{font-size:26px;line-height:1.12;font-weight:800;color:#fff;margin:0;}.ag-hello b{color:#F2C25A;}.ag-sub{font-size:13.5px;line-height:1.45;color:#DDF5EA;margin-top:8px;}' +
  '.ag-robot{flex:0 0 40%;max-width:170px;width:40%;height:auto;filter:drop-shadow(0 8px 14px rgba(0,0,0,.35));}' +
  '.ag-ask{display:flex;align-items:center;gap:8px;border-radius:999px;padding:6px 6px 6px 14px;background:rgba(255,255,255,.1);border:1px solid rgba(124,240,196,.4);}' +
  '.ac-dark .ag-ask input#agQ{background:transparent !important;border:0 !important;box-shadow:none !important;}.ag-ask svg.sp{flex:0 0 auto;color:#7CF0C4;}.ag-ask input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#F6FFFA;font:inherit;font-size:15px;padding:9px 2px;}.ag-ask input::placeholder{color:#CDEFE0;opacity:.85;}' +
  '.ag-send{flex:0 0 auto;width:42px;height:42px;border-radius:50%;border:0;background:linear-gradient(135deg,#2BD4A0,#14996F);color:#04251C;display:flex;align-items:center;justify-content:center;cursor:pointer;}' +
  '.ag-note{all:unset;box-sizing:border-box;cursor:pointer;font-size:12px;font-weight:700;padding:6px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#CFF5E4;}.ag-note.rec{background:var(--danger,#d33);color:#fff;}.ag-vrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 0;font-size:12.5px;}' +
  '.ag-mic{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:0;background:transparent;color:#CFF5E4;cursor:pointer;}' +
  '.ag-out{margin:12px 0 4px;}.ag-out:empty{margin:0;} .ag-pics{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;} .ag-pics a{display:block;} .ag-pics img{width:100%;height:96px;object-fit:cover;border-radius:8px;background:#fff2;display:block;}.ag-picc{width:104px;display:flex;flex-direction:column;gap:5px;}.ag-picb{min-height:34px;padding:5px 6px;border:0;border-radius:8px;background:rgba(255,255,255,.14);color:inherit;font:600 12px/1.2 inherit;cursor:pointer;}.ag-picb:disabled{opacity:.5;}.ag-picuse{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;}.ag-picuse select{flex:1;min-width:150px;padding:9px;border-radius:8px;font-size:16px;color:#111;background:#fff;}.ag-links{display:flex;flex-direction:column;gap:2px;margin-top:8px;}.ag-links a{color:#F2B529;font-size:13.5px;padding:6px 0;overflow-wrap:anywhere;}.ag-out:not(:empty){margin-bottom:24px;}.ag-msg{border-radius:18px;padding:12px 14px;background:rgba(255,255,255,.08);border:1px solid rgba(124,240,196,.26);color:#F6FFFA;margin-bottom:8px;}' +
  '.ag-msg.me{background:rgba(43,212,160,.16);border-color:rgba(43,212,160,.4);margin-left:28px;font-weight:600;}.ag-msg .ln{font-size:13px;line-height:1.5;margin-top:5px;color:#E8FBF2;}' +
  '@keyframes agin{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@keyframes agdot{0%,80%,100%{opacity:.25;transform:scale(.7)}40%{opacity:1;transform:scale(1)}}.ag-msg{animation:agin .35s ease both;}' +
  '.ag-think{display:inline-flex;gap:6px;padding:14px 16px;}.ag-think i{width:8px;height:8px;border-radius:50%;background:#7CF0C4;animation:agdot 1s infinite;}.ag-think i:nth-child(2){animation-delay:.15s;}.ag-think i:nth-child(3){animation-delay:.3s;}' +
  '.ag-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}' +
  '.ag-h{font-size:17px;font-weight:800;color:#fff;margin:16px 0 8px;}' +
  '.ag-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;}' +
  '.ag-tile{display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:6px;padding:12px 10px;border-radius:18px;border:1px solid rgba(124,240,196,.3);background:rgba(255,255,255,.07);color:#F6FFFA;cursor:pointer;font:inherit;min-height:112px;}' +
  '.ag-tile:hover,.ag-tile:focus-visible{border-color:#F2C25A;}.ag-tile .ic{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(43,212,160,.2);color:#7CF0C4;}' +
  '.ag-tile .nm{font-size:14px;font-weight:800;line-height:1.2;}.ag-tile .ds{font-size:11.5px;line-height:1.35;color:#CDEFE0;}' +
  '.ag-try{border-radius:18px;padding:12px 14px;background:rgba(43,212,160,.12);border:1px solid rgba(124,240,196,.3);}.ag-try b{display:block;margin-bottom:6px;color:#fff;}' +
  '.ag-try button{display:block;width:100%;text-align:left;background:transparent;border:0;color:#E8FBF2;font:inherit;font-size:13.5px;padding:5px 0;cursor:pointer;}.ag-try button:before{content:"\\2022  ";color:#7CF0C4;}' +
  '.ag-pill{margin-left:auto;display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:8px 14px;background:rgba(43,212,160,.18);border:1px solid rgba(124,240,196,.35);color:#EAFBF3;font-size:14px;font-weight:600;}.ag-pill i{width:9px;height:9px;border-radius:50%;background:#4BE3A2;display:inline-block;}.ag-pill.off i{background:#E0A93A;}' +
  '.ag-word{font-size:34px;font-weight:800;color:#fff;line-height:1;}.ag-word small{display:block;font-size:11px;letter-spacing:.28em;font-weight:600;color:#CFF5E4;margin-top:4px;}' +
  '</style>';
var AGENT_LOOK = '<style>' +
  '.sheet.ag-page{background:radial-gradient(120% 60% at 75% 0%,#07503B 0%,#03231C 45%,#021512 100%) !important;}.ag-page .ac-wm{display:none;}' +
  '.ag-stage{position:relative;margin:0 -4px 0;}.ag-art{position:absolute;right:0;bottom:0;height:100%;max-width:62%;object-fit:cover;object-position:62% 100%;pointer-events:none;-webkit-mask-image:radial-gradient(66% 100% at 66% 68%,#000 55%,transparent 100%);mask-image:radial-gradient(66% 100% at 66% 68%,#000 55%,transparent 100%);}' +
  '.ag-stage .ac-top,.ag-stage .ag-hero{position:relative;z-index:1;}.ag-stage .ag-hero{margin:14px 0 0;min-height:0;padding-bottom:16px;}.ag-stage .ag-hero .tx{flex:0 1 60%;}' +
  '.ag-page .ag-hello{font-size:clamp(26px,5.4vw,50px);}.ag-page .ag-sub{border-left:5px solid #F2B529;padding-left:14px;margin-top:14px;font-size:clamp(13px,1.8vw,17px);max-width:600px;text-shadow:0 1px 4px #021512;}' +
  '.ag-page .ag-ask{position:relative;border-radius:22px;padding:10px 10px 10px 20px;background:linear-gradient(90deg,#0B4A42,#07241F);border:1px solid #4FE3C1;box-shadow:0 0 18px rgba(43,212,160,.28);}.ag-page .ag-send{width:54px;height:54px;background:#12EE9A;box-shadow:0 0 16px rgba(18,238,154,.55);}.ag-page .ag-ask input{font-size:17px;}' +
  '.ag-page #agBz{background:linear-gradient(90deg,rgba(242,181,41,.06),rgba(242,181,41,.22),rgba(242,181,41,.04)) !important;border-color:rgba(242,181,41,.55) !important;border-radius:999px !important;padding:11px 18px !important;}.ag-page #agBz b{color:#F6B52E;}' +
  '.ag-page .ag-h{display:flex;align-items:center;gap:12px;font-size:19px;margin:18px 0 12px;}.ag-page .ag-h:before{content:"";width:12px;height:12px;border-radius:4px;background:#7CF0C4;box-shadow:0 0 10px #2BD4A0;}.ag-page .ag-h:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(124,240,196,.55),transparent);}' +
  '.ag-page .ag-grid{gap:14px;}.ag-page .ag-tile{position:relative;flex-direction:row;align-items:center;gap:14px;min-height:96px;padding:14px 46px 14px 14px;border:1.5px solid var(--c);background:radial-gradient(130% 90% at 0% 115%,var(--g),transparent 60%),radial-gradient(90% 70% at 100% 110%,var(--g),transparent 55%),rgba(6,30,27,.92);box-shadow:0 0 14px var(--g);}' +
  '.ag-page .ag-tile:hover,.ag-page .ag-tile:focus-visible{border-color:#fff;}.ag-page .ag-tile .ic{flex:none;width:58px;height:58px;background:var(--g);color:var(--c);}.ag-page .ag-tile .ic svg{width:30px;height:30px;}.ag-page .ag-tile .tt{display:flex;flex-direction:column;gap:4px;min-width:0;}.ag-page .ag-tile .nm{font-size:16px;}.ag-page .ag-tile .ds{font-size:13px;}' +
  '.ag-page .ag-tile:after{content:"\\203A";position:absolute;right:12px;top:50%;transform:translateY(-50%);width:30px;height:30px;border-radius:50%;border:1px solid var(--c);display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;padding-bottom:3px;box-sizing:border-box;}' +
  '@media (max-width:640px){.ag-art{max-width:48%;height:auto;width:48%;bottom:6px;right:-8px;}.ag-page .ag-sub{max-width:62%;}.ag-stage .ag-hero .tx{flex:1 1 100%;}.ag-page .ag-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}.ag-page .ag-tile{flex-direction:column;align-items:flex-start;gap:8px;padding:12px;}.ag-page .ag-tile:after{top:28px;}.ag-page .ag-tile .ic{width:44px;height:44px;}.ag-page .ag-tile .ic svg{width:24px;height:24px;}}' +
  '</style>';
/* the assistant sits in the bottom right corner as a small panel, so the dashboard stays visible and usable behind it (2026-12-15) */
var AGENT_DOCK = '<style>' +
  '.overlay.ag-dock{background:transparent !important;pointer-events:none;align-items:flex-end !important;justify-content:flex-end !important;padding:0 14px 14px;}' +
  '.overlay.ag-dock .sheet.ag-page{pointer-events:auto;width:min(390px,calc(100vw - 20px));max-width:390px;max-height:min(600px,calc(100vh - 90px));border-radius:20px;border:1px solid rgba(124,240,196,.35);box-shadow:0 10px 36px rgba(0,0,0,.55);padding:10px 12px 14px;}' +
  '.ag-dock .ag-word{font-size:24px;}.ag-dock .ac-top img{height:40px !important;}' +
  '.ag-dock .ag-hello{font-size:22px !important;}.ag-dock .ag-sub{font-size:12px !important;margin-top:8px !important;padding-left:10px !important;border-left-width:3px !important;max-width:64% !important;}' +
  '.ag-dock .ag-art{max-width:40%;}.ag-dock .ag-stage .ag-hero .tx{flex:1 1 100%;}.ag-dock .ag-stage .ag-hero{margin-top:8px;padding-bottom:10px;}' +
  '.ag-dock .ag-ask{padding:6px 6px 6px 14px !important;border-radius:16px !important;}.ag-dock .ag-send{width:42px !important;height:42px !important;}' +
  '.ag-dock .ag-h{font-size:15px !important;margin:14px 0 8px !important;}' +
  '.ag-dock .ag-grid{grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:8px !important;}.ag-dock .ag-tile{flex-direction:column !important;align-items:flex-start !important;gap:6px !important;min-height:0 !important;padding:10px !important;}.ag-dock .ag-tile .ic{width:38px !important;height:38px !important;}.ag-dock .ag-tile:after{display:none !important;}' +
  '@media (max-width:640px){.overlay.ag-dock{padding:0 8px 8px;}.overlay.ag-dock .sheet.ag-page{width:calc(100vw - 16px);max-height:68vh;}}' +
  '</style>';
/* Blaze only: the app has no motion elsewhere, the owner asked for this one (2026-12-14). Switched off for people who ask their device to reduce motion. */
/* the chat bar, the history list and a chat that keeps its earlier turns (scrolls inside itself so the question box stays near) */
var AGENT_HIST_CSS = '<style>' +
  '.ag-chatbar{display:flex;align-items:center;gap:8px;margin:12px 0 0;}' +
  '.ag-chatbar button,.ag-htop button,.ag-hact button,.ag-hfoot button{all:unset;box-sizing:border-box;cursor:pointer;font-size:13px;font-weight:700;padding:7px 12px;border-radius:999px;border:1px solid rgba(124,240,196,.4);color:#F6FFFA;background:rgba(255,255,255,.08);white-space:nowrap;}' +
  '.ag-chatbar button:focus-visible,.ag-htop button:focus-visible,.ag-hact button:focus-visible,.ag-hopen:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '#agChatTitle{flex:1;min-width:0;font-size:13px;color:#DDF5EA;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;}' +
  '.ag-hist{margin:8px 0 0;padding:10px;border-radius:16px;background:rgba(0,0,0,.22);border:1px solid rgba(124,240,196,.26);}' +
  /* the chat list looks like Claude's: a full Chats screen over the panel, search, groups by date, tap a chat to open it and carry on (owner, 2026-12-20) */
  '.ag-hist{position:absolute;left:0;right:0;top:0;bottom:0;z-index:40;margin:0;border-radius:inherit;border:0;background:#03231C;padding:12px 12px 10px;display:flex;flex-direction:column;box-sizing:border-box;}.ag-hist[hidden]{display:none;}' +
  '.ag-hhead{display:flex;align-items:center;gap:8px;margin-bottom:10px;}.ag-hhead h3{flex:1;margin:0;font-size:18px;font-weight:700;color:#F6FFFA;}' +
  '.ag-hhead button{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;min-width:34px;height:34px;padding:0 12px;border-radius:999px;font-size:13px;font-weight:700;color:#F6FFFA;background:rgba(255,255,255,.1);border:1px solid rgba(124,240,196,.4);}' +
  '.ag-hhead button.ag-hnew{background:#EAFBF3;color:#0B3D2E;}.ag-hhead button:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '.ag-hsearch{display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid rgba(124,240,196,.35);background:rgba(255,255,255,.08);color:#CDEFE0;}.ag-hsearch input{flex:1;min-width:0;all:unset;box-sizing:border-box;height:38px;font-size:14px;color:#fff;}' +
  '.ag-hgrp{margin:14px 4px 4px;font-size:12px;font-weight:700;letter-spacing:.2px;color:#9FD9C0;}' +
  '.ag-hist #agHistList{flex:1;max-height:none;min-height:0;overflow-y:auto;margin-top:4px;}' +
  '.ag-hist .ag-hrow{flex-wrap:wrap;background:transparent;border-radius:10px;margin:0;padding:2px 2px;}.ag-hist .ag-hrow:hover,.ag-hist .ag-hrow.on{background:rgba(255,255,255,.09);}' +
  '.ag-hist .ag-hopen{padding:9px 8px;}.ag-hist .ag-hopen b{font-size:15px;font-weight:600;}' +
  '.ag-hmore{all:unset;box-sizing:border-box;cursor:pointer;flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;line-height:1;color:#CDEFE0;}.ag-hmore:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '.ag-hist .ag-hact{flex:1 0 100%;justify-content:flex-end;padding:0 6px 6px;}.ag-hist .ag-hact[hidden]{display:none;}' +
  '.ag-htop{display:flex;gap:8px;align-items:center;}.ag-htop input,.ag-hin{flex:1;min-width:0;box-sizing:border-box;font-size:14px;padding:8px 12px;border-radius:12px;border:1px solid rgba(124,240,196,.35);background:rgba(255,255,255,.1);color:#fff;}' +
  '#agHistList{max-height:42vh;overflow-y:auto;margin-top:8px;}' +
  '.ag-page .ag-msg.me{position:relative;padding-right:46px;}.ag-tdel{all:unset;box-sizing:border-box;cursor:pointer;position:absolute;top:4px;right:4px;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#CDEFE0;}.ag-tdel:hover{background:rgba(255,255,255,.14);color:#FFD3CC;}.ag-tdel:focus-visible{outline:2px solid #F2C25A;outline-offset:1px;}' +
  '.ag-dask{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 6px;padding:8px 12px;border-radius:12px;border:1px solid rgba(255,155,140,.55);background:rgba(120,30,20,.35);}.ag-dask .ag-hask{min-width:150px;}' +
  '.ag-dask button,.ag-cfoot > button{all:unset;box-sizing:border-box;cursor:pointer;min-height:36px;padding:7px 14px;border-radius:999px;font-size:13px;font-weight:700;color:#F6FFFA;background:rgba(255,255,255,.1);border:1px solid rgba(124,240,196,.4);display:inline-flex;align-items:center;gap:6px;}.ag-dask button:focus-visible,.ag-cfoot > button:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '.ag-cfoot{display:flex;justify-content:flex-end;margin:4px 0 8px;}.ag-cfoot[hidden]{display:none;}.ag-cfoot .ag-dask{flex:1;margin:0;}.ag-hmore.ag-hbin:hover{color:#FFD3CC;background:rgba(255,255,255,.14);}' +
  '.ag-hrow{display:flex;align-items:center;gap:6px;padding:6px;border-radius:12px;margin-bottom:4px;background:rgba(255,255,255,.05);}.ag-hrow.on{background:rgba(43,212,160,.18);}' +
  '.ag-hopen{all:unset;box-sizing:border-box;flex:1;min-width:0;cursor:pointer;display:flex;flex-direction:column;gap:2px;padding:4px 6px;color:#F6FFFA;}' +
  '.ag-hopen b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.ag-hopen small{font-size:12px;color:#CDEFE0;opacity:.9;}' +
  '.ag-hact{display:flex;gap:6px;flex:none;}.ag-hact button{padding:6px 10px;font-size:12px;}.ag-hyes{border-color:#FF9B8C !important;color:#FFD3CC !important;}' +
  '.ag-hask{flex:1;font-size:13px;line-height:1.4;color:#FFE7E2;}.ag-hnone{font-size:13px;color:#DDF5EA;padding:8px 4px;}' +
  '.ag-hfoot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:12px;color:#CDEFE0;}.ag-hfoot span{flex:1;min-width:160px;}' +
  '.ag-out.ag-long{max-height:58vh;overflow-y:auto;overscroll-behavior:contain;padding-right:2px;}.ag-turn{margin-bottom:4px;}' +
  '</style>';
/* the short Blaze page (2026-12-19, made shorter again the same day): one header line, the question box, one swipe toolbar, the chat,
   one swipe row of quick buttons and one More panel with tabs. Tight spacing so the chat gets the room. */
var AGENT_SHORT = '<style>' +
  '.overlay.ag-dock .sheet.ag-page{padding:8px 10px 10px;}.ag-page > .sheet-backrow,.ag-page > .sheet-handle{display:none !important;}' +
  '.ag-mtop{position:relative;z-index:3;display:flex;align-items:center;gap:9px;margin:0 0 6px;}' +
  '.ag-ava{flex:none;width:40px;height:40px;border-radius:50%;overflow:hidden;border:1.5px solid rgba(242,181,41,.7);background:#03231C;box-shadow:0 0 10px rgba(43,212,160,.35);}' +
  '.ag-mtx{flex:1;min-width:0;}.ag-page .ag-mtop .ag-hello,.ag-dock .ag-mtop .ag-hello{font-size:14px !important;line-height:1.2 !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.ag-mtop .ag-hello br{display:none;}' +
  '.ag-mline{display:flex;align-items:center;gap:8px;margin-top:3px;min-width:0;}.ag-mline .ag-pill{flex:none;margin:0;padding:1px 8px;font-size:11px;gap:5px;}.ag-mline .ag-pill i{width:6px;height:6px;}' +
  '.ag-mline #agChatTitle{flex:1;min-width:0;font-size:11.5px;text-align:left;opacity:.85;}' +
  '.ag-x{all:unset;box-sizing:border-box;flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;background:#EAFBF3;border:2px solid #7CF0C4;color:#0B3D2E;margin-left:auto;box-shadow:0 1px 6px rgba(0,0,0,.45);}.ag-page .ag-mtop{z-index:5 !important}.ag-page #agClose{position:relative;z-index:6;}.ag-x:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '.ag-dock .ag-page .ag-ask,.ag-dock .ag-ask{padding:4px 4px 4px 12px !important;border-radius:14px !important;}.ag-dock .ag-send{width:38px !important;height:38px !important;}.ag-page .ag-ask input{font-size:16px;padding:7px 2px;}.ag-page .ag-ask .ag-mic{width:34px;height:34px;}' +
  '.ag-tools{flex-wrap:nowrap !important;overflow-x:auto;gap:6px !important;margin:6px 0 0 !important;padding-bottom:2px;scrollbar-width:none;}.ag-tools::-webkit-scrollbar{display:none;}' +
  '.ag-tools > *{flex:none;white-space:nowrap;}.ag-tools button,.ag-tools label{all:unset;box-sizing:border-box;cursor:pointer;display:flex !important;align-items:center;gap:5px !important;padding:4px 10px !important;border-radius:999px;border:1px solid rgba(124,240,196,.35);background:rgba(255,255,255,.07);font-size:12px !important;font-weight:700;color:#DDF5EA;}' +
  '.ag-tools button:focus-visible,.ag-tools label:focus-within{outline:2px solid #F2C25A;outline-offset:1px;}.ag-tools input{margin:0;}.ag-tools .ag-note.rec{background:var(--danger,#d33);color:#fff;}' +
  '.ag-page .ag-hist{margin-top:6px;}.ag-page .ag-out{margin:8px 0 0;}.ag-page .ag-out:empty{margin:0;}.ag-page .ag-out:not(:empty){margin-bottom:4px;}.ag-dock .ag-out.ag-long{max-height:min(44vh,380px);}' +
  '.ag-page .ag-msg{padding:9px 12px;border-radius:14px;margin-bottom:6px;}' +
  '.ag-page > .ag-choices{flex-wrap:nowrap;overflow-x:auto;margin-top:6px;padding-bottom:2px;gap:6px;scrollbar-width:none;}.ag-page > .ag-choices::-webkit-scrollbar{display:none;}.ag-page > .ag-choices .btn{flex:none;white-space:nowrap;padding:5px 11px;min-height:0;font-size:12.5px;}' +
  '.ag-fold{margin:6px 0 0;border-radius:12px;border:1px solid rgba(124,240,196,.28);background:rgba(255,255,255,.05);}' +
  '.ag-fold > summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;padding:7px 12px;font-size:13.5px;font-weight:800;color:#fff;}.ag-fold > summary::-webkit-details-marker{display:none;}' +
  '.ag-fold > summary:after{content:"\\203A";margin-left:auto;font-size:20px;line-height:1;transform:rotate(90deg);}.ag-fold[open] > summary:after{transform:rotate(-90deg);}' +
  '.ag-fold > summary:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;border-radius:12px;}.ag-fbody{padding:0 10px 10px;}' +
  '.ag-fcount{font-size:11.5px;font-weight:700;padding:1px 7px;border-radius:999px;background:rgba(43,212,160,.22);color:#CFF5E4;}.ag-fcount.hot{background:rgba(255,155,140,.25);color:#FFD3CC;}' +
  '.ag-more #agBz{margin:0 0 8px !important;padding:7px 12px !important;font-size:12.5px !important;}' +
  '.ag-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 0 8px;}.ag-tabs::-webkit-scrollbar{display:none;}' +
  '.ag-tabs button{all:unset;box-sizing:border-box;flex:none;cursor:pointer;white-space:nowrap;font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:999px;border:1px solid rgba(124,240,196,.35);color:#DDF5EA;}' +
  '.ag-tabs button[aria-selected="true"]{background:#12EE9A;border-color:#12EE9A;color:#04251C;}.ag-tabs button:focus-visible{outline:2px solid #F2C25A;outline-offset:1px;}' +
  '.ag-page .ag-think{display:inline-flex;align-items:center;gap:6px;padding:10px 14px;}.ag-page .ag-think span{margin-left:6px;font-size:13px;font-weight:700;color:#DDF5EA;}.ag-pill.busy{color:#F6D58A;}.ag-pill.busy i{background:#F2B529;}' +
  '#agGo.ag-busy{opacity:.55;}' + BZ_THINK_CSS +
  '.ag-tp .ag-sub,.ag-dock .ag-tp .ag-sub{max-width:none !important;margin:0 0 8px !important;}.ag-tp .ag-vrow{margin-top:6px;}.ag-tp .ag-try{padding:8px 12px;}' +
  '</style>';
/* the tidy page (2026-12-27): small round buttons in the header, the menu over the panel like the chat list, switches as rows, suggestions as rows */
var AGENT_TIDY = '<style>' +
  '.ag-page .ag-mtop{position:static !important;gap:6px;}.ag-ib{all:unset;box-sizing:border-box;position:relative;flex:none;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#DDF5EA;background:rgba(255,255,255,.07);border:1px solid rgba(124,240,196,.3);}' +
  '.ag-page .ag-mtop{padding-bottom:13px;}.ag-mtop .ag-ib:after{content:attr(data-l);position:absolute;top:calc(100% + 2px);left:50%;transform:translateX(-50%);font-size:10px;font-weight:600;line-height:1.1;white-space:nowrap;color:#DDF5EA;}' +
  '.ag-ib:hover{background:rgba(255,255,255,.15);}.ag-ib:focus-visible{outline:2px solid #F2C25A;outline-offset:1px;}.ag-x{width:36px;height:36px;margin-left:0;}' +
  '.ag-more{flex:none;}.ag-more > summary{list-style:none;}.ag-more > summary::-webkit-details-marker{display:none;}.ag-more > summary .ag-fcount{position:absolute;top:-5px;right:-5px;font-size:10.5px;padding:0 5px;background:#F2B529;color:#04251C;}.ag-more > summary .ag-fcount.hot{background:#FF9B8C;color:#3A0A04;}' +
  '.ag-more > .ag-fbody{position:absolute;left:0;right:0;top:0;bottom:0;z-index:40;border-radius:inherit;background:#03231C;padding:12px;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;}' +
  '.ag-page:has(.ag-more[open]),.ag-page:has(.ag-hist:not([hidden])){overflow:hidden !important;min-height:min(540px,68vh);}' +
  '.ag-sw{display:flex;align-items:center;gap:12px;padding:9px 2px;border-bottom:1px solid rgba(124,240,196,.16);cursor:pointer;}.ag-sw span{flex:1;min-width:0;}.ag-sw b{display:block;font-size:14px;font-weight:600;color:#F6FFFA;}.ag-sw small{display:block;font-size:11.5px;line-height:1.35;color:#CDEFE0;margin-top:2px;}' +
  '.ag-page .ag-sw input{appearance:none;-webkit-appearance:none;flex:none;position:relative;width:42px;height:24px;min-width:42px;min-height:0;margin:0;padding:0;border-radius:999px;border:1px solid rgba(124,240,196,.5);background:rgba(255,255,255,.12);cursor:pointer;}.ag-page .ag-sw input:after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#DDF5EA;}.ag-page .ag-sw input:checked{background:#12EE9A;border-color:#12EE9A;}.ag-page .ag-sw input:checked:after{left:21px;background:#04251C;}.ag-page .ag-sw input:focus-visible{outline:2px solid #F2C25A;outline-offset:2px;}' +
  '.ag-page .ag-ask .ag-note.rec{width:auto;padding:0 12px;border-radius:999px;background:var(--danger,#d33);color:#fff;font-weight:700;font-size:13px;}.ag-about{margin-top:10px;}' +
  '.ag-sugh{font-size:11.5px;font-weight:800;letter-spacing:.06em;color:#F2B529;margin:2px 2px 4px;}.ag-sugr{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:8px 12px;margin-bottom:6px;border-radius:12px;border:1px solid rgba(124,240,196,.26);background:rgba(255,255,255,.06);cursor:pointer;}.ag-sugr:after{content:"\\203A";font-size:20px;line-height:1;color:#7CF0C4;}.ag-sugr:hover{background:rgba(255,255,255,.12);}.ag-sugr:focus-visible{outline:2px solid #F2C25A;outline-offset:1px;}' +
  '.ag-sugr span{flex:1;min-width:0;}.ag-sugr b{display:block;font-size:14px;color:#F6FFFA;}.ag-sugr small{display:block;font-size:12px;line-height:1.35;color:#CDEFE0;}' +
  '.ag-dock .ag-mtop .ag-hello{font-size:17px !important;}.ag-tp .ac-btns{display:flex;flex-wrap:wrap;gap:8px;}' +
  '.ag-waitrow{display:flex;align-items:center;gap:10px;margin:0 0 8px;}.ag-waitrow .ag-think{margin:0;}.ag-waitrow span[id],.ag-waitrow > span{flex:1;min-width:0;font-size:13px;line-height:1.35;color:#DDF5EA;}.ag-waitrow .btn{flex:none;min-height:36px;padding:6px 14px;font-size:13px;}' +
  '.ag-out.ag-long ~ .ag-choices{display:none !important;}.ag-dock .ag-out.ag-long{max-height:min(460px,calc(100vh - 230px));}@media (max-width:640px){.ag-dock .ag-out.ag-long{max-height:calc(68vh - 126px);}}' +
  '</style>';
/* which folded parts are open, so they stay open when the page is drawn again (after Done on a note, Check now or Pause) */
var _agFold = {};
function agFold(key, title, body, badge){
  return '<details class="ag-fold" data-fold="' + key + '"' + (_agFold[key] ? ' open' : '') + '><summary>' + title + (badge || '') + '</summary><div class="ag-fbody">' + body + '</div></details>';
}
var AGENT_ALIVE = '<style>' +
  '.ag-eyes{opacity:0;}.ag-hand{transform-box:view-box;transform-origin:330px 448px;}' +
  '@keyframes agblink{0%,93%,97%,100%{opacity:0}94%,96%{opacity:1}}' +
  '@keyframes agwave{0%,60%,100%{transform:rotate(0deg)}66%{transform:rotate(11deg)}72%{transform:rotate(-9deg)}78%{transform:rotate(11deg)}84%{transform:rotate(-9deg)}90%{transform:rotate(0deg)}}' +
  '@media (prefers-reduced-motion:no-preference){html .ag-page .ag-eyes{animation:agblink 4.5s linear infinite !important;}html .ag-page .ag-hand{animation:agwave 6s ease-in-out infinite !important;}}' +
  '</style>';
var AGENT_GLOW = ['#1FE59A', '#F2B529', '#17E3AE', '#F0503C', '#9B5CFF', '#1E9BFF'];
var AGENT_ART = 'assets/ui-agent-art.webp';
var BZ_FACE = 'assets/ui-bz-face.webp';
var AGENT_TILES = [
  ['Today\'s sales', 'See what you sold today', 'How much did I sell today?', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  ['Low stock', 'What to reorder', 'What should I reorder?', '<path d="M3 7l9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7"/>'],
  ['Who owes me', 'Late and unpaid', 'Who owes me money?', '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6M18 8v6M15 11h6"/>'],
  ['Risk check', 'Tills, removals, prices', 'Check for risks', '<path d="M12 3l9 16H3L12 3Z"/><path d="M12 10v4M12 17v.5"/>'],
  ['Month end', 'File the books', 'File the month end accounts', '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'],
  ['Backup now', 'Save your records', 'Make a backup now', '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>']
];
var AGENT_TRY = ['What is my profit this week?', 'Add expense 150 for transport', 'Tell Sam to count the till before closing', 'Add 20 to the stock of Milk', 'Set price of Bread to 18', 'Open Accountant'];
var SEND_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z"/></svg>';
/* the robot, alive: the picture with the hand and the closed eyes as separate small layers, so he can wave and blink */
function agentArtSvg(){
  return '<svg class="ag-art" viewBox="0 0 820 516" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
    '<image x="0" y="0" width="820" height="516" href="' + AGENT_ART + '"/>' +
    '<image class="ag-patch" x="202" y="289" width="150" height="203" href="data:image/webp;base64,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"/>' +
    '<image class="ag-hand" x="209" y="296" width="136" height="189" href="data:image/webp;base64,UklGRpwTAABXRUJQVlA4WAoAAAAQAAAAhwAAvAAAQUxQSDoDAAABb0CQbRs6Qg2+iIgJDoEca9tbqdEdNjCJPocSZ3s6OlySU+elkFNpOnc5lmTo8wYYaTPD1a///z4Ryoj+Q3DbRpKkroYrHadmdreOnXmCs1zVl3VHv6qTv+br/PvIn83X+XcInca/2a3nsHPT20Q7hKiNFzSWfUzYrdAy+0HgfxctcyFx3s3LSNyOZJAJocXLyNAyMksFMSMOxcvwh/oa8uO8m4c8MWkkhno0WCpYpCYmieRQz0KWfRLSnpMBbvTuGcx5N4nkBpoBIbSehUy0M8At+wxwX8MjQXU/A1zPRQZUP7UD+5Cuvpw68oF7SPe+mvp1cn8TN67eV2t/oh5t46q+XPtzHXTX7Qjyc6PUoxWOyX9CVmHvnnyTCqurcpZVOHYZBHSF4GfqQuQzqrE6WX5mM8Jey2hEmaxGlIlr7LkIiKsFOoHshZATCFAIOT0AhYjTA1EIcEIK7f8Y8I0TbRBfmtZKUPixMFeCBrVWooqNlbjQWAkzmypxslC3VOKus/HCUgl8NFhkwO1O0wLUYwDrsUxt5Etppzb8kXJq4x+pQb+UFvRL6SB4VDA8OvAvZQK5hWVA2K2Yti3SfrzsAytMLnWSOQVNUrDMKVhmGWIowzOLMEWcl0SzuD4yMI/eUUMJplmCKhJMswTf3HMRuKFwRmdg/hqoMpIBISwVMdzimAyKlz05ES12dqI8udmJMuxEtEDIiWiBsBPlwgwSbuySnSiH9EQ5ZCfKITtRDh+FpVoO2YkMwrBbySAM/7uikE05ZBOFZKJNlE158yITJcjECe4iixPsg5p/IrRcbOQSG7kIRiqCkYqQoCIkqEgJMuy963ZEoPrZEz/JiUJc6wkhftanT82lQqTngudMhLyvHGQzy5mB7FZcUkjODKTlXFo4lQphVGqE4VTIPtMpbl8EpypkOFVmuFMpcKdW0N95aAX9lYdSVq/56lzv2jVU9W3Pg1XrOfJQVXsmjzxKje0Sq4bBgWobAKfGAVBqHgCk5gEwChgAqpbFZlNcO/Hae6ejuDb1S9W5/bs9GCmo4OXUrz/X6d6b/vsb23m19uda30MO0+mc+FSP07n/g2h76D9I3ON21D0HVlA4IDwQAABQSACdASqIAL0APkkejEOioaEXGYZkKASEoNvPiAFia/qvygYGi2F0VeiG3N4z8rfZjsf+T/t/m67lI9Pd3k99Xv6g9GvqTebfzYPTb/bfRc6qz0bul/r3z8F+TPn3+O/Tv6fj4dW9x99P56+Ifypyp8F77T/l+mXiAfqv/uPLA8or7r/xvQv6J3/d51Pqb2EP1v6zfoe/sApArE+GccBMR7rVwXE+ImlgeuGq233jYtO4DlvGv3Ag+ffhqbVdA4W+x8a+IEB5CbX1t7pTzpHwFa1ikBHxKFEnBPzi/4qBH56ltgv+8ccAc/seSQm2yQ11P2y/dOAHV3CjdyzoyuCdlwceBQR9mIx6STjU6RL3bYF8EKvpBiwKGitGCheM1urfqctzm+nmm3WV+KlXV7fTl9sUnKyhv0X3hCVbeUNNU4Sqh2GRgCRhR/XARtJ3GnRA31vhQ2UxDwo3kAjcAi0Wz7yZlKzGIWXgoeWRJhczi6FdytqstzVkDacJNbfF8TSdjE0BVZh0gOBoii3PmVVOOTYvrumiAQnWZ7cOPp1oRTv8tm4PVxTPf5uarQHsDCE7he7zB/+cwWP5fRR94I03Hh1oyaq3svbDgStAzKQpTEmoRj6tL0gju+IOp4ffPf4Ym1Isy9FqdWbkBy37c4DDVQACa7mnPdBkQqx86fz0uEkoQfn0LGzTj8T2YOWdARBTVxFjSSgrJfZinOEZbPJvKW6aGTcikrtcnxbT/njt1s+qpvb+dL5S2MvH2/a8EiUEjtjXfUTvk4dKgAD+z447io/uJt/wiugQr+ROd4EJMfK7PPqqp/sQbK6NabEUTcTEX5YGw3nrtu/Pn7RLudaOe79YjaAHGjJK/9iaUsZv6fQON9IN7/Gv8PkiQhy+GIQ6TN79p+ZcdPGRaf1fBC8HuWxJiAd/XR8ug44JqUFtE6xpv57/Z6zUZjuGOr8xGvuUYTvH1/fZLFFiRS0c7Hb0REq14QZnw9N4npgYd64rcrbN73FxyD5iL9VsY8CBV/Os6YWSa+WTEKxqDTTy1tNadwwLpRq5fETstEtpX8fRUiH4oQX8mLBhftTj7yCZA1VW8wgkNds0WJdGaEkXybIYMXyVZr+jNClUSQsLoXOO2nsAzJkNWIuYqZKcei9QhSaZ7OBoDrTCti2I0LpRdY6A64RUtxTXLeVVbcAJYOGW4l+X6/RXY2tTRTAyc/jJxIzwsB7dIQiIanYzwIGNzgAABqqfJWLq/ouluZ2G47dJnzYHWe3Zp0GSK9rTp9BewUU5seEgHCEAXggAS9npCzh9ypWVq/av6Q2isJulMWRVKOsUHvdtGV5wDjW3N2Hte3B4CjNmd6WT+lOmeNC02UG8Wm9ceywJYWhsSo7kxsx38l/7c4octZ2TZd8sUKMZrEQsfDcf/DBSxt7O3pFzJo+lztFP8Bibnr7/xPYSIdPwZuPJNTlR9zUDx8messHIa+M0v/zOMc6DS17O2z0RE1L+5zqbkU9apdGrf8upwc7OVbXRkh2reEY6WnJ//Z4vwcV4Evv+fMhY7WbWf/yLRCX4fvDbiQGeuY1nsNlYX2GQJV23hFjfRovKRB/pkB7ghxv1zpUsDc+wuG+W1MU6KrXxy9tOcS1bbt7dhBI/jLyBI+EbZEjD5KsrF4BHVIbVI3hv2WqlX4GNNz6KZto6xQcIf9RCvDsNWSRtMFcC5k30e6pibc07uunAUVwFLJFG33Bz9VmgqzUre1bEhZVXZeuQi9H7S4NANfZFQ6qj+17/0CJEl82NmtLZjBYZxRhS5ATllj3VrqEsy/wiTzF7xCqxms5vIOPzDgDo/JRXBEK1dG7nPy8RwLA0iV9MEx8u8X9+4UoW0oIZpPyx+7V3VqF4drh/OUVqoin9tShuzA0VGb3G8BChtywOXo447pfUtlAcNlozbP3GjnHKjyetdrH68mmaDIv/sH49uTUx4hsa7iHwIGxeJ2YiOnIocoIBKcCwvq8eEk7wd7385xlgzaiqR+AOZGQkfBF8wWwGD/mWbjcv00M714fuqZsdyfFRZhGyrm+bOT3V133r9+0+ZfG+a5MKpp8ZsLS8hMptCskua2k0/JEnECUu/zDy+lcM008X8/gMGuQcQ/v+3fk/UamonxlzaJBK4+22qp+3Cgj5QhUU7nnS5WAFpkcNNAhTAlmK7wvJnx0Tt0tqs9FhaHe3lEWjMPxG2QUK/1OZjZk2IzjvjscxQYDGlZm9mKdJjgaJrMyc9u+HoERL48smqtsCY45fJtdwp2gRt2Qy9za95b4P9G7/t7s+pTJ1OV3GcNiyeY2C2tBxUV6zFKt+PdjaxCgdbHHtVk+aelQdiUKTLykF9CaooIMAlFxNhrGfJvLmeG2R/iZ2VORcwGaAgsgy54Ry504MffXQWyWBe5uuW0pMh+FHF6uY3pk+GY7wdHsftB3T/e5rVhaRttTUvqoqbQd3vqSw5rEJLh4oWFCLro+VBSVa19dlfu3+tK2ePMdO6U+Wg0DrcMCGAi6GAhq+U1TBIO3ghVSRWhe4KaelhZmbrizpu033Eu7Ic94FQlYuG1+wda5zOjjScI8qcW41ufLvN6YOBZMzClz6KttSu0WKKDvr+UQxGgWTFPsisI5nxU7ZdveAezs4rWGbHo/Im0ZHUhQHN1wXkj4HWyRtWdkMaQMamWV68VTAP0dCGbJ1j4baOskeemrTDZ56vBYJfbs/B6HETPjr7FkJc0XTmNMRKWSLAYqLMibF/S0/iVcY09SO3hDDS9wRwSpeHhlKG8Gr7PuWyFWj9gEUpvTFoTmHfLOQy5oiMO5vFAls9Uc99RPTfyrSwWqNvTiZPBn1fDhL3XFuysB0hI2H8uTIzujOYhqHk0Vuzn6aXzMf0/aM0EpziFX0gIhlMEg6mKc72OIMplfpqIVIlcSElj2+WZrHq77006AUYeIpESFVOU1HBYPHyszO6v/7QR//Xt9//2gz6SfPWJerN9LI6eJonzbDgtxGWKBtf792RtwhwdwKoOI+KgMifixkpVgbWOwv2Lca3wFn65z+SRZhIHQgY3VqZAKamOg5lQbtqaksjv5rm7Ckj0YelONFRN4dJ770flafL5z1dWvhIZOqIy/s2hLN8FprWqaEGxitdOF3t9DZ/uLF+AoyxWv4N1x+Ib+sCXNS9kVVqiZYLaf3hcDumvsnz7LJnNOKG948bZuBRj/qWI/efglvO2syk0U43yW7k2KjeoNkbA/lF/JFr9O8VkAom4kZXaAc8PezXM51QJNvbpTMoZl2q+FtYCqQB243F19Vba1jdU5jM8BPH1PIiTrwEhLEyqHABkXGMy1LxvsGs1CD9M/HKlh/hVB3HhXEMNyWHLRA5+FD+BBwW3Yi1I9Dl/5SWzCLzWvvMcnFCCLgJggc41/bsk1KHYaNnmFDegEAF74QsnrJcXtXbrff7pywDGf1dLK+Cf10889TI5JHIKOYAQkSh+9cy7EOQpQp8Tql56ayHGKJeR3W+DAawCPn3nVpeFzsSar3aw4kzaYSuaojykjtk++Q06fgveOWTYjODQNQviVQTF7ol/8aQqkJmpHGOUEO19ygG8+aAwTZLp7ZcuiPWg5fbTdkWnPKvc0nmJSW2K806XipkWq1MRY//Lx3+phlGIoYMPjX/W881UfbTcPviytval0V90MkgoZ4vQA/ZC/Q1gyeH/+wZAlauP+HFl959hsHGu45qDSG8F7BLpUBqc5KNL4hlwfOz9t2KJesMEWaow2VHVVbb/tBkeW+Fbk4954kXyh2WwOpj/mzKveYxuVKdEINaYNFERoP3ZBOEvufaMS44T1NBtBRJoj7NlMAUYr0aywJKwKwOXp7LBd+iB3UXOMOhebJOMPBCFyipNEs9R+cSFlvgc237RDhYQoRCxdJTf6rfrKWKEqkj+nIH6hVDxCvBuGCmqn7a35S76e4HRFhJyxRwtcZ28sKL/QzQRyuzDiMDgHMp2UZLU9sJH2mKM5Jt3MvsDS2lpuhgynhmfOa0QpmwaaIdyF7z5euxKzthzP7FtSKqv60fzv8dRMODpUYquCtKnhida17IMfwhVEeeOT3PqQEYN/0j32K+1sUrF5qe2qNyJ44XDYAIW2klzU2UTnENADjYXYXGka3p+1xC7c0kqm5i3ep15Cj8nZ02bbu7sXp1hrM3DdVNeREHGHzuWPZ0h7+wGhdC60saUCyHx2eyYZ6nV9NB3dNmbUnef9IVzqKuU/TWyZpUWO1N9+7MIqu0WlJzkEvkcZHdNcQHwJ6VfRysqYzHmLTlWdnQKP+U3tCW/5vkubAnprsWNZssNsswMY5Y0w6jdctKUUqXkCNY8oen/YjFOdoqMhkRewvUaDFIYQVjeq9uv76OmbNuMm0Ok3CTcdiQdY1VRsO52BV3SVOCHR+QaRt6gqb4VpuUlYdZrOpIBwnIUIyoIdOekb8/MAhL0PwiLvU8uexDk1pb1y7sF3tPM5/ZW0/ugbhomMgGC9eQEjq0g6AWlimlgP28DrDJb7txFneFteC7Unx2oPf9HTIbnAm/Jxmi2zqOOROX1P8RE/qQrPvmpr78yj+Rs/5VscYeVzuFAcOR71SAAPdfrQveFGxKS55hjafBI2HyCNE3NAq9RJ8j2SoEpv8+iY8w//S3qL5WObGyMmc/u1MfjFU+oeu3t2KLpQnPdQy+bJb0337miB8X5D5rYbevwVVYoIDQ+Y5ZhlWk6GPDyef/Fl3QP+kSdFEtKPh3lvpcc4D5aadu46O8ZPZpTYnlxgJQi5hOU8RdQ+K/adAlj43r2zZwIM4PYBKmiVEXAL5sZrZP1MF2vB99CgJITMSRsxHiWDGcScf4Rhg27Z64SNcQFQ0XmVC20CITjeUHmgnUR5c7otC/BBLkupnZvDK/OA+XvzYTHGkowU2xo8s1Wr/yceplVFAHsKt0hV8GkoCGDny563/8Ovz7aCQrJI/jBeWv9Nr7jv6865JZoJ4x1wKZ5S6isRl4iCjPC9yOQdNZOmCw72zIzL58MFC+5H8XcBxrOwsEHJtXl1TUrmLrWf05TADXly4ZIHo8+AZR73BWamqv0RHqCCTQLZq2A7MBkWfBsbdnmP9CN/qAp7QeR+/zKz2//hCzRy1ENBB306XQMNyQvKAxjDCxeSSm6f6ywUh2/FVTx+muumvLr7YoPEk77wjrOpMXRoX4qK910Bktzvu/b4aIBXqGUrO7ti2QZa/dlqR/6///0gbHcj/KIP7d+5nBbioVW18D2YNVayMj0gNrR32T5UN2HGsuBFOHZMAHKiKNPQoj/X2J32Zk3/0dO4B0Vz2GBAjyfVDZjlPMBQdwEGXSgIUVjKZ86MITP6DfFQzc6D/85ELGZPSWDR29Ux5sJKtJLrnbnbaHffolLQBTtP4ZgHJ8NxCEPG8uUEqaSIdHdxGBzfqTFpSek2KJMto/AbW+d66VYCjvB/Xu8NT5YNljsMooVL6x5e0BaUpXAjz4OeeJ8kj4Ak/sq0Z3o1S+kofvgogSaBuxxSYYDzQd1rXoRvE79P+KBk8xKO24vCIyTWDwAAA"/>' +
    '<image class="ag-eyes" x="350" y="197" width="211" height="96" href="data:image/webp;base64,UklGRuIMAABXRUJQVlA4WAoAAAAQAAAA0gAAXwAAQUxQSA4GAAANGTJpG0Z71r/kaYjof5KUsJ7Gt2vbriRJshWcOvv/vwzOIx6Myd6yRf0x+sIOHjIwJXjIwHAaERsL0GAGrAXYkyJiAibgMzn5Zwl+JiydgMTDV59jC/AXfJ61VJIf+ylIVeUhI3t+UTcJcy5HMhD5iVGpqjxQpL7PL9lNGz8SxNIqa5/OGEmNUZWHifu0JOr4vqejFmP6Kx53B03XMY6WPDgkEBk/dBQix2hZSngX8f74OJUarR4ckl2j3Y/7aHjObrF4whjx3OV5m0rx4HBXHfdRtuTZxfIhNVoQLd733X5wYLu1YYv1JlUVqFa4z249KBJIyjLnmKoC7I2QIFkiAWkdRZLedRbPJmDOWILkGSFXyOmSlFWAtIhEayG2uMiSQBUCIEHCggmgNKlZpwvqqkpxmWUEIQlAKDALqgyVRiG1nCop9l01tiIBaT0yEhlpMs8dNabnAkzPkWHqIErlRNWa951kI6rKllYiI4WjVaN7PpMqcHQ6Yahpcz/ujJachKqGp9jIqlbq3auQJYX70Zp/wHIEIHVULJiA5V1f1q73VpXklRIst2IzqDGYU1oDfRbXo+79e+beUQEIUiwZUlaEb741iarkFZLK3F0tbKaoUe5egzTbU937t31ws1qx1gRQmnPbv+p2c1q9UrX0fVbYTFntKFtaSoLi2vybD96gxtpTJPJtnztVvLxSwb3YUMlu9+Hu5VzHfX99+xrUOMcUiSVkv0rDN7VNwV3jOVoId9pd7+hqnGuKqkq39XIc+eDWWzZFMtcrc3qpRORtiHOupEo2AelF1/H4JmFbrbrf2RdLkinEeScBU4lfIvc2PwgbK6gRe7GKrcYmVkLvJM9rUd8cbGcU6FQJSGysnRb0DAGxPXPnfi/5REmV7W1xd44DS89ss2fn+kS3TlRtc2TluJd793bJk+s1vfskSQX12hbIfQztu7VZWBnHqZLCO21bgKpqzXN6uyRnHHTrBNVKt6mWjQnUuHvfMtw1ruXuV0sdzR/sI2ytoEbsTVOOa/Z5ghqj9puL7bWdUaDtkpQRSa+GWuKptj3pIkd6tFmIEMSrK1T1LjY4tl5Xicsr1NohNjhh7+0u5fLg0Ji1RSS3/l0HukAFE7aIii1VXaKUZbHFoWmK1MVRlFHKJlHQ+1FcHlEps80RcjVdHAyDnm0iFo1cnoIJtVEUTC5vEttio5PYzsWBopPNIsxwaQW0MpsdQJdHqipt14U2DHreXxRMqPcVSWyL9xeEmXp/QQDxc/9vfxAi5xaEyEMhSU1ybklqErK6IES2yHbq/DSVrC6p6oJaQSJJyUoomDTOvWJZtb4qtCeppVIN3CvJOmLRyNmJqo7IymiMery1kGWSNPc+02odKeS9cf5qeSPW58HV3MLSAc2vK9VaSHfl3JJkkp6wcqkf4zumtZTKuz64VyyyirKs4/zo3j8ovJ4ghMr9aVyve1+I2f2rf9zHvvcky9UwnZFzo6y5M6TVJKlJcKkfDKJlhDnyxNx3V2qh1EAffPCmccogRNbiuDFs1mQ74HIfhKVTQ/V0vP5gzhRZJEl5n/+tp1MkqUnIStQzmmXISiiYNMCRgxZKCpSq+633sHBQ3/97/6tOZDtZRxI5lZuS1RgGzxUQVjn9dFxtLaTyvP3p+I05aUVdqnVUZLtVF8VKJaXqOeu1pev9N/3Wl2H2/pb2Tea0YtAxtYIapdnlHOC1gCVWrtgZSaJFhHM8idOK4piPkFqsRrTvf6rIJa0kAVMrQ5TdEhZOjXBqNe4tb24VslAq9UFXa1FDrCa2UysDRw5aJikWlKpdrVtYPh/wp/d8y95DWE1JXYP1CwhnLPVjfMe0FlP2vr/rNzYRIqtIE6blDM5e5f40rte9L0Xf33H9a0i16oJaQymzPzYusEv9YBAtJDGuhjYKdkJlqdRoN89xv0S43Adh8apDAI2j3XZVyDJJ6qbHjw8usyMHLZU0nuvBUz12ERYO9uPb6vWFQkBYq9THcRx7Nwur3B//m2/QpVq3yn1c21PvcyFmn2+pbzAPYpfdWoujZYRrvBYPZEe9irB0aoTnA1ZQOCCuBgAA8CkAnQEq0wBgAD49HItDoiGhFktkjCADxLGB2A5zIH07Icka9oc8HgRIlh25k968FlJVq9qpPkufTrU1NH8dH0t7AvR0IAiihVyTNX/NbPZU6G//ZWYRtnJrhq7mdOnLLmV3kGgCQypOHRDXYcQyvrFGqszpNiFdLeYAajnctOwtogaTnQEq6HjbThlG/4KM/3pYTAAH834IZAF74ZN9PrICn0zVFTdrUzfy8EhXqRa5L0qAIgfcvWCtMgljO1cKNWx+cr5t6Jhahh6md/G5cnLRWONxURh2NHioaWg1fhzg/TQEKi1gwB+i01Z4ma1VBOqfNy5/NvhHtPXnVW+Ib/Ex08M1T3rpiYqUxcKA9qoka9//TlMVtdw+lEy3EG+PF0I/0HEDaPb2JUlB9xxMk3YqRDJjlf6O5/a6KJEo3y50MG3tmKS/umpqgviV9hIQIl/uZ2IVAAAA/v+H+XtTseB9rtYw46VHxl5vVciFpYdjhYquBTledK2KBHv1GedeajvT6tEQIAdvkxVQlCecpfb9ifsjiv3N/y2sth7QHq9CgSJYLwNJBiCGRsFu250Y+KpqfgDPEKumzMsvv5gclUhqXb90s5viGTTKft5LhVhvJHww3TP0j07vwgDpVKYLG0xnb3LB9nJnVZDlEXQADfR9oz3qr7M1FEK64cre1XXdKs6PCAheNCF9aH1iTT7esnYEAlaYTIBsegS114J9pq9Ow+RmesWoH/ZKYLke1pZz98cmzgzjaRLyuVWzX9aRO/WemBT9U/YRg1VTlN0dlQhsl/m08RJVIlPgdZzj7xIqQvDj1vx3qgRTICTAkqTawEAEAzPbkV/iCS+YvK8XIyoEo9isyBbhQOcYrfmKOkbVANw1cnXBMwTRIDYPeGEV5F99LQhmp1c5CL377Dm/FrmvmvVdee/GsnWxNJZ+4mS98Rr0lsFuYJ78L/OVF9Lksf4J8q9FtS9rcBlBL4XUlvqrbZgD/Ubdgh9R1RQS7wClJ9TXK6Ty4Hnzr5NQ7Dqvkg8mjfyE1hzudTbxSjFalq+DV040Hl6yJNXMLhSN1oRDHMI7tBeqKcDqG+jyjZdYhCHcyFqfcUiK84lCvHto5dmhIwveLUMrecf8DU+V2GJZbTZe3dTvpzrwLzn7hzMEzEDr9Y+tQY6dHnMIeqThvLB27tG2Ty8Uzt1f0X0iDcLb+NdRJIA8zFiIgPoKxV4VZDXqdX3Vv3FT/0wmq/K4uVAQkN2ufQGO4ege7NVq/pyJ/mobdIVWmNngO1uKT78ekzOoV3A6ixCwFZzgYKwCP1fCsayvBsb58oPr6qY7f5KWkEM4cXJF6xsubH5PKfpoSS2qElFL4pj2aQFESIO6jw30o/II2jLxKnPulKh+uPgd58LwBMqixYRUQGpucrXjCCsVCvHl0Ly33BIE6EKUw+aFlFpQZKm8rUeY+WO0EJblJ6rP/cjkLBVwDn0u+TGdCcNmRV7kly8wzzIEX80QumIlA/Djk9diXqDxOXJkuY4LPvrxv5XOom8VCGVUlkiLNM8xasCjoqtgXe7kP+HDyObSOzhXtbyf4VBww+8iQFPbQGh+1QRAjHbHn98XS6Ib/8poBNU6cTOyLzh5vWkK2nWiRMcmKxmk5fKcMmkgu3i+S/Os83q7acZ1UuoSfmJ8Xc9voKxCmpe6b2WDxd8wPkJEYbB4BVIAspnXzgRqr8xpLVBSIvjkazDMx1dhCrLMh+PeUfhxt/XD31QPJ7Cf8Ww2hTYRBQrsIlT2uJVzSfs0neSSzmLQ7/ZfUeHblVF9OPpRxULotmulcPQBSHjlkydbyFJ/e7HZe8ykmqspK+hF03Wo4SkL2W7DfE+D31h+1Hi9G8oMO3coaKgyJuu6QIpNXyU5N9BahuGQBP3GOZQMUJvPDAsHUhaBtVU+VFetVoQv4Nd3JMOhmeETdh3nsHlBJ/AOcPCiXD0oHixAjaNayFzNZhz5AgB/gxBoLalZtBLJRd0tFeZJB3YNEQxnPT3fRhX/7l7/56uUBsvNEPIb+fVrOT/laqrm/PHg4SvTpOiyM1VmRcjY3O77ARJhNyx9KFzX8ZJePOf/H0+w4W7GxVX4es4ucr0zqAC+MJ+6f0+41c9AJ/aWoyBKDTaegqnf67z1QeEFr8/PpaIe/q7fgnhIC/WXi4ZIJX13pIXCWPmkAPkh/+vx/xc/iIr+atBgPOL/yqX8X4NPL4oBvJL+3heRQRSvYDW11EPSq8lvv9L1eTc45/6moJ2D+YsATbNQxAQ+gecctNvpjJwA"/>' + '</svg>';
}
/* "You" above what the owner asked and "Blaze" above each answer (the words come from the language list) */
function agentLabelCss(){
  var q = function(x){ return String(x).replace(/[\\"\n]/g, ''); };
  return '<style>.ag-out .ag-msg:before{display:block;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin-bottom:5px;color:#F2B529;content:"' + q('Blaze') + '";}' +
    '.ag-out .ag-msg.me:before{color:#7CF0C4;content:"' + q(tr('You')) + '";}' +
    '.ag-out .ag-msg.ag-think:before,.ag-out #agWait:before{content:none;display:none;}</style>';
}
/* ---- Watch Blaze work: when switched on, Blaze does an action on the real screens, and shows what it is doing (a caption, a ring around what it taps). Since 2026-12-20 (owner's ask) his pointer glides across the screen to each thing, taps it with a ring, and types each box letter by letter. Stop ends it. ---- */
var _watch = { stop:false, busy:false };
/* on unless the owner unticks it (automated browsers start with it off) */
function agWatchOn(){ try{ var w = JSON.parse(localStorage.getItem(AI_KEY) || '{}').watch; return typeof w === 'boolean' ? w : !navigator.webdriver; }catch(e){ return false; } }
/* opens the form, then shows Blaze typing into it field by field. The values are already final, so Stop just puts them back.
   The owner can keep typing while he works (owner, 2026-12-19: "it must not stop me from typing"): nothing covers the screen, a box the
   owner types in is left to the owner, and a tap on a form button first puts every box Blaze is still typing to its full value. */
function agWatchTouched(el){ return !!(_watch.touched && el && _watch.touched.has(el)); }
async function agWatchType(el, value, per, ms){
  var by = Math.max(1, Math.ceil(value.length / (per || 40)));
  for(var k = by; k < value.length && !_watch.stop && !_watch.rush && !agWatchTouched(el); k += by){ el.value = value.slice(0, k); await new Promise(function(r){ setTimeout(r, ms || 25); }); }
  if(!agWatchTouched(el)) el.value = value;
}
/* the page and button a person would tap for each kind of document (owner, 2026-12-20: "I want to see the cursor move across the screen and click on the invoice page") */
function agWatchRoute(label){
  var l = String(label || '');
  if(/invoice/i.test(l)) return { tab:'invoices', tile:'tab-invoices', name:'Invoices', btn:'#invNewBtn', btnName:'New invoice' };
  if(/quote/i.test(l)) return { tab:'invoices', tile:'tab-invoices', name:'Invoices' };
  if(/expense/i.test(l)) return { tab:'expenses', tile:'tab-expenses', name:'Expenses', btn:'#fabBtn', btnName:'Add expense' };
  return null;
}
function agWatchShow(open, label){
  if(!agWatchOn() || _watch.busy){ open(); return; }
  var full = [], steps = [], rt = agWatchRoute(label);
  if(rt){
    if(State.tab !== rt.tab){
      if(!document.querySelector('[data-launch="' + rt.tile + '"]')) steps.push({ say:'Going to the dashboard', run:function(){ closeModal(); try{ closeAgentPanel(); }catch(e){} setTab('dashboard'); }, wait:700 });
      steps.push({ say:'Tapping ' + rt.name, run:function(){ closeModal(); }, wait:250 });
      steps.push({ say:'Tapping ' + rt.name, find:function(){ return document.querySelector('[data-launch="' + rt.tile + '"]'); }, click:true, look:450, wait:800, run:function(){ if(State.tab !== rt.tab) try{ setTab(rt.tab); }catch(e){} } });
    }
    if(rt.btn) steps.push({ say:'Tapping ' + rt.btnName, find:function(){ return document.querySelector(rt.btn); }, tap:true, look:450, wait:200 });
  }
  steps.push({ say:label || 'Opening the form', run:function(){
    open();
    return new Promise(function(done){ setTimeout(function(){
      var all = document.querySelectorAll('#modalRoot input, #modalRoot textarea'), n = 0;
      Array.prototype.forEach.call(all, function(el){
        if(n >= 12 || el.readOnly || el.disabled || !el.value || !el.offsetParent || !/^(text|tel|email|number|textarea|search)$/.test(el.type) || /search/i.test(el.id + ' ' + el.placeholder)) return;
        n++; var value = el.value, name = (el.labels && el.labels[0] ? el.labels[0].textContent : el.placeholder || '').trim().slice(0, 30);
        full.push({ el:el, value:value });
        if(!_watch.rush) el.value = '';   /* the box is typed in again in front of the owner, letter by letter */
        steps.push({ say:name ? 'Filling in ' + name : 'Filling in', find:function(){ return el; }, tap:true, look:300, wait:250, run:async function(){
          if(el.type === 'number'){ if(!agWatchTouched(el)) el.value = value; return; }
          await agWatchType(el, value, 80, 45);
        } });
      });
      done();
    }, 450); });
  } });
  agWatchRun(steps, function(){ full.forEach(function(f){ if(f.el.isConnected && !agWatchTouched(f.el)) f.el.value = f.value; }); }, full);
}
/* finish now: every box Blaze is still typing gets its full value straight away (not boxes the owner typed in), the rest of the steps run without waiting */
function agWatchRush(){
  if(!_watch.busy) return; _watch.rush = true;
  (_watch.pending || []).forEach(function(f){ try{ if(f && f.el && f.el.isConnected && f.el.tagName !== 'SELECT' && f.value != null && f.value !== '' && !agWatchTouched(f.el)) f.el.value = f.value; }catch(e){} });
}
/* Blaze's pointer glides to each thing it taps and shows a ring where it taps. It moves with requestAnimationFrame, because the simple
   look switches CSS motion off; with the phone set to reduce motion it jumps instead (owner asked for the moving pointer on 2026-12-20). */
function agCurStill(){ try{ return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
function agCurMove(cur, x, y, fast){
  return new Promise(function(done){
    var sx = parseFloat(cur.style.left), sy = parseFloat(cur.style.top); cur.style.display = 'block';
    if(fast || agCurStill() || isNaN(sx) || isNaN(sy) || typeof requestAnimationFrame !== 'function'){ cur.style.left = x + 'px'; cur.style.top = y + 'px'; done(); return; }
    var dist = Math.sqrt((x - sx) * (x - sx) + (y - sy) * (y - sy)), dur = Math.min(950, Math.max(380, dist * 0.9)), arc = Math.min(70, dist * 0.12), t0 = 0;
    function step(ts){
      if(!t0) t0 = ts; var k = Math.min(1, (ts - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      cur.style.left = (sx + (x - sx) * e) + 'px'; cur.style.top = (sy + (y - sy) * e - Math.sin(Math.PI * k) * arc) + 'px';
      if(k < 1 && !_watch.stop) requestAnimationFrame(step); else { cur.style.left = x + 'px'; cur.style.top = y + 'px'; done(); }
    }
    requestAnimationFrame(step);
  });
}
function agCurTap(cur){
  var x = parseFloat(cur.style.left) + 3, y = parseFloat(cur.style.top) + 2, r = document.createElement('div');
  r.style.cssText = 'position:fixed;z-index:100002;pointer-events:none;border-radius:50%;border:3px solid #F2B529;box-shadow:0 0 0 2px rgba(0,0,0,.35);left:' + (x - 6) + 'px;top:' + (y - 6) + 'px;width:12px;height:12px;';
  document.body.appendChild(r); cur.style.transform = 'scale(.82)'; setTimeout(function(){ cur.style.transform = ''; }, 160);
  if(agCurStill() || typeof requestAnimationFrame !== 'function'){ setTimeout(function(){ r.remove(); }, 300); return; }
  var t0 = 0; (function f(ts){ if(!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 420), sz = 12 + k * 38; r.style.width = r.style.height = sz + 'px'; r.style.left = (x - sz / 2) + 'px'; r.style.top = (y - sz / 2) + 'px'; r.style.opacity = String(1 - k); if(k < 1) requestAnimationFrame(f); else r.remove(); })(0);
}
/* while Blaze works on the screen his own panel, his figure and his chat page step aside, so the owner sees the whole form (owner, 2026-12-27:
   "the blaze page must disappear and return when he asked the questions"). They come back when he is done, with his next question or the Confirm
   button. The thin bar at the top with Stop stays. Between two jobs that follow each other the panel stays away, so it does not flicker. */
function agAside(on){
  var h = document.documentElement; clearTimeout(_watch.back);
  if(on){
    if(!document.getElementById('bzAsideCss')){ var s = document.createElement('style'); s.id = 'bzAsideCss'; s.textContent = 'html #bzDock,html #bzAlive,html .overlay.ag-dock{transition:none !important;}html.bz-working .overlay.ag-dock *{transition:none !important;}html.bz-working{--bzh:14px !important;}html.bz-working #bzDock,html.bz-working #bzAlive,html.bz-working .overlay.ag-dock{visibility:hidden !important;pointer-events:none !important;}html.bz-working .overlay.ag-dock *{visibility:hidden !important;}'; document.head.appendChild(s); }
    h.classList.add('bz-working'); return;
  }
  _watch.back = setTimeout(function(){ if(!_watch.busy && !(_watch.queue && _watch.queue.length)) h.classList.remove('bz-working'); }, 250);
}
function agWatchEnd(){ var o = document.getElementById('agWatchOv'); if(o) o.remove(); _watch.busy = false; agAside(false); }
function agWatchRun(steps, done, pending){
  /* a new job while Blaze is still showing one: the one on screen finishes at once and the new one follows */
  if(_watch.busy){ agWatchRush(); (_watch.queue = _watch.queue || []).push([steps, done, pending]); return; }
  _watch.busy = true; agAside(true); _watch.stop = false; _watch.rush = false; _watch.touched = new WeakSet(); _watch.pending = pending || [];
  var mine = function(e){ if(e.isTrusted && e.target && e.target.nodeType === 1) _watch.touched.add(e.target); };
  var tap = function(e){ if(!e.isTrusted || !e.target || !e.target.closest) return; if(e.target.closest('#modalRoot button, #modalRoot [type=submit], #bzDock button')) agWatchRush(); };
  document.addEventListener('keydown', mine, true); document.addEventListener('input', mine, true); document.addEventListener('click', tap, true);
  var ov = document.createElement('div'); ov.id = 'agWatchOv';
  ov.innerHTML = '<div id="agWatchBar" style="position:fixed;left:8px;right:8px;top:8px;z-index:100000;display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;background:#0B3D2E;color:#fff;border:1px solid #2FD6A0;font-size:13.5px;font-weight:700;box-shadow:0 4px 18px rgba(0,0,0,.4);"><span style="color:#F2B529;">Blaze</span><span id="agWatchSay" style="flex:1;">' + esc(tr('Starting')) + '</span><button type="button" id="agWatchStop" style="all:unset;cursor:pointer;padding:5px 11px;border-radius:999px;background:#d33;color:#fff;font-size:12px;font-weight:800;">' + esc(tr('Stop')) + '</button></div>' +
    '<div id="agWatchRing" style="position:fixed;z-index:99999;pointer-events:none;display:none;border:3px solid #F2B529;border-radius:10px;box-shadow:0 0 0 3px rgba(0,0,0,.35);"></div>' +
    '<div id="agWatchCur" style="position:fixed;z-index:100001;pointer-events:none;display:none;width:22px;height:22px;"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l16 9-7 2-3 7z" fill="#F2B529" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg></div>';
  document.body.appendChild(ov);
  ov.querySelector('#agWatchStop').addEventListener('click', function(){ _watch.stop = true; });
  var say = ov.querySelector('#agWatchSay'), ring = ov.querySelector('#agWatchRing'), cur = ov.querySelector('#agWatchCur'), i = 0;
  cur.style.left = Math.round(window.innerWidth / 2) + 'px'; cur.style.top = Math.max(60, window.innerHeight - 170) + 'px'; cur.style.display = 'block';
  function pause(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  (async function(){
    try{
      for(; i < steps.length && !_watch.stop; i++){
        var st = steps[i]; say.textContent = tr(st.say || 'Working'); ring.style.display = 'none';
        var el = null; try{ el = st.find ? st.find() : null; }catch(e){}
        if(el){
          var ae = document.activeElement, typing = ae && ae !== el && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
          if(!typing && !_watch.rush){ try{ el.scrollIntoView({ block:'center' }); }catch(e){} }   /* no jumping about while the owner types */
          await pause(120);
          var r = el.getBoundingClientRect();
          if(r.width > 0 && r.height > 0){
            await agCurMove(cur, r.left + Math.min(r.width * 0.5, 36), r.top + r.height * 0.55, _watch.rush);
            ring.style.cssText += ';display:block;left:' + (r.left - 4) + 'px;top:' + (r.top - 4) + 'px;width:' + (r.width + 8) + 'px;height:' + (r.height + 8) + 'px;';
          }
          await pause(_watch.rush ? 0 : (st.look || 650));
          if(_watch.stop) break;
          if((st.click || st.tap) && r.width > 0){ agCurTap(cur); await pause(_watch.rush ? 0 : 230); }
          if(st.click){ try{ el.click(); }catch(e){} }
        }
        if(st.run){ try{ await st.run(el); }catch(e){} }
        await pause(_watch.rush ? 0 : (st.wait || 450));
      }
    } finally {
      var stopped = _watch.stop; agWatchEnd();
      document.removeEventListener('keydown', mine, true); document.removeEventListener('input', mine, true); document.removeEventListener('click', tap, true);
      toast(tr(stopped ? 'Stopped. What Blaze already did stays done.' : 'Blaze is done.'));
      if(done) try{ done(stopped); }catch(e){}
      var nx = _watch.queue && _watch.queue.shift(); if(nx) setTimeout(function(){ agWatchRun(nx[0], nx[1], nx[2]); }, 50);
    }
  })();
}
/* the steps to put products in the cart on the Sell screen and, if asked, charge them, the way a person would */
function agSellSteps(lines, pay){
  var steps = [{ say:'Opening Sell', run:function(){ closeModal(); if(State.tab !== 'sell') setTab('sell'); }, wait:700 }];
  lines.forEach(function(x){
    var id = x.p.id;
    steps.push({ say:'Picking ' + x.p.name, find:function(){ return document.querySelector('[data-tick="' + id + '"]'); }, click:true, run:function(){
      if(!State.cart.some(function(i){ return i.productId === id; })) addToCart(id);
      if(x.qty > 1) setCartQty(id, x.qty);
    }, wait:350 });
  });
  steps.push({ say:'Opening the cart', find:function(){ return document.getElementById('openCartBtn'); }, click:true, wait:600 });
  if(pay){
    steps.push({ say:'Tapping Charge', find:function(){ return document.getElementById('chargeBtn'); }, click:true, wait:600 });
    steps.push({ say:'Choosing ' + pay, find:function(){ return document.querySelector('[data-pm="' + pay + '"]'); }, click:true, wait:500 });
    steps.push({ say:'Confirming the sale', find:function(){ return document.getElementById('confirmChargeBtn'); }, click:true, wait:900 });
    steps.push({ say:'Opening the receipt preview for you to confirm', find:function(){ return document.getElementById('salePreviewBtn'); }, click:true, wait:300, look:900 });
  }
  return steps;
}
/* Blaze's voice: a deep male voice. The phone supplies the voices, so this picks the deepest male English one it has (or the one chosen in the Blaze panel) and lowers the pitch */
function bvAll(){ try{ return (window.speechSynthesis.getVoices() || []).filter(function(v){ return /^en/i.test(v.lang); }); }catch(e){ return []; } }
function bvPick(){
  var vs = bvAll(), saved = ''; try{ saved = localStorage.getItem('pesa_voice_v1') || ''; }catch(e){}
  if(saved){ var sv = vs.filter(function(v){ return v.name === saved; })[0]; if(sv) return sv; }
  var male = /(Guy|David|Mark|Christopher|Daniel|Fred|Aaron|Matthew|Alex|Tom|James|George|Ryan|Liam|Google UK English Male|Male)/i, fem = /(female|zira|samantha|susan|hazel|aria|jenny|karen|moira|tessa|fiona|victoria|catherine|linda|heera)/i;
  var us = vs.filter(function(v){ return /^en[-_]US$/i.test(v.lang); }), pool = us.length ? us : vs;
  return pool.filter(function(v){ return male.test(v.name) && !fem.test(v.name); })[0] || vs.filter(function(v){ return male.test(v.name) && !fem.test(v.name); })[0] || pool.filter(function(v){ return !fem.test(v.name); })[0] || pool[0] || null;
}
function bvApply(u){ try{ var v = bvPick(); if(v){ u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.pitch = 0.5; u.rate = 0.88; u.volume = 1; }catch(e){} return u; }

/* Blaze's studio voice from ElevenLabs, through the shop's own "speak" function (the ElevenLabs key stays on that server, never in the app).
 * Optional: switch it on in the Blaze panel. If it cannot be reached, the phone's own voice is used and the owner is told once. */
var _bv = { audio:null, down:0, told:false };
/* the studio voice switch is hidden unless it is already on or was shown on purpose (localStorage pesa_eleven_show = 1) */
function bvStudioShown(){ try{ return localStorage.getItem('pesa_eleven_v1') === '1' || localStorage.getItem('pesa_eleven_show') === '1'; }catch(e){ return false; } }
function bvRemoteWanted(){ try{ return localStorage.getItem('pesa_eleven_v1') === '1'; }catch(e){ return false; } }
function bvRemoteOn(){ try{ return bvRemoteWanted() && aiCfg().ready && Date.now() > _bv.down; }catch(e){ return false; } }
function bvUrl(){ return String(aiCfg().url || '').replace(/\/assistant\/?$/, '/speak'); }
function bvRemoteStop(){ try{ if(_bv.audio){ _bv.audio.onended = null; _bv.audio.onerror = null; _bv.audio.pause(); _bv.audio = null; } }catch(e){} }
function bvRemote(text, ok, bad){
  var c = aiCfg(), ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null, to = setTimeout(function(){ try{ ctl && ctl.abort(); }catch(e){} }, 15000), done = false;
  var fail = function(why){ if(done) return; done = true; clearTimeout(to); _bv.down = Date.now() + 10 * 60000; if(!_bv.told){ _bv.told = true; try{ toast(tr('The studio voice could not be reached, so the phone voice is used for now.') + (why ? ' (' + why + ')' : '')); }catch(e){} } if(bad) bad(); };
  bvRemoteStop();
  fetch(bvUrl(), { method:'POST', signal:ctl ? ctl.signal : undefined, headers:{ 'Content-Type':'application/json', 'x-pesa-key':c.key }, body:JSON.stringify({ text:String(text).slice(0, 500) }) })
    .then(function(r){ if(!r.ok) return r.json().catch(function(){ return {}; }).then(function(j){ throw new Error(j.error || ('http ' + r.status)); }); return r.blob(); })
    .then(function(b){
      if(done) return; clearTimeout(to);
      var a = new Audio(URL.createObjectURL(b)); _bv.audio = a; _bv.told = false;
      a.onended = function(){ if(done) return; done = true; try{ URL.revokeObjectURL(a.src); }catch(e){} _bv.audio = null; if(ok) ok(); };
      a.onerror = function(){ fail('audio'); };
      var pr = a.play(); if(pr && pr.catch) pr.catch(function(){ fail('blocked'); });
    }, function(e){ fail(String((e && e.message) || 'failed').slice(0, 40)); });
}
/* ---- voice: speak a command, hear the answer; voice notes are longer talking sent when you stop ---- */
function agSpeakOn(){ try{ return JSON.parse(localStorage.getItem(AI_KEY) || '{}').speak === true; }catch(e){ return false; } }
function agSpeakSupported(){ return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }
function agSpeakStop(){ try{ bvRemoteStop(); }catch(e){} try{ if(agSpeakSupported()) window.speechSynthesis.cancel(); }catch(e){} }
function agSpeak(text){
  if(!agSpeakSupported()) return false;
  var t = String(text || '').replace(/https?:\/\/\S+/g, '').replace(/[*_#`]+/g, ' ').replace(/\s+/g, ' ').trim(); if(!t) return false;
  if(bvRemoteOn() && State.settings.language !== 'af' && State.settings.language !== 'de'){ bvRemote(t, null, function(){ try{ window.speechSynthesis.cancel(); var u0 = new SpeechSynthesisUtterance(t.slice(0, 600)); bvApply(u0); window.speechSynthesis.speak(u0); }catch(e){} }); return true; }
  try{
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t.slice(0, 600)); if(State.settings.language === 'af' || State.settings.language === 'de'){ u.lang = State.settings.language === 'af' ? 'af-ZA' : 'de-DE'; u.pitch = 0.6; } else bvApply(u);
    window.speechSynthesis.speak(u); return true;
  }catch(e){ return false; }
}
/* a voice note: keeps listening through pauses until the button is tapped again, then hands the whole text over */
function agVoiceNote(btn, done){
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if(!SR){ toast(tr('Voice is not available in this browser')); return; }
  if(btn._rec){ try{ btn._rec.stop(); }catch(e){} return; }
  var rec = new SR(), text = '', stopped = false;
  rec.lang = ({af:'af-ZA', de:'de-DE'})[State.settings.language] || 'en-ZA'; rec.continuous = true; rec.interimResults = false;
  var face = btn.innerHTML; btn._rec = rec; btn.classList.add('rec'); btn.textContent = tr('Stop');
  toast(tr('Recording a voice note. Tap Stop when you are done.'));
  rec.onresult = function(e){ for(var i = e.resultIndex; i < e.results.length; i++){ if(e.results[i].isFinal) text += ' ' + e.results[i][0].transcript; } };
  rec.onerror = function(e){ if(e && e.error === 'not-allowed') toast(tr('Allow the microphone to use voice.')); else if(e && e.error !== 'no-speech' && e.error !== 'aborted') toast(tr('Could not hear that. Try again.')); };
  rec.onend = function(){ btn._rec = null; btn.classList.remove('rec'); btn.innerHTML = face; var t = text.replace(/\s+/g, ' ').trim(); if(t) done(t); };
  try{ rec.start(); }catch(e){ btn._rec = null; btn.classList.remove('rec'); btn.innerHTML = face; }
}
/* ---- helpers for the optional spoken plan on open (Hey Blaze and the other voice commands were removed on 2026-12-16) ---- */
function agAuto(){ try{ return !!navigator.webdriver && !window.__planForce; }catch(e){ return false; } }
function agName(){ try{ if(secRoleNow() === 'owner') return 'Founder'; }catch(e){} var n = State.session && State.session.name ? String(State.session.name).split(/\s+/)[0] : ''; return n || 'there'; }
var _planBub = null;
function planBubble(text, lines){
  var b = _planBub; if(b && b.parentNode) b.parentNode.removeChild(b);
  b = document.createElement('div'); b.id = 'planBub'; b.setAttribute('role', 'status');
  b.style.cssText = 'position:fixed;left:10px;right:10px;bottom:calc(116px + env(safe-area-inset-bottom,0px));z-index:9001;max-width:520px;margin:0 auto;background:#0B2E22;color:#fff;border:1px solid #1E8449;border-radius:14px;padding:10px 12px;font-size:14px;box-shadow:0 6px 24px rgba(0,0,0,.4);';
  b.innerHTML = '<div style="font-weight:700;white-space:pre-wrap;">' + esc(text) + '</div>' + (lines || []).slice(0, 6).map(function(l){ return '<div style="font-size:12.5px;opacity:.9;">' + esc(l) + '</div>'; }).join('');
  document.body.appendChild(b); _planBub = b;
  setTimeout(function(){ if(b.parentNode) b.parentNode.removeChild(b); if(_planBub === b) _planBub = null; }, 9000);
}
function planOpenOn(){ try{ return localStorage.getItem('pesa_plan_open_v1') === '1'; }catch(e){ return false; } }
var _planOpen = { due:0 };
function planOpenTick(){
  try{
    if(!planOpenOn() || agAuto() || !State.session || document.hidden || !agSpeakSupported()){ _planOpen.due = 0; return; }
    var k = todayKey(); if(localStorage.getItem('pesa_plan_open_day') === k) return;
    if(!_planOpen.due){ _planOpen.due = Date.now() + 4000; return; } if(Date.now() < _planOpen.due) return;
    localStorage.setItem('pesa_plan_open_day', k); _planOpen.due = 0;
    var r = docPlanRequest('plan my day'); if(!r) return; var txt = r.text + ' ' + (r.lines || []).slice(0, 4).join('. ');
    planBubble(r.text, r.lines); agSpeak(agName() + '. ' + txt);
  }catch(e){}
}
setInterval(planOpenTick, 3000);
/* What Blaze's action tools left behind. Things that send, record money or change stock show a Confirm button and run only when it is tapped. A draft is opened on its own page, filled in, so the owner sees it done. */
/* ---- Blaze conversation history, like a chat app: every conversation is kept with a title and a date, on this device only,
   for each business and each person separately. The owner can reopen one and carry on, start a new chat, rename, search and delete.
   Only text is kept (questions, answers and their short lines), never pictures, files or keys. ---- */
var BZC_KEY = 'pesa_bzchats_v1', BZC_MAX_CHATS = 40, BZC_MAX_ITEMS = 60;
function bzcWho(){ var ws = 'default', u = 'guest'; try{ ws = WS.id || 'default'; }catch(e){} try{ if(State.session && State.session.userId) u = String(State.session.userId); }catch(e){} return ws + ':' + u; }
function bzcAll(){ var a = {}; try{ a = JSON.parse(localStorage.getItem(BZC_KEY) || '{}') || {}; }catch(e){} return (a && typeof a === 'object') ? a : {}; }
function bzcMine(){ var m = bzcAll()[bzcWho()]; if(!m || typeof m !== 'object') m = {}; if(!Array.isArray(m.list)) m.list = []; m.list = m.list.filter(function(c){ return c && c.id && Array.isArray(c.items); }); return m; }
function bzcWrite(m){
  var all = bzcAll(), who = bzcWho();
  m.list.sort(function(a, b){ return (b.updated || 0) - (a.updated || 0); });
  m.list = m.list.slice(0, BZC_MAX_CHATS);
  for(var tries = 0; tries < 30; tries++){
    all[who] = m;
    try{ localStorage.setItem(BZC_KEY, JSON.stringify(all)); return true; }catch(e){
      if(m.list.length > 1){ var old = m.list.pop(); if(old && old.id === m.active) m.active = ''; continue; }      // the device is full: drop the oldest chat and try again
      if(m.list.length === 1 && m.list[0].items.length > 4){ m.list[0].items = m.list[0].items.slice(-4); continue; }
      return false;
    }
  }
  return false;
}
function bzcList(){ return bzcMine().list; }
function bzcGet(id){ var l = bzcList(); for(var i = 0; i < l.length; i++) if(l[i].id === id) return l[i]; return null; }
function bzcActiveId(){ var m = bzcMine(); return m.active && bzcGet(m.active) ? m.active : ''; }
function bzcSetActive(id){ var m = bzcMine(); m.active = id || ''; bzcWrite(m); }
function bzcTitleFrom(q){ q = String(q || '').replace(/\s+/g, ' ').trim(); return q.length > 60 ? q.slice(0, 57).replace(/\s+\S*$/, '') + '...' : (q || 'New chat'); }
function bzcClean(s, n){ s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 3) + '...' : s; }
/* adds one question and its answer to the open chat (a new chat starts with the first question) and returns where it went */
function bzcAdd(q, a, lines, err){
  q = String(q || '').trim(); if(!q) return null;
  var m = bzcMine(), now = Date.now(), c = m.active ? m.list.filter(function(x){ return x.id === m.active; })[0] : null;
  if(!c){ c = { id:'c' + now.toString(36) + Math.random().toString(36).slice(2, 6), title:bzcTitleFrom(q), created:now, updated:now, items:[] }; m.list.unshift(c); m.active = c.id; }
  if(c.items.length && now <= c.items[c.items.length - 1].t) now = c.items[c.items.length - 1].t + 1;      // the time is the item's own number, so it is never used twice
  var it = { q:bzcClean(q, 1500), a:bzcClean(a, 2500), lines:(lines || []).filter(Boolean).slice(0, 10).map(function(l){ return bzcClean(l, 300); }), t:now }; if(err) it.err = 1; c.items.push(it);
  if(c.items.length > BZC_MAX_ITEMS) c.items = c.items.slice(-BZC_MAX_ITEMS);
  c.updated = now; bzcWrite(m);
  return { cid:c.id, t:now };
}
/* adds a line to an answer already kept, for example what happened when the owner tapped Confirm */
function bzcAddLine(at, line){
  if(!at) return; var m = bzcMine(), c = m.list.filter(function(x){ return x.id === at.cid; })[0]; if(!c) return;
  var it = c.items.filter(function(x){ return x.t === at.t; })[0]; if(!it) return;
  it.lines = (it.lines || []).concat([bzcClean(line, 300)]).slice(-12); bzcWrite(m);
}
function bzcRename(id, title){ title = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 80); if(!title) return false; var m = bzcMine(), c = m.list.filter(function(x){ return x.id === id; })[0]; if(!c) return false; c.title = title; bzcWrite(m); return true; }
function bzcDelete(id){ var m = bzcMine(); m.list = m.list.filter(function(x){ return x.id !== id; }); if(m.active === id) m.active = ''; bzcWrite(m); }
/* takes one question and its answer out of a chat; a chat with nothing left goes too, and a chat named after that question gets the name of the next one */
function bzcDeleteItem(at){
  if(!at) return; var m = bzcMine(), c = m.list.filter(function(x){ return x.id === at.cid; })[0]; if(!c) return;
  var it = c.items.filter(function(x){ return x.t === at.t; })[0]; if(!it) return;
  c.items = c.items.filter(function(x){ return x !== it; });
  if(!c.items.length){ bzcDelete(c.id); return; }
  if(c.title === bzcTitleFrom(it.q)) c.title = bzcTitleFrom(c.items[0].q);
  bzcWrite(m);
}
function bzcDeleteAll(){ var all = bzcAll(); delete all[bzcWho()]; try{ localStorage.setItem(BZC_KEY, JSON.stringify(all)); }catch(e){} }
function bzcSearch(text){
  var q = String(text || '').toLowerCase().trim(), l = bzcList();
  if(!q) return l;
  return l.filter(function(c){ if(String(c.title || '').toLowerCase().indexOf(q) >= 0) return true; return c.items.some(function(it){ return (it.q + ' ' + it.a).toLowerCase().indexOf(q) >= 0; }); });
}
/* what Blaze is given from earlier in the open chat. Blaze's context is small (4096 tokens, with the tools and their results),
   so it gets only the last few questions and answers, cut short, and the older questions as one short line. */
function bzcContext(maxPairs, maxChars){
  var id = bzcActiveId(); if(!id) return []; var c = bzcGet(id); if(!c || !c.items.length) return [];
  maxPairs = maxPairs || 3; maxChars = maxChars || 900;
  var items = c.items.filter(function(it){ return it.q && it.a && !it.err; }), keep = [], used = 0;   // an error message (no connection, a limit) is not part of what was said
  for(var i = items.length - 1; i >= 0 && keep.length < maxPairs; i--){
    var q = bzcClean(items[i].q.replace(/\s+/g, ' '), 200), a = bzcClean(items[i].a.replace(/\s+/g, ' '), 320);
    if(used + q.length + a.length > maxChars && keep.length) break;
    used += q.length + a.length; keep.unshift({ q:q, a:a, i:i });
  }
  if(!keep.length) return [];
  var older = items.slice(0, keep[0].i).map(function(it){ return bzcClean(it.q.replace(/\s+/g, ' '), 60); });
  var turns = [];
  keep.forEach(function(k, n){
    var u = k.q;
    if(n === 0 && older.length) u = '(Earlier in this chat the owner asked about: ' + bzcClean(older.slice(-5).join('; '), 240) + ')\n\n' + u;
    turns.push({ role:'user', content:u }, { role:'assistant', content:k.a });
  });
  return turns;
}
function bzcWhen(ms){ try{ return fmtDateTime(new Date(ms).toISOString()); }catch(e){ return ''; } }
function agentWireActs(out, a, at){
  var box = out.querySelector('.ag-msg:last-child'); if(!box) return;
  (a.pending || []).forEach(function(pd){
    var row = document.createElement('div'); row.className = 'ag-btns';
    var yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn btn-primary'; yes.textContent = tr(pd.confirmLabel || 'Confirm');
    var no = document.createElement('button'); no.type = 'button'; no.className = 'btn btn-ghost'; no.textContent = tr('Cancel');
    var say = document.createElement('div'); say.className = 'ln'; say.textContent = pd.label;
    row.appendChild(yes); row.appendChild(no); box.appendChild(say); box.appendChild(row);
    yes.addEventListener('click', function(){
      yes.disabled = no.disabled = true;
      Promise.resolve().then(function(){ return pd.run(); }).then(function(msg){ row.textContent = ''; say.style.fontWeight = '700'; say.textContent = msg || tr('Done.'); bzcAddLine(at, say.textContent); }, function(){ row.textContent = ''; say.textContent = tr('That did not work. Nothing was changed.'); bzcAddLine(at, say.textContent); });
    });
    no.addEventListener('click', function(){ row.textContent = ''; say.textContent = tr('Cancelled. Nothing was changed.'); bzcAddLine(at, say.textContent); });
  });
  var dd = a.open && typeof BZ_DR !== 'undefined' ? BZ_DR.list[a.open.id] : null;
  if(dd && dd.kind === 'message' && dd.channel !== 'staff'){ var ml = document.createElement('div'); ml.className = 'ln'; ml.style.whiteSpace = 'pre-wrap'; ml.textContent = tr('Draft message to') + ' ' + dd.toName + ': ' + dd.text; box.appendChild(ml); }
  if(a.open){ var o = a.open; setTimeout(function(){ try{ agWatchShow(function(){ blazeOpenResult(o); }); }catch(e){} }, 400); }
}
function openAgentSheet(keep){
  if(keep !== true) _agFold.more = false;      // the page opens on the chat; only a redraw from inside the menu keeps the menu open
  var notes = agentNotesList().slice(0, 30), on = agentOn(), online = agentOnline();
  var logo = (typeof PESA_LOGO_DATA_URL !== 'undefined' && PESA_LOGO_DATA_URL) ? PESA_LOGO_DATA_URL : '';
  var col = { high:'#FF9B8C', med:'#F2C25A', info:'#CDEFE0' };
  var openN = notes.filter(function(n){ return n.status !== 'dismissed' && n.status !== 'done'; }), hot = openN.some(function(n){ return n.level === 'high'; });
  /* the tidy page (owner, 2026-12-27: "realy orginize and shorten blaze's ai page, it little messy"): one header line with small buttons
     (chats, new chat, menu, close), the question box with clip, voice note and send, and the chat. An empty chat shows what Blaze suggests as
     short rows and one swipe row of quick buttons. Every switch and everything else is in the menu, with tabs (Settings, Notes, Quick actions,
     Try asking me). The two buttons that were on the page twice (Pesa AI, Attach a file) are left out of the menu. */
  var ava = agentArtSvg().replace('class="ag-art" viewBox="0 0 820 516" preserveAspectRatio="xMidYMax slice"', 'class="ag-ava" viewBox="250 40 440 440" preserveAspectRatio="xMidYMid slice"');
  var tab = _agFold.tab || (openN.length ? 'notes' : 'set'), tabs = [['set', tr('Settings')], ['notes', tr('Notes') + (openN.length ? ' (' + openN.length + ')' : '')], ['qa', tr('Quick actions')], ['try', tr('Try asking me')]];
  var ic = function(d){ return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var ib = function(id, name, d, l){ return '<button type="button" class="ag-ib" data-l="' + esc(l || name) + '" id="' + id + '" aria-label="' + esc(name) + '" title="' + esc(name) + '">' + ic(d) + '</button>'; };
  var sw = function(id, on, name, sub){ return '<label class="ag-sw"><span><b>' + tr(name) + '</b>' + (sub ? '<small>' + tr(sub) + '</small>' : '') + '</span><input id="' + id + '" type="checkbox" role="switch"' + (on ? ' checked' : '') + '></label>'; };
  var html = ACCT_CSS3 + AGENT_CSS + AGENT_LOOK + AGENT_DOCK + AGENT_ALIVE + AGENT_HIST_CSS + AGENT_SHORT + AGENT_TIDY + agentLabelCss() +
    '<div class="ac-wm"><img src="' + logo + '" alt="" draggable="false"></div>' +
    '<div class="ag-mtop">' + ava + '<div class="ag-mtx"><h2 class="ag-hello" aria-label="' + esc(tr('I am') + ' Blaze, ' + tr('your Pesa AI Assistant')) + '"><b>Blaze</b></h2><div class="ag-mline"><span class="ag-pill' + (on ? '' : ' off') + '"><i></i>' + tr(!on ? 'Paused' : 'Ready') + '</span><span id="agChatTitle"></span></div></div>' +
      ib('agHistBtn', tr('Chats'), '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>') + ib('agNewChat', tr('New chat'), '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', tr('New')) + '__MORE__' +
      '<button type="button" class="ag-x" id="agClose" aria-label="' + esc(tr('Close')) + '" title="' + esc(tr('Close')) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="ag-ask"><svg class="sp" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2Z"/></svg><input id="agQ" type="text" autocomplete="off" placeholder="' + esc(tr('Ask me anything...')) + '">' +
      '<button class="ag-mic" id="agClip" type="button" aria-label="' + esc(tr('Attach a file')) + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.3 3.3 0 0 1 4.7 4.7L10.2 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7.6"/></svg></button>' + (voiceSupported() ? '<button class="ag-mic ag-note" id="agNote" type="button" aria-label="' + esc(tr('Voice note')) + '" title="' + esc(tr('Voice note')) + '">' + ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>') + '</button>' : '') + '<button class="ag-send" id="agGo" type="button" aria-label="' + esc(tr('Send')) + '">' + SEND_ICON + '</button></div>' +
    '<div class="ag-hist" id="agHist" hidden></div>' +
    '<div class="ag-out" id="agOut" aria-live="polite"></div><div class="ag-cfoot" id="agChatFoot" hidden></div>' +
    docChoiceHtml(DOC_QUICK);
  var more =
    '<details class="ag-more" data-fold="more"' + (_agFold.more ? ' open' : '') + '><summary class="ag-ib" data-l="' + esc(tr('Menu')) + '" aria-label="' + esc(tr('Menu')) + '" title="' + esc(tr('Menu')) + '">' + ic('<path d="M4 7h16M4 12h16M4 17h16"/>') + (openN.length ? '<span class="ag-fcount' + (hot ? ' hot' : '') + '">' + openN.length + '</span>' : '') + '</summary><div class="ag-fbody"><div class="ag-hhead"><button type="button" id="agMenuBack" aria-label="' + esc(tr('Back')) + '">' + ic('<path d="M15 5l-7 7 7 7"/>') + '</button><h3>' + esc(tr('Menu')) + '</h3></div>' +
    (function(){ var h = blazeHeadline(); return '<button type="button" id="agBz" class="ag-bz' + (h.on ? ' on' : '') + '" style="all:unset;box-sizing:border-box;display:flex;gap:8px;align-items:center;width:100%;margin:8px 0 0;padding:9px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.28);cursor:pointer;font-size:13px;line-height:1.35;color:inherit;background:rgba(255,255,255,.08);"><span style="width:9px;height:9px;border-radius:50%;flex:none;background:' + (h.on ? '#3ddc97' : '#f2c25a') + ';"></span><span style="flex:1;">' + esc(tr(h.text)) + '</span><b style="flex:none;text-decoration:underline;">' + esc(tr(h.go)) + '</b></button>'; })() +
      '<div class="ag-tabs" role="tablist">' + tabs.map(function(t){ return '<button type="button" role="tab" data-ag-tab="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="ag-tp" data-ag-tp="qa"' + (tab === 'qa' ? '' : ' hidden') + '>' + '<div class="ag-grid">' + AGENT_TILES.map(function(t, i){
      return '<button type="button" class="ag-tile" style="--c:' + AGENT_GLOW[i] + ';--g:' + AGENT_GLOW[i] + '40;" data-ag-t="' + i + '"><span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + t[3] + '</svg></span><span class="tt"><span class="nm">' + tr(t[0]) + '</span><span class="ds">' + tr(t[1]) + '</span></span></button>'; }).join('') + '</div>' + '</div>' +
      '<div class="ag-tp" data-ag-tp="try"' + (tab === 'try' ? '' : ' hidden') + '>' + '<div class="ag-try">' + AGENT_TRY.map(function(x, i){ return '<button type="button" data-ag-e="' + i + '">' + esc(tr(x)) + '</button>'; }).join('') + '</div>' + '</div>' +
      '<div class="ag-tp" data-ag-tp="notes"' + (tab === 'notes' ? '' : ' hidden') + '>' + (notes.length ? '<div class="rowlist">' + notes.map(function(n, i){
      return '<div class="row"><div class="main"><div class="title" style="color:' + (col[n.level] || col.info) + ';">' + esc(n.title) + '</div><div class="sub">' + esc(n.body) + '</div><div class="sub">' + esc(fmtDateTime(n.createdAt)) + '</div></div>' +
        '<div class="trail">' + (n.status !== 'dismissed' && n.status !== 'done' ? '<button class="btn btn-ghost" data-ag-x="' + i + '" type="button">' + tr('Done') + '</button>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="ac-help">' + tr('No notes yet. The assistant checks by itself every half hour and leaves notes here and in the Alert centre.') + '</div>') + '</div>' +
      '<div class="ag-tp" data-ag-tp="set"' + (tab === 'set' ? '' : ' hidden') + '>' + (agSpeakSupported() ? sw('agSpeak', agSpeakOn(), 'Read answers aloud') : '') +
      sw('agWatch', agWatchOn(), 'Watch Blaze work on the screen') +
      sw('agLead', ldOn(), 'Blaze tells me when something needs me') +
      (bvStudioShown() ? sw('agEl', bvRemoteWanted(), 'Use the studio voice', 'Needs the voice service on your own server. Ask Pesa support for the steps. With the free Kokoro voice on your own PC it costs nothing; with ElevenLabs each line uses your credits. If it cannot be reached, the phone voice is used.') : '') +
    '<div class="ac-btns" style="margin-top:10px;"><button class="btn btn-primary" id="agRun" type="button">' + tr('Check now') + '</button><button class="btn btn-ghost" id="agToggle" type="button">' + tr(on ? 'Pause assistant' : 'Turn assistant on') + '</button></div>' +
    '<details class="ag-fold ag-about"><summary>' + tr('About Blaze') + '</summary><div class="ag-fbody"><div class="ag-sub">' + tr('I help you run your shop: answer questions, open pages, record expenses and stock, message your team and keep watch.') + '</div>' +
    '<div class="rep-note">' + tr('The assistant works from your own records on this device and only does what you confirm. These are signs worth checking, not proof that anyone did anything wrong. It will not remove records: that needs a manager or owner password and a reason on the page itself. Anything it does while offline sends when the connection returns.') + '</div></div></details>' +
    '<div class="ac-foot"><i>Pesa</i><span>' + tr('Your Mula, Your Pride') + '</span></div>' + '</div>' +
    '</div></details>';
  html = html.replace('__MORE__', function(){ return more; });
  var ov = openSheet(html, { root:agentRoot() });
  var shEl = ov.querySelector('.sheet'); if(shEl) shEl.classList.add('ac-dark', 'ag-page'); ov.classList.add('ag-dock');
  var inp = ov.querySelector('#agQ'), out = ov.querySelector('#agOut');
  function go(r){ closeAgentPanel(); closeModal(); if(agWatchOn()) agDock(r.text, r.lines); if(!r.run && r.page && agWatchOn() && !_watch.busy){ agWatchRun([{ say:'Opening ' + (r.label ? String(r.label).replace(/^Open\s+/, '') : 'the page'), run:function(){ handleDrawerAction(r.page); }, wait:700 }]); return; } if(r.run){ setTimeout(function(){ agWatchShow(r.run); }, 250); return; } if(r.go === 'ainotes'){ openAiNotesSheet(); return; } if(r.page) handleDrawerAction(r.page); else if(r.go === 'alerts') openSmartSection('alerts'); else if(r.go) openSmartSection(r.go); }
  /* every question and answer is one "turn" in the open chat; older turns stay on the screen and are kept on this device */
  function quiet(){ out.querySelectorAll('.ag-turn [id]').forEach(function(el){ el.removeAttribute('id'); }); }    // only the newest turn keeps its button ids
  function turn(){
    var sg = out.querySelector('.ag-sug'); if(sg) sg.remove();
    quiet(); var b = document.createElement('div'); b.className = 'ag-turn'; out.appendChild(b); out.classList.add('ag-long');
    return b;
  }
  function seeTurn(b){ try{ if(out.scrollHeight > out.clientHeight) out.scrollTop = b.offsetTop - out.offsetTop - 4; b.scrollIntoView({ behavior:'smooth', block:'nearest' }); }catch(e){} }
  var BIN = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  /* the question before something is deleted, always in the same words and buttons */
  function askDelete(text, yes, no){
    var d = document.createElement('div'); d.className = 'ag-dask'; d.setAttribute('role', 'group');
    d.innerHTML = '<span class="ag-hask">' + esc(text) + '</span><button type="button" class="ag-hyes">' + esc(tr('Delete')) + '</button><button type="button" class="ag-hno">' + esc(tr('Keep')) + '</button>';
    d.querySelector('.ag-hyes').addEventListener('click', yes); d.querySelector('.ag-hno').addEventListener('click', no);
    setTimeout(function(){ try{ d.querySelector('.ag-hno').focus({ preventScroll:true }); d.scrollIntoView({ block:'nearest' }); }catch(e){} }, 30);
    return d;
  }
  /* a bin on every question: deletes that question and its answer (owner, 2026-12-27: "these old convos i must be able to delete") */
  function binOn(box, at){
    var me = box.querySelector('.ag-msg.me'); if(!me || me.querySelector('.ag-tdel')) return;
    var b = document.createElement('button'), name = tr('Delete this question and answer'); b.type = 'button'; b.className = 'ag-tdel'; b.title = name; b.setAttribute('aria-label', name); b.innerHTML = BIN; me.appendChild(b);
    b.addEventListener('click', function(){
      var old = box.querySelector('.ag-dask'); if(old){ old.remove(); return; }
      me.insertAdjacentElement('afterend', askDelete(name + '? ' + tr('This cannot be undone.'), function(){
        bzcDeleteItem(at); box.remove(); if(!out.querySelector('.ag-turn')) loadChat(bzcActiveId()); else chatTitle(); toast(tr('Deleted'));
      }, function(){ var a = box.querySelector('.ag-dask'); if(a) a.remove(); try{ b.focus({ preventScroll:true }); }catch(e){} }));
    });
  }
  /* under the conversation: delete the whole chat that is open */
  function chatFoot(){
    var f = ov.querySelector('#agChatFoot'), id = bzcActiveId(); if(!f) return;
    f.innerHTML = ''; f.hidden = !id; if(!id) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'agChatDel'; b.innerHTML = BIN + '<span>' + esc(tr('Delete this chat')) + '</span>'; f.appendChild(b);
    b.addEventListener('click', function(){ f.innerHTML = ''; f.appendChild(askDelete(tr('Delete this whole chat?') + ' ' + tr('This cannot be undone.'), function(){ bzcDelete(id); if(!bzcActiveId()) loadChat(''); else chatFoot(); toast(tr('Chat deleted')); }, chatFoot)); });
  }
  function staticTurn(it, cid){
    var b = document.createElement('div'); b.className = 'ag-turn';
    b.innerHTML = '<div class="ag-msg me" style="animation:none">' + esc(it.q) + '</div><div class="ag-msg" style="animation:none">' + (it.a ? '<div style="font-weight:700;white-space:pre-wrap;">' + esc(it.a) + '</div>' : '') +
      (it.lines || []).map(function(l){ return '<div class="ln">' + esc(l) + '</div>'; }).join('') + '</div>';
    binOn(b, { cid:cid, t:it.t }); return b;
  }
  function chatTitle(){ var t = ov.querySelector('#agChatTitle'), id = bzcActiveId(), c = id ? bzcGet(id) : null; if(t) t.textContent = c ? c.title : tr('New chat'); var hb = ov.querySelector('#agHistBtn'), hn = tr('History') + ' (' + bzcList().length + ')'; if(hb){ hb.title = hn; hb.setAttribute('aria-label', hn); } chatFoot(); }
  function suggest(){
    try{ var _sg = docSuggestions().slice(0, 3); if(_sg.length){ var sd = document.createElement('div'); sd.className = 'ag-sug'; sd.innerHTML = '<div class="ag-sugh">' + esc(tr('Blaze suggests')) + '</div>' + _sg.map(function(x){ return '<button type="button" class="ag-sugr" data-ag-c="' + esc(x.say) + '" data-ag-fill="' + (x.fill ? 1 : 0) + '"><span><b>' + esc(tr(x.label)) + '</b><small>' + esc(i18nSay(x.text)) + '</small></span></button>'; }).join(''); out.appendChild(sd); docWireChoices(sd, inp, ask); } }catch(e){}
  }
  function loadChat(id){
    ++_agent.say; out.innerHTML = ''; out.classList.remove('ag-long');
    var c = id ? bzcGet(id) : null;
    if(c && c.items.length){ c.items.forEach(function(it){ out.appendChild(staticTurn(it, c.id)); }); replyUnder(out.lastChild, c.items[c.items.length - 1].a, true); out.classList.add('ag-long'); setTimeout(function(){ try{ out.scrollTop = out.scrollHeight; }catch(e){} }, 30); }
    else suggest();
    chatTitle();
  }
  function newChat(){ _bdNeed = null; bzcSetActive(''); try{ BZ_DR.list = {}; }catch(e){} loadChat(''); closeHist(); try{ inp.focus(); }catch(e){} }
  /* while Blaze works: the status reads Thinking, the send button dims and the box says Blaze is thinking */
  function busy(on){
    if(!on && _bt.run) return;      // he is still working on an earlier question
    var g = ov.querySelector('#agGo'), pl = ov.querySelector('.ag-mtop .ag-pill');
    if(g) g.classList.toggle('ag-busy', !!on);
    if(inp) inp.placeholder = tr(on ? 'Blaze is thinking...' : 'Ask me anything...');
    if(pl){ if(on){ if(pl._t == null) pl._t = pl.innerHTML; pl.classList.add('busy'); pl.innerHTML = '<i></i>' + esc(tr('Thinking')); } else if(pl._t != null){ pl.classList.remove('busy'); pl.innerHTML = pl._t; pl._t = null; } }
  }
  /* jobs done in the Blaze bar: the question shows here with Blaze thinking, then the bar takes over */
  function toDock(t){
    var box = turn();
    box.innerHTML = '<div class="ag-msg me ag-in">' + esc(t) + '</div>' + agThinkHtml(true);
    seeTurn(box); busy(true);
    setTimeout(function(){ busy(false); if(box.isConnected) box.innerHTML = '<div class="ag-msg me" style="animation:none">' + esc(t) + '</div><div class="ag-msg"><div class="ln">' + esc(tr('I did this on the screen with you.')) + '</div></div>'; binOn(box, null); closeAgentPanel(); agDockSay(t); }, BZ_THINK_MS);
  }
  function show(q, r, box){
    box = box || turn();
    var h = '<div class="ag-msg me" style="animation:none">' + esc(q) + '</div><div class="ag-msg"><div style="font-weight:700;">' + esc(r.text) + '</div>' +
      (r.lines ? r.lines.map(function(l){ return '<div class="ln">' + esc(l) + '</div>'; }).join('') : '') + '<div class="ag-btns">' +
      (r.confirm ? '<button class="btn btn-primary" id="agYes" type="button">' + tr(r.confirmLabel || 'Confirm') + '</button><button class="btn btn-ghost" id="agNo" type="button">' + tr('Cancel') + '</button>' : '') +
      ((r.go || r.page) && !r.open ? '<button class="btn btn-ghost" id="agOpen" type="button">' + tr(r.label || 'Open') + '</button>' : '') + (r.next ? '<button class="btn btn-ghost" data-agnext type="button">' + esc(r.next.label) + '</button>' : '') + '</div>' + (r.choices ? docChoiceHtml(r.choices) : '') + '</div>';
    box.innerHTML = '<div class="ag-msg me ag-in">' + esc(q) + '</div>' + agThinkHtml(true);
    seeTurn(box); if(!r.talk) busy(true);
    setTimeout(function(){ if(!box.isConnected){ busy(false); return; } paint(box, h, r, q); }, r.talk ? 400 : 750);
  }
  /* a question from Blaze gets its own reply box right under it: the main ask box can be far up the screen */
  function replyUnder(box, text, still){
    out.querySelectorAll('.ag-reply').forEach(function(el){ el.remove(); });
    if(!/\?/.test(text || '')) return;
    var row = document.createElement('div'); row.className = 'ag-reply'; row.style.cssText = 'display:flex;gap:6px;margin:8px 0 0;';
    row.innerHTML = '<input type="text" autocomplete="off" aria-label="' + esc(tr('Your answer')) + '" placeholder="' + esc(tr('Type your answer here')) + '" style="flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:0;font-size:16px;color:#111;background:#fff;"><button type="button" class="btn btn-primary">' + esc(tr('Send')) + '</button>';
    var ri = row.querySelector('input'), send = function(){ var v = ri.value.trim(); if(!v) return; row.remove(); ask(v); };
    row.querySelector('button').addEventListener('click', send);
    ri.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key === 'Enter') send(); });
    (box.querySelector('.ag-msg:last-child') || box).appendChild(row);
    if(!still) setTimeout(function(){ try{ ri.focus({ preventScroll:true }); row.scrollIntoView({ block:'nearest' }); }catch(e){} }, 60);
  }
  function paint(box, h, r, q){
    busy(false); box.innerHTML = h;
    var at = r.talk && !bzcActiveId() ? null : bzcAdd(q, r.text, (r.lines || []).concat(r.confirm ? [tr('This needed a Confirm tap.')] : []), r.err); chatTitle(); binOn(box, at);
    docWireChoices(box, inp, ask);
    if(!r.confirm && !r.open && !r.talk) replyUnder(box, r.text);
    var y = box.querySelector('#agYes'), n = box.querySelector('#agNo'), o = box.querySelector('#agOpen'), btns = box.querySelector('.ag-btns');
    function after(txt, bold){ if(btns) btns.innerHTML = ''; var d = document.createElement('div'); d.className = 'ln'; if(bold) d.style.fontWeight = '700'; d.textContent = txt; var m = box.querySelector('.ag-msg:last-child'); if(m) m.appendChild(d); bzcAddLine(at, txt); }
    if(y) y.addEventListener('click', function(){
      y.disabled = true; if(n) n.disabled = true;
      Promise.resolve().then(function(){ return r.confirm(); }).then(function(msg){ after(msg || 'Done.', true); }, function(){ after(tr('That did not work. Nothing was changed.')); });
    });
    if(n) n.addEventListener('click', function(){ after(tr('Cancelled. Nothing was changed.')); });
    if(o) o.addEventListener('click', function(){ go(r); });
    var nx = box.querySelector('[data-agnext]'); if(nx) nx.addEventListener('click', function(){ nx.remove(); ask(r.next.say); });
    if(r.open){ setTimeout(function(){ go(r); }, 350); }
    seeTurn(box);
    agSpeakAfter(r.text);
  }
  function agSpeakAfter(txt){ var v = _agent.byVoice; _agent.byVoice = false; if((v || agSpeakOn()) && txt) agSpeak(txt); }
  function ask(t){
    t = String(t || '').trim(); if(!t) return; inp.value = '';
    if(_bdNeed && BD_STOP.test(t)){ var ds = doFirst(t); if(ds){ show(t, ds); return; } }      // cancel the question he just asked
    var tk = btKind(t); if(tk && !BT_SOFT[tk[0]]){ show(t, btTalk(t)); return; }      // "are you there", "are you still busy": he answers at once, also while he is working
    var df = doFirst(t); if(df){ show(t, df); return; }      // the answer to his question, or a job he can do himself
    if(BZ_NEWS_RE.test(t)){ closeAgentPanel(); closeModal(); agNewsShow(agNewsList()); return; }
    if(aiWebOn() && aiWebWanted(t)){ docLearnSeen(t, 'ai'); askAi(t); return; }      // a clear web question goes to the web, not to the page whose name is in it
    if(agMailMatch(t)){ toDock(t); return; }
    var fm = agFormMatch(t); if(fm){ toDock(t); return; }
    var nj = agJobMatch(t); if(nj && (!nj.rest || agWatchOn())){ inp.value = ''; toDock(t); return; }
    if(agentBlazeJob(t)){ docLearnSeen(t, 'ai'); askAi(t, true); return; }
    rules(t);
  }
  function rules(t){
    var r; try{ r = docSmartParse(t); }catch(e){ r = { text:'Something went wrong with that request. Nothing was changed.' }; }
    if(aiWebOn() && ((!r.confirm && !r.go && !r.page && /^I did not understand/.test(r.text) && aiWebSoft(t)) || aiWebOverGuess(t, r))){ askAi(t); return; }
    if(!r.confirm && !r.go && !r.page && /^I did not understand/.test(r.text) && aiReady()){ docLearnSeen(t, 'ai'); askAi(t); return; }
    if(r.page && !r.confirm && !r.open && /^I cannot do that one by myself yet/.test(r.text) && aiReady()){ docLearnSeen(t, 'ai'); askAi(t); return; }   // an action the rules cannot do: Blaze does it with its action tools, and the page is no longer the end of it
    if(/^I did not understand/.test(r.text)) r = { text:'I am not sure what you mean. Did you want one of these?', lines:aiReady() ? [] : [tr('I can answer more when my online brain is on: tap Menu at the top, then the line about Blaze.')], choices:tcMiss(t) };
    show(t, r);
  }
  function askAi(t, orRules){
    _dlLastQ = String(t || '').slice(0, 160);
    var token = ++_agent.say, box = turn(), hist = bzcContext(4, 1200);
    box.innerHTML = '<div class="ag-msg me ag-in">' + esc(t) + '</div>' + '<div class="ag-waitrow">' + agThinkHtml(false) + '<span id="agWait"></span><button class="btn btn-ghost" id="agStop" type="button">' + tr('Cancel') + '</button></div>';
    seeTurn(box); busy(true);
    var stop = box.querySelector('#agStop'), wait = box.querySelector('#agWait'), tk = null;
    function tick(){ if(!wait || !wait.isConnected){ clearInterval(tk); return; } var sec = Math.round((Date.now() - (_ai.t0 || Date.now())) / 1000);
      wait.textContent = tr(_ai.phase === 'searching' ? 'Searching the web' : _ai.phase === 'loading' ? 'Getting Blaze ready on this device' : 'Blaze is thinking') + ', ' + sec + ' s' + (sec > 40 ? '. This device is slow, please wait or tap Cancel.' : ''); }
    tk = setInterval(tick, 1000); tick();
    if(stop) stop.addEventListener('click', function(){ stop.disabled = true; aiCancel(); });
    ((aiWebOn() && (aiWebWanted(t) || aiWebSoft(t))) ? aiWebAsk(t).catch(function(e){ if(e && e.name === 'AbortError') throw e; return { text:tr(aiErrorText(e)), lines:[], notes:[], links:[aiWebUrl(t) ? { title:aiWebUrl(t), url:aiWebUrl(t) } : aiGoogleLink(t)], via:'web', plain:true }; }) : aiAsk(docLearnPrefix() + t, hist.length ? { history:hist } : undefined)).then(function(a){
      clearInterval(tk); busy(false); if(token !== _agent.say){ box.remove(); return; }
      var lines = (a.lines || []).concat((a.notes || []).map(function(n){ return tr('Note') + ': ' + n; }));
      if(!a.picOnly) agSpeakAfter(a.text); else _agent.byVoice = false;
      if(a.picOnly){ box.innerHTML = '<div class="ag-msg me" style="animation:none">' + esc(t) + '</div><div class="ag-msg"></div>'; }
      else box.innerHTML = '<div class="ag-msg me" style="animation:none">' + esc(t) + '</div><div class="ag-msg"><div style="font-weight:700;white-space:pre-wrap;">' + esc(a.text) + '</div>' +
        lines.map(function(l){ return '<div class="ln">' + esc(l) + '</div>'; }).join('') + (a.plain ? '' : (aiViaLabel(a) ? '<div class="ln" style="opacity:.85;">' + esc(tr(aiViaLabel(a))) + '</div>' : '') + '<div class="ln" style="opacity:.75;">' + esc(tr('Written by AI. It can make mistakes, so check important figures.')) + '</div>') + '</div>';
      var at = bzcAdd(t, a.picOnly ? tr('Pictures from the web.') : a.text, lines.concat((a.links || []).map(function(x){ return x.title + ' ' + x.url; }), (a.pending || []).map(function(pd){ return pd.label + ' (' + tr('needed a Confirm tap') + ')'; }))); chatTitle(); binOn(box, at);
      agentWireActs(box, a, at);
      var nx = !a.open && !(a.pending || []).length && !a.images && typeof ldNext === 'function' ? ldNext(t, a.used) : null, nb = nx && box.querySelector('.ag-msg:last-child');
      if(nb){ var nr = document.createElement('div'); nr.className = 'ag-btns'; nr.innerHTML = '<button class="btn btn-ghost" data-agnext type="button">' + esc(nx.label) + '</button>'; nb.appendChild(nr); nr.firstChild.addEventListener('click', function(){ nr.remove(); ask(nx.say); }); }
      var mb = box.querySelector('.ag-msg:last-child');
      if(mb && a.links && a.links.length){ var lk = document.createElement('div'); lk.className = 'ag-links';      // the pages the answer came from
        a.links.forEach(function(x){ if(!/^https?:\/\//i.test(x.url || '')) return; var l = document.createElement('a'); l.href = x.url; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.textContent = x.title || x.url; lk.appendChild(l); }); mb.appendChild(lk); }
      if(mb && a.images && a.images.length) aiPicsPaint(mb, a.images, a.picOnly, t, a.picExtra);
      seeTurn(box);
    }, function(e){ clearInterval(tk); busy(false); if(token !== _agent.say){ box.remove(); return; } if(orRules && !(e && e.name === 'AbortError')){ box.remove(); rules(t); return; } show(t, { text:aiErrorText(e), choices:docClosest(t), err:true }, box); });
  }
  /* the history list: open, rename, delete and search past chats, all inside this panel so a form behind it stays open */
  var hp = ov.querySelector('#agHist');
  function closeHist(){ if(hp){ hp.hidden = true; hp.innerHTML = ''; } }
  function histRows(){
    var box = hp.querySelector('#agHistList'), q = hp.querySelector('#agHistQ'), list = bzcSearch(q ? q.value : ''), act = bzcActiveId();
    if(!box) return;
    if(!bzcList().length){ box.innerHTML = '<div class="ag-hnone">' + esc(tr('No chats yet. Ask Blaze something and the chat is kept here.')) + '</div>'; return; }
    if(!list.length){ box.innerHTML = '<div class="ag-hnone">' + esc(tr('No chat matches that search.')) + '</div>'; return; }
    var dk = new Date(); dk.setHours(0, 0, 0, 0); var d0 = dk.getTime(), DAY = 86400000, lastG = '';
    function grp(ms){ return ms >= d0 ? 'Today' : ms >= d0 - DAY ? 'Yesterday' : ms >= d0 - 7 * DAY ? 'Previous 7 days' : ms >= d0 - 30 * DAY ? 'Previous 30 days' : 'Older'; }
    box.innerHTML = list.map(function(c){
      var g = grp(c.updated || 0), head = g !== lastG ? '<div class="ag-hgrp">' + esc(tr(g)) + '</div>' : ''; lastG = g;
      return head + '<div class="ag-hrow' + (c.id === act ? ' on' : '') + '" data-hrow="' + esc(c.id) + '"><button type="button" class="ag-hopen" data-hopen="' + esc(c.id) + '"><b>' + esc(c.title) + '</b><small>' + esc(bzcWhen(c.updated)) + ' · ' + c.items.length + ' ' + esc(tr(c.items.length === 1 ? 'question' : 'questions')) + '</small></button>' +
        '<button type="button" class="ag-hmore" data-hmore="' + esc(c.id) + '" aria-label="' + esc(tr('More')) + '">&#8943;</button><button type="button" class="ag-hmore ag-hbin" data-hdel="' + esc(c.id) + '" aria-label="' + esc(tr('Delete')) + '" title="' + esc(tr('Delete')) + '">' + BIN + '</button>' +
        '<span class="ag-hact" hidden><button type="button" data-hren="' + esc(c.id) + '">' + esc(tr('Rename')) + '</button></span></div>';
    }).join('');
    box.querySelectorAll('[data-hmore]').forEach(function(b){ b.addEventListener('click', function(){ var a = b.parentNode.querySelector('.ag-hact'); if(a) a.hidden = !a.hidden; }); });
    box.querySelectorAll('[data-hopen]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-hopen'); bzcSetActive(id); try{ BZ_DR.list = {}; }catch(e){} loadChat(id); closeHist(); }); });
    box.querySelectorAll('[data-hren]').forEach(function(b){ b.addEventListener('click', function(){
      var id = b.getAttribute('data-hren'), c = bzcGet(id), row = b.closest('.ag-hrow'); if(!c || !row) return;
      row.innerHTML = '<input type="text" class="ag-hin" maxlength="80" value="' + esc(c.title) + '" aria-label="' + esc(tr('Chat name')) + '"><span class="ag-hact"><button type="button" class="ag-hsave">' + esc(tr('Save')) + '</button><button type="button" class="ag-hno">' + esc(tr('Cancel')) + '</button></span>';
      var fi = row.querySelector('.ag-hin'); fi.focus(); try{ fi.select(); }catch(e){}
      function save(){ if(bzcRename(id, fi.value)){ chatTitle(); histRows(); } else fi.focus(); }
      row.querySelector('.ag-hsave').addEventListener('click', save);
      row.querySelector('.ag-hno').addEventListener('click', histRows);
      fi.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); save(); } else if(e.key === 'Escape'){ e.preventDefault(); histRows(); } });
    }); });
    box.querySelectorAll('[data-hdel]').forEach(function(b){ b.addEventListener('click', function(){
      var id = b.getAttribute('data-hdel'), c = bzcGet(id), row = b.closest('.ag-hrow'); if(!c || !row) return;
      row.innerHTML = '<span class="ag-hask">' + esc(tr('Delete the chat') + ' "' + c.title + '"? ' + tr('This cannot be undone.')) + '</span><span class="ag-hact"><button type="button" class="ag-hyes">' + esc(tr('Delete')) + '</button><button type="button" class="ag-hno">' + esc(tr('Keep')) + '</button></span>';
      row.querySelector('.ag-hyes').addEventListener('click', function(){ var wasOpen = bzcActiveId() === id; bzcDelete(id); if(wasOpen) loadChat(''); chatTitle(); histRows(); toast(tr('Chat deleted')); });
      row.querySelector('.ag-hno').addEventListener('click', histRows);
    }); });
  }
  function openHist(){
    if(!hp) return; if(!hp.hidden){ closeHist(); return; }
    hp.hidden = false;
    hp.innerHTML = '<div class="ag-hhead"><button type="button" id="agHistBack" aria-label="' + esc(tr('Back')) + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h3>' + esc(tr('Chats')) + '</h3><button type="button" id="agHistNew" class="ag-hnew">+ ' + esc(tr('New chat')) + '</button></div>' +
      '<label class="ag-hsearch"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" id="agHistQ" autocomplete="off" placeholder="' + esc(tr('Search chats')) + '"></label><div id="agHistList"></div>' +
      '<div class="ag-hfoot"><span>' + esc(tr('Chats are kept on this device only, for you, up to 40 chats.')) + '</span>' + (bzcList().length ? '<button type="button" id="agHistAll">' + esc(tr('Delete all chats')) + '</button>' : '') + '</div>';
    histRows();
    hp.querySelector('#agHistQ').addEventListener('input', histRows);
    hp.querySelector('#agHistNew').addEventListener('click', newChat);
    hp.querySelector('#agHistBack').addEventListener('click', closeHist);
    var da = hp.querySelector('#agHistAll'); if(da) da.addEventListener('click', function(){
      var f = da.parentNode; f.innerHTML = '<span class="ag-hask">' + esc(tr('Delete all your Blaze chats on this device? This cannot be undone.')) + '</span><span class="ag-hact"><button type="button" class="ag-hyes">' + esc(tr('Delete all')) + '</button><button type="button" class="ag-hno">' + esc(tr('Keep')) + '</button></span>';
      f.querySelector('.ag-hyes').addEventListener('click', function(){ bzcDeleteAll(); loadChat(''); closeHist(); toast(tr('All chats deleted')); });
      f.querySelector('.ag-hno').addEventListener('click', function(){ closeHist(); openHist(); });
    });
  }
  var mo = ov.querySelector('.ag-more'); function closeMenu(){ if(mo) mo.open = false; }
  if(mo){ mo.querySelector('#agMenuBack').addEventListener('click', function(){ closeMenu(); try{ mo.querySelector('summary').focus(); }catch(e){} }); mo.addEventListener('toggle', function(){ if(shEl) shEl.scrollTop = 0; }); }
  ov.querySelector('#agHistBtn').addEventListener('click', openHist);
  ov.querySelector('#agNewChat').addEventListener('click', newChat);
  docWireChoices(ov, inp, ask);
  loadChat(bzcActiveId());
  ov.querySelector('#agGo').addEventListener('click', function(){ ask(inp.value); });
  inp.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); ask(inp.value); } });
  var vn = ov.querySelector('#agNote'); if(vn) vn.addEventListener('click', function(){ agVoiceNote(vn, function(t){ _agent.byVoice = true; ask(t); }); });
  var elc = ov.querySelector('#agEl'); if(elc) elc.addEventListener('change', function(){ try{ if(elc.checked) localStorage.setItem('pesa_eleven_v1', '1'); else localStorage.removeItem('pesa_eleven_v1'); }catch(e){} _bv.down = 0; _bv.told = false; });
  var wt = ov.querySelector('#agWatch'); if(wt) wt.addEventListener('change', function(){ aiSave({ watch:wt.checked }); toast(tr(wt.checked ? 'Blaze will show what it is doing on the screen.' : 'Blaze will work quietly.')); });
  var ldc = ov.querySelector('#agLead'); if(ldc) ldc.addEventListener('change', function(){ ldSet(ldc.checked); toast(tr(ldc.checked ? 'Blaze will tell you when something needs you, never during a sale.' : 'Blaze will wait until you ask.')); });
  var spk = ov.querySelector('#agSpeak'); if(spk) spk.addEventListener('change', function(){ aiSave({ speak:spk.checked }); if(!spk.checked) agSpeakStop(); else agSpeak(tr('Blaze will read answers aloud.')); });
  ov.querySelector('#agClose').addEventListener('click', agSpeakStop);
  ov.querySelectorAll('[data-ag-t]').forEach(function(b){ b.addEventListener('click', function(){ closeMenu(); ask(AGENT_TILES[+b.getAttribute('data-ag-t')][2]); }); });
  ov.querySelectorAll('[data-ag-e]').forEach(function(b){ b.addEventListener('click', function(){ var t = AGENT_TRY[+b.getAttribute('data-ag-e')]; closeMenu(); inp.value = t; inp.focus(); }); });
  var bzb = ov.querySelector('#agBz'); if(bzb) bzb.addEventListener('click', function(){ closeAgentPanel(); setTimeout(openAiSettingsSheet, 350); });
  ov.querySelector('#agClip').addEventListener('click', function(){ aiAttachPick(function(n){ toast(tr('Attached') + ': ' + n); try{ if(_ai.docText) ask('open my document'); else if(stkIsStockFile(_ai.doc)) ask('import my stock file'); }catch(e){} }); });
  ov.querySelector('#agToggle').addEventListener('click', function(){ btSave({ agentOff: on }); openAgentSheet(true); });
  ov.querySelector('#agRun').addEventListener('click', function(){ _agent.last = 0; agentTick('manual'); toast(tr('Checked')); openAgentSheet(true); });
  ov.querySelector('#agClose').addEventListener('click', closeAgentPanel);
  ov.querySelectorAll('details[data-fold]').forEach(function(d){ d.addEventListener('toggle', function(){ _agFold[d.getAttribute('data-fold')] = d.open; }); });
  ov.querySelectorAll('[data-ag-tab]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-ag-tab'); _agFold.tab = k;
    ov.querySelectorAll('[data-ag-tab]').forEach(function(x){ x.setAttribute('aria-selected', String(x === b)); });
    ov.querySelectorAll('[data-ag-tp]').forEach(function(pn){ pn.hidden = pn.getAttribute('data-ag-tp') !== k; }); }); });
  ov.querySelectorAll('[data-ag-x]').forEach(function(b){ b.addEventListener('click', function(){
    var n = notes[+b.getAttribute('data-ag-x')]; if(!n) return;
    try{ n.status = 'dismissed'; refs.agentNotes.doc(n.id).update({ status:'dismissed' }); }catch(e){}
    openAgentSheet(true);
  }); });
}
