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
