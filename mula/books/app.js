/* Mula Books: the screens. All bookkeeping rules are in engine.js (window.MB); this file only shows them and saves.
   The books are kept on this device in IndexedDB "mulabooks" (one record per company). Nothing is sent anywhere. */
(function(){
'use strict';
var MB = window.MB;
var S = { cos:{}, order:[], cur:null, checks:{}, installEvt:null };
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function h(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]; }); }
function m(c){ return MB.fmt(c); }
function mc(c){ return '<span class="nw' + (c < 0 ? ' neg' : '') + '">' + MB.fmt(c) + '</span>'; }
function C(){ return S.cos[S.cur] || null; }
function d2(s){ if(!s) return ''; var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/* ---------------- storage ---------------- */
var Store = {
  db:null,
  open: function(){
    return new Promise(function(res){
      if(!window.indexedDB){ res(null); return; }
      var q = indexedDB.open('mulabooks', 1);
      q.onupgradeneeded = function(){ q.result.createObjectStore('companies', { keyPath:'id' }); };
      q.onsuccess = function(){ Store.db = q.result; res(q.result); };
      q.onerror = function(){ res(null); };
    });
  },
  all: function(){
    return new Promise(function(res){
      if(!Store.db){ var out = []; for(var i = 0; i < localStorage.length; i++){ var k = localStorage.key(i); if(k.indexOf('mbk_co_') === 0){ try { out.push(JSON.parse(localStorage.getItem(k))); } catch(e){} } } res(out); return; }
      var q = Store.db.transaction('companies').objectStore('companies').getAll();
      q.onsuccess = function(){ res((q.result || []).map(function(r){ return JSON.parse(r.json); })); };
      q.onerror = function(){ res([]); };
    });
  },
  chain: Promise.resolve(),
  put: function(c){
    var json = JSON.stringify(c), id = c.id;
    Store.chain = Store.chain.then(function(){
      return new Promise(function(res, rej){
        if(!Store.db){ try { localStorage.setItem('mbk_co_' + id, json); res(); } catch(e){ rej(e); } return; }
        var tx = Store.db.transaction('companies', 'readwrite'); tx.objectStore('companies').put({ id:id, json:json, saved:new Date().toISOString() });
        tx.oncomplete = function(){ res(); }; tx.onerror = function(){ rej(tx.error); };
      });
    }).catch(function(e){ toast('Could not save on this device: ' + (e && e.message || e) + '. Download a backup now.', true); });
    return Store.chain;
  },
  del: function(id){
    return new Promise(function(res){
      if(!Store.db){ localStorage.removeItem('mbk_co_' + id); res(); return; }
      var tx = Store.db.transaction('companies', 'readwrite'); tx.objectStore('companies').delete(id); tx.oncomplete = function(){ res(); };
    });
  }
};
function save(c){ c = c || C(); if(!c) return; delete S.checks[c.id]; Store.put(c); }

/* ---------------- small screen tools ---------------- */
var toastT;
function toast(t, bad){ var el = $('#toast'); if(el) el.remove(); el = document.createElement('div'); el.id = 'toast'; el.className = 'toast' + (bad ? ' bad' : ''); el.textContent = t; document.body.appendChild(el); clearTimeout(toastT); toastT = setTimeout(function(){ el.remove(); }, bad ? 6000 : 3200); }
function go(r){ if(location.hash === '#' + r) render(); else location.hash = r; }
function sheet(html, onReady){
  var md = $('#modal'); md.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><div class="sheet">' + html + '</div></div>';
  var bg = md.firstChild; bg.addEventListener('click', function(e){ if(e.target === bg) closeSheet(); });
  var f = $('input,select,textarea', md); if(f && window.innerWidth > 700) setTimeout(function(){ f.focus(); }, 30);
  if(onReady) onReady(md.firstChild.firstChild);
  return md.firstChild.firstChild;
}
function closeSheet(){ $('#modal').innerHTML = ''; }
function showErr(box, e){ var el = $('.err', box); if(!el){ el = document.createElement('div'); el.className = 'err'; box.insertBefore(el, box.querySelector('.row.end') || null); } el.textContent = e && e.message ? e.message : String(e); el.scrollIntoView({ block:'nearest' }); }
function val(box, n){ var el = box.querySelector('[name="' + n + '"]'); if(!el) return ''; return el.type === 'checkbox' ? el.checked : el.value; }
function field(label, inner, wide){ return '<label class="f' + (wide ? ' wide' : '') + '"><span>' + h(label) + '</span>' + inner + '</label>'; }
function inp(n, v, t, extra){ return '<input name="' + n + '" type="' + (t || 'text') + '" value="' + h(v == null ? '' : v) + '"' + (extra || '') + '>'; }
function sel(n, opts, v, extra){ return '<select name="' + n + '"' + (extra || '') + '>' + opts.map(function(o){ return '<option value="' + h(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select>'; }
function acctOpts(c, f, blank){ var o = blank ? [['', blank]] : []; c.accounts.forEach(function(a){ if(a.active && (!f || f(a))) o.push([a.code, a.code + ' ' + a.name]); }); return o; }
function bankOpts(c){ return acctOpts(c, function(a){ return a.bank; }); }
function vatOpts(){ return Object.keys(MB.VAT_CODES).map(function(k){ return [k, MB.VAT_CODES[k].name]; }); }
function contactOpts(c, kind, blank){ var o = blank ? [['', blank]] : []; c.contacts.filter(function(x){ return x.kind === kind; }).sort(function(a, b){ return a.name.localeCompare(b.name); }).forEach(function(x){ o.push([x.id, x.name]); }); return o; }
function download(name, text, type){ var b = text instanceof Blob ? text : new Blob([text], { type:type || 'text/plain' }); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function safeName(s){ return String(s || 'file').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60); }
function isSales(t){ return t === 'invoice' || t === 'credit'; }
function checksOf(c){ if(!S.checks[c.id]) S.checks[c.id] = MB.runChecks(c); return S.checks[c.id]; }
/** Runs a change to the books, saves and redraws; shows the reason in plain words when the engine refuses it. */
function act(fn, box, msg){
  try { var r = fn(); save(); if(box) closeSheet(); if(msg) toast(typeof msg === 'function' ? msg(r) : msg); render(); return r; }
  catch(e){ if(box) showErr(box, e); else toast(e.message || String(e), true); return null; }
}
function docStatus(c, d){
  if(d.status === 'draft') return ['Draft', 'draft']; if(d.status === 'void') return ['Void', 'void'];
  var left = MB.outstanding(c, d), credit = MB.DOC_KINDS[d.type].sign < 0;
  if(credit) return left ? ['Credit open', ''] : ['Used', 'paid'];
  if(!left) return ['Paid', 'paid'];
  if(d.due && d.due < MB.today()) return ['Overdue', 'due'];
  return [left < d.totals.gross ? 'Part paid' : 'Unpaid', ''];
}

/* ---------------- frame ---------------- */
function frame(){
  var c = C(), nav = $('#nav'), cs = $('#cosel');
  nav.hidden = !c; cs.hidden = !S.order.length;
  cs.innerHTML = S.order.map(function(id){ return '<option value="' + h(id) + '"' + (id === S.cur ? ' selected' : '') + '>' + h(S.cos[id].name) + '</option>'; }).join('') + '<option value="__all">All companies…</option>';
  var r = (location.hash || '#home').slice(1).split('/')[0];
  var map = { home:'home', sales:'sales', doc:'', purchases:'purchases', bank:'bank', reports:'reports' };
  $$('#nav button').forEach(function(b){ var g = b.getAttribute('data-go'); b.classList.toggle('on', g === r || (g === 'more' && !map.hasOwnProperty(r)) || (r === 'doc' && false)); });
  var n = $('#net'); n.textContent = navigator.onLine ? 'Saved on this device' : 'Offline, still saving'; n.classList.toggle('off', !navigator.onLine);
}
function render(){
  var parts = (location.hash || '#home').slice(1).split('/').map(decodeURIComponent), r = parts[0] || 'home', c = C();
  frame();
  var main = $('#main'), html;
  try {
    if(!c || r === 'companies') html = vCompanies();
    else html = (V[r] || V.home)(c, parts[1], parts[2]);
  } catch(e){ html = '<div class="err">Something went wrong showing this page: ' + h(e.message) + '</div><p><button class="btn ghost" data-a="nav" data-to="home">Go home</button></p>'; console.error(e); }
  main.innerHTML = html;
  window.scrollTo(0, 0);
  if(V[r + 'After'] && c) V[r + 'After'](c, parts[1], parts[2]);
}

/* ---------------- companies ---------------- */
function vCompanies(){
  var list = S.order.map(function(id){
    var c = S.cos[id], s = MB.summary(c);
    return '<div class="item" data-a="openco" data-id="' + h(id) + '"><div class="m"><b>' + h(c.name) + '</b><small>' + (c.vatNumber ? 'VAT ' + h(c.vatNumber) : 'Not VAT registered') + ' · ' + c.journals.length + ' entries</small></div><div class="a">' + mc(s.cash) + '<br><small class="muted">in bank and cash</small></div></div>';
  }).join('');
  return '<div class="hero"><img src="assets/icon-192.png" width="88" height="88" alt=""><h1>Mula Books</h1><p class="muted">Bookkeeping for many companies. It works with or without internet and checks itself after every change.</p></div>' +
    (list ? '<h2>Your companies</h2><div class="list">' + list + '</div>' : '') +
    '<div class="row" style="margin-top:14px"><button class="btn" data-a="newco">New company</button><button class="btn ghost" data-a="sample">Try the sample company</button><label class="btn ghost">Restore from a backup file<input type="file" accept=".json,application/json" data-a="restore" hidden></label></div>' +
    '<div class="note">Your books are kept on this device only, in this browser. Download a backup of each company often (Settings, Backup). Sharing books between devices online comes in the next version.</div>' +
    '<p class="foot">Mula Books ' + MB.VERSION + ' · A product of Mula Pride Technologies CC, Windhoek, Namibia</p>';
}
function companyForm(c){
  c = c || {};
  var months = MONTHS.map(function(n, i){ return [i + 1, n]; });
  return '<div class="grid">' +
    field('Company name', inp('name', c.name), true) +
    field('Registration number', inp('regNo', c.regNo)) + field('Tax number (TIN)', inp('tin', c.tin)) +
    field('VAT number (leave empty if not registered)', inp('vatNumber', c.vatNumber)) + field('VAT rate %', inp('vatRate', c.vatRate == null ? 15 : c.vatRate, 'number', ' step="0.01" min="0"')) +
    field('Financial year starts in', sel('fyStartMonth', months, c.fyStartMonth || 3)) + field('Currency', inp('currency', c.currency || 'N$')) +
    field('Address', '<textarea name="address">' + h(c.address) + '</textarea>', true) +
    field('Email', inp('email', c.email, 'email')) + field('Phone', inp('phone', c.phone, 'tel')) +
    field('Bank details for invoices', '<textarea name="bankDetails" placeholder="Bank, account name, account number, branch code">' + h(c.bankDetails) + '</textarea>', true) + '</div>';
}
function readCompanyForm(box){
  var o = {}; ['name','regNo','tin','vatNumber','currency','address','email','phone','bankDetails'].forEach(function(k){ o[k] = String(val(box, k)).trim(); });
  o.vatRate = parseFloat(val(box, 'vatRate')); if(!isFinite(o.vatRate) || o.vatRate < 0 || o.vatRate > 50) throw new Error('Enter the VAT rate as a percentage, for example 15.');
  o.fyStartMonth = +val(box, 'fyStartMonth'); if(!o.name) throw new Error('Enter the company name.');
  return o;
}
function addCompany(c){ S.cos[c.id] = c; S.order = Object.keys(S.cos).sort(function(a, b){ return S.cos[a].name.localeCompare(S.cos[b].name); }); S.cur = c.id; localStorage.setItem('mbk_cur', c.id); save(c); if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }

/* ---------------- views ---------------- */
var V = {};
V.home = function(c){
  var s = MB.summary(c), ch = checksOf(c);
  var bn = ch.errors ? '<div class="banner bad" data-a="nav" data-to="checks"><b>✕</b><div><b>' + ch.errors + ' check' + (ch.errors > 1 ? 's' : '') + ' failed.</b> The books need attention before you rely on the reports. Tap to see why.</div></div>'
    : ch.warnings ? '<div class="banner warn" data-a="nav" data-to="checks"><b>!</b><div><b>The books balance.</b> ' + ch.warnings + ' thing' + (ch.warnings > 1 ? 's' : '') + ' to look at. Tap to see.</div></div>'
    : '<div class="banner ok" data-a="nav" data-to="checks"><b>✓</b><div><b>All checks pass.</b> Every entry balances and the books agree with themselves.</div></div>';
  var todo = [];
  if(s.unmatched) todo.push(['bank', s.unmatched + ' bank statement line' + (s.unmatched > 1 ? 's' : '') + ' to process']);
  var od = c.docs.filter(function(d){ return d.type === 'invoice' && d.status === 'posted' && MB.outstanding(c, d) > 0 && d.due < MB.today(); });
  if(od.length) todo.push(['report/aged-customer', od.length + ' overdue invoice' + (od.length > 1 ? 's' : '') + ', ' + m(od.reduce(function(t, d){ return t + MB.outstanding(c, d); }, 0)) + ' in total']);
  var soon = c.docs.filter(function(d){ return d.type === 'bill' && d.status === 'posted' && MB.outstanding(c, d) > 0 && d.due <= MB.addDays(MB.today(), 7); });
  if(soon.length) todo.push(['purchases', soon.length + ' supplier bill' + (soon.length > 1 ? 's' : '') + ' due within 7 days']);
  if(s.drafts) todo.push(['sales/drafts', s.drafts + ' draft' + (s.drafts > 1 ? 's' : '') + ' not posted yet']);
  var pend = c.recurring.filter(function(r){ return r.pending && r.pending.length; });
  if(pend.length) todo.push(['settings/recurring', 'Repeating journals waiting for you: ' + pend.map(function(r){ return r.name; }).join(', ')]);
  var backupOld = c.journals.length && (!c.lastBackup || MB.daysBetween(c.lastBackup.slice(0, 10), MB.today()) > 7);
  return '<h1>' + h(c.name) + '</h1>' + bn +
    '<div class="cards">' +
      kpi('Bank and cash', s.cash) + kpi('Customers owe you', s.owedToUs) + kpi('You owe suppliers', s.weOwe) + kpi('Profit this financial year', s.profit) +
    '</div><p class="small muted">Financial year from ' + d2(s.fyStart) + '. Figures up to today.</p>' +
    '<h2>Do something</h2><div class="row">' +
      '<button class="btn" data-a="nav" data-to="edit/invoice">New invoice</button><button class="btn ghost" data-a="nav" data-to="edit/bill">New supplier bill</button>' +
      '<button class="btn ghost" data-a="pay" data-t="receipt">Receive money</button><button class="btn ghost" data-a="pay" data-t="payment">Pay a supplier</button>' +
      '<button class="btn ghost" data-a="nav" data-to="bank">Import bank statement</button><button class="btn ghost" data-a="nav" data-to="newjournal">Journal</button></div>' +
    '<h2>To do</h2>' + (todo.length ? '<div class="list">' + todo.map(function(t){ return '<div class="item" data-a="nav" data-to="' + h(t[0]) + '"><div class="m">' + h(t[1]) + '</div><div class="a">›</div></div>'; }).join('') + '</div>' : '<p class="muted">Nothing waiting. Well done.</p>') +
    (backupOld ? '<div class="note">Your last backup of this company was ' + (c.lastBackup ? 'on ' + d2(c.lastBackup.slice(0, 10)) : 'never') + '. The books live only on this device. <button class="lnk" data-a="backup">Download a backup now</button></div>' : '') +
    (c.sample ? '<div class="note">This is the sample company with made up figures. Try anything here; it does not touch your own companies.</div>' : '');
};
function kpi(t, v){ return '<div class="card kpi"><small>' + h(t) + '</small><b class="' + (v < 0 ? 'neg' : '') + '">' + m(v) + '</b></div>'; }

/* sales and purchases */
function tradeView(c, side, tab){
  var sales = side === 'sales', T = sales ? ['invoice','credit'] : ['bill','supcredit'], kind = sales ? 'customer' : 'supplier';
  tab = tab || 'docs';
  var tabs = [['docs', sales ? 'Invoices' : 'Bills'], ['credits', 'Credit notes'], ['contacts', sales ? 'Customers' : 'Suppliers'], ['money', sales ? 'Receipts' : 'Payments'], ['drafts', 'Drafts']];
  var html = '<h1>' + (sales ? 'Sales' : 'Purchases') + '</h1><div class="tabs">' + tabs.map(function(t){ return '<button class="' + (t[0] === tab ? 'on' : '') + '" data-a="nav" data-to="' + side + '/' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  var acts = '<div class="row" style="margin-bottom:10px">' + (sales ? '<button class="btn" data-a="nav" data-to="edit/invoice">New invoice</button><button class="btn ghost" data-a="nav" data-to="edit/credit">New credit note</button><button class="btn ghost" data-a="pay" data-t="receipt">Receive money</button>'
    : '<button class="btn" data-a="nav" data-to="edit/bill">New supplier bill</button><button class="btn ghost" data-a="nav" data-to="edit/supcredit">New supplier credit</button><button class="btn ghost" data-a="pay" data-t="payment">Pay a supplier</button>') +
    '<button class="btn ghost" data-a="contact" data-kind="' + kind + '">New ' + kind + '</button></div>';
  html += acts;
  if(tab === 'contacts'){
    var cs = c.contacts.filter(function(x){ return x.kind === kind; }).sort(function(a, b){ return a.name.localeCompare(b.name); });
    return html + (cs.length ? '<div class="list">' + cs.map(function(x){ var b = MB.contactBalance(c, x.id); return '<div class="item" data-a="nav" data-to="contact/' + x.id + '"><div class="m"><b>' + h(x.name) + '</b><small>' + h([x.phone, x.email].filter(Boolean).join(' · ') || 'Terms ' + x.terms + ' days') + '</small></div><div class="a">' + mc(b) + '</div></div>'; }).join('') + '</div>' : '<p class="empty">No ' + kind + 's yet.</p>');
  }
  if(tab === 'money'){
    var ps = c.payments.filter(function(p){ return p.type === (sales ? 'receipt' : 'payment'); }).slice().sort(function(a, b){ return a.date < b.date ? 1 : -1; });
    return html + (ps.length ? '<div class="list">' + ps.map(function(p){ var ct = MB.contact(c, p.contactId) || {}, used = p.allocations.reduce(function(s, a){ return s + a.amount; }, 0);
      return '<div class="item" data-a="nav" data-to="journal/' + p.journalId + '"><div class="m"><b>' + h(ct.name) + '</b><small>' + p.number + ' · ' + d2(p.date) + (p.ref ? ' · ' + h(p.ref) : '') + (used < p.amount ? ' · ' + m(p.amount - used) + ' not allocated' : '') + '</small></div><div class="a">' + mc(p.amount) + '</div></div>'; }).join('') + '</div>' : '<p class="empty">Nothing yet.</p>');
  }
  var ds = c.docs.filter(function(d){
    if(T.indexOf(d.type) < 0) return false;
    if(tab === 'drafts') return d.status === 'draft';
    if(tab === 'credits') return MB.DOC_KINDS[d.type].sign < 0 && d.status !== 'draft';
    return MB.DOC_KINDS[d.type].sign > 0 && d.status !== 'draft';
  }).slice().sort(function(a, b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.number < b.number ? 1 : -1); });
  return html + (ds.length ? '<div class="list">' + ds.slice(0, 300).map(function(d){ return docItem(c, d); }).join('') + '</div>' + (ds.length > 300 ? '<p class="muted small">Showing the newest 300. Use Reports for the full list.</p>' : '') : '<p class="empty">Nothing here yet.</p>');
}
function docItem(c, d){
  var ct = MB.contact(c, d.contactId) || {}, st = docStatus(c, d), left = d.status === 'posted' ? MB.outstanding(c, d) : 0;
  return '<div class="item" data-a="nav" data-to="doc/' + d.id + '"><div class="m"><b>' + h(ct.name) + '</b><small>' + h(d.number || MB.DOC_KINDS[d.type].label) + ' · ' + d2(d.date) + (d.ref ? ' · ' + h(d.ref) : '') + '<span class="tag ' + st[1] + '">' + st[0] + '</span></small></div><div class="a">' + mc(d.totals.gross) + (left && left !== d.totals.gross ? '<br><small class="muted">' + m(left) + ' left</small>' : '') + '</div></div>';
}
V.sales = function(c, tab){ return tradeView(c, 'sales', tab); };
V.purchases = function(c, tab){ return tradeView(c, 'purchases', tab); };

V.doc = function(c, id){
  var d = MB.doc(c, id); if(!d) return '<p class="empty">Not found.</p>';
  var k = MB.DOC_KINDS[d.type], ct = MB.contact(c, d.contactId) || {}, st = docStatus(c, d), t = d.totals, reg = MB.vatOnFor(c);
  var rows = d.lines.map(function(l, i){ var x = t.lines[i] || {}; var a = MB.acct(c, l.account) || {}; return '<tr><td>' + h(l.desc) + '<br><small class="muted">' + h(a.code + ' ' + (a.name || '')) + (reg ? ' · ' + h(MB.VAT_CODES[x.code] ? MB.VAT_CODES[x.code].name : '') : '') + '</small></td><td class="r">' + h(l.qty) + '</td><td class="r">' + m(l.price) + '</td><td class="r">' + m(x.net) + '</td></tr>'; }).join('');
  var allocs = [];
  c.payments.forEach(function(p){ (p.allocations || []).forEach(function(a){ if(a.docId === d.id) allocs.push([p, a]); }); });
  var html = '<p><button class="lnk" data-a="back">‹ Back</button></p><h1>' + h(k.label) + ' ' + h(d.number || '(draft)') + ' <span class="tag ' + st[1] + '">' + st[0] + '</span></h1>' +
    '<div class="card"><div class="grid"><div><small class="muted">' + (k.party === 'customer' ? 'Customer' : 'Supplier') + '</small><br><button class="lnk" data-a="nav" data-to="contact/' + ct.id + '">' + h(ct.name) + '</button></div>' +
    '<div><small class="muted">Date</small><br>' + d2(d.date) + (k.sign > 0 ? ' · due ' + d2(d.due) : '') + '</div>' + (d.ref ? '<div><small class="muted">Reference</small><br>' + h(d.ref) + '</div>' : '') + (d.opening ? '<div class="muted">Opening balance brought forward</div>' : '') + '</div></div>' +
    (d.lines.length ? '<div class="scroll"><table class="t"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
    '<div class="tot3"><span>Amount</span><b>' + m(t.net) + '</b>' + (reg || t.vat ? '<span>VAT</span><b>' + m(t.vat) + '</b>' : '') + '<span>Total</span><b>' + m(t.gross) + '</b>' + (d.status === 'posted' ? '<span>' + (k.sign > 0 ? 'Still to pay' : 'Still to use') + '</span><b>' + m(MB.outstanding(c, d)) + '</b>' : '') + '</div>' +
    (allocs.length ? '<h2>Paid and credited</h2><div class="list">' + allocs.map(function(x){ return '<div class="item" ' + (x[0].journalId ? 'data-a="nav" data-to="journal/' + x[0].journalId + '"' : '') + '><div class="m">' + h(x[0].type === 'apply' ? 'Credit applied: ' + x[0].ref : x[0].number + ' ' + d2(x[0].date)) + '</div><div class="a">' + m(x[1].amount) + '</div></div>'; }).join('') + '</div>' : '') +
    (d.notes ? '<p class="muted">' + h(d.notes) + '</p>' : '') + '<div class="row" style="margin-top:14px">';
  if(d.status === 'draft') html += '<button class="btn ok" data-a="postdoc" data-id="' + d.id + '">Post it</button><button class="btn ghost" data-a="nav" data-to="edit/' + d.type + '/' + d.id + '">Edit</button><button class="btn danger" data-a="deldraft" data-id="' + d.id + '">Delete draft</button>';
  if(d.status === 'posted'){
    if(k.sign > 0 && MB.outstanding(c, d) > 0) html += '<button class="btn" data-a="pay" data-t="' + (k.party === 'customer' ? 'receipt' : 'payment') + '" data-contact="' + ct.id + '" data-doc="' + d.id + '">' + (k.party === 'customer' ? 'Receive payment' : 'Pay it') + '</button>';
    if(k.sign < 0 && MB.outstanding(c, d) > 0) html += '<button class="btn" data-a="applycredit" data-id="' + d.id + '">Apply to ' + (k.party === 'customer' ? 'an invoice' : 'a bill') + '</button>';
    if(isSales(d.type) && !d.opening) html += '<button class="btn ghost" data-a="docpdf" data-id="' + d.id + '">Download PDF</button>';
    if(!d.opening) html += '<button class="btn ghost" data-a="repeat" data-kind="' + (isSales(d.type) ? 'invoice' : 'bill') + '" data-id="' + d.id + '"' + (k.sign < 0 ? ' hidden' : '') + '>Repeat monthly</button><button class="btn ghost" data-a="nav" data-to="journal/' + d.journalId + '">See the journal</button>';
    if(!d.opening) html += '<button class="btn danger" data-a="voiddoc" data-id="' + d.id + '">Void</button>';
  }
  return html + '</div>';
};

/* document editor */
V.edit = function(c, type, id){
  var k = MB.DOC_KINDS[type]; if(!k) return '<p class="empty">Unknown document.</p>';
  var d = id ? MB.doc(c, id) : null, sales = isSales(type), reg = MB.vatOnFor(c);
  if(d && d.status !== 'draft') return '<p class="err">This ' + k.label.toLowerCase() + ' is posted, so it cannot be edited. Void it or use a credit note.</p>';
  var kind = k.party, cs = contactOpts(c, kind, 'Choose a ' + kind);
  var lines = d ? d.lines : [{ desc:'', qty:1, price:'', account: sales ? '4000' : '', vat:'S' }];
  return '<p><button class="lnk" data-a="back">‹ Back</button></p><h1>' + (d ? 'Edit ' : 'New ') + h(k.label.toLowerCase()) + '</h1>' +
    '<form id="docForm" onsubmit="return false"><div class="grid">' +
    field(kind === 'customer' ? 'Customer' : 'Supplier', '<div class="row">' + sel('contactId', cs, d ? d.contactId : '', ' style="flex:1"') + '<button type="button" class="btn ghost sm" data-a="contact" data-kind="' + kind + '" data-pick="1">New</button></div>', true) +
    field('Date', inp('date', d ? d.date : MB.today(), 'date')) + field(k.sign > 0 ? 'Due date (empty: from the payment terms)' : 'Reference date', inp('due', d ? d.due : '', 'date')) +
    field(sales ? 'Your reference or order number' : 'Supplier\'s invoice number', inp('ref', d ? d.ref : ''), true) +
    (reg ? '<label class="chk wide"><input type="checkbox" name="inclusive"' + (d && d.inclusive ? ' checked' : (!sales && !d ? ' checked' : '')) + '> Prices include VAT</label>' : '') +
    '</div><h2>Lines</h2><table class="lines"><thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Account</th>' + (reg ? '<th>VAT</th>' : '') + '<th></th></tr></thead><tbody id="lnBody">' +
    lines.map(function(l){ return lineRow(c, sales, reg, l); }).join('') + '</tbody></table>' +
    '<p><button type="button" class="btn ghost sm" data-a="addline">Add a line</button></p><div class="tot3" id="docTot"></div>' +
    field('Notes on the document', '<textarea name="notes">' + h(d ? d.notes : '') + '</textarea>', true) +
    '<div class="row end" style="margin-top:12px"><button type="button" class="btn ghost" data-a="savedoc" data-type="' + type + '" data-id="' + (d ? d.id : '') + '">Save draft</button><button type="button" class="btn ok" data-a="savedoc" data-post="1" data-type="' + type + '" data-id="' + (d ? d.id : '') + '">Save and post</button></div></form>' +
    (c.contacts.filter(function(x){ return x.kind === kind; }).length ? '' : '<div class="note">Add the ' + kind + ' first with New.</div>');
};
function lineRow(c, sales, reg, l){
  var f = sales ? function(a){ return a.type === 'income' || (a.type === 'liability' && !a.control) || (a.type === 'asset' && !a.bank && !a.control); } : function(a){ return (a.type === 'expense' || a.type === 'cos' || a.type === 'asset') && !a.bank && !a.control; };
  return '<tr><td class="d"><input data-k="desc" placeholder="Description" value="' + h(l.desc) + '"></td><td><input data-k="qty" inputmode="decimal" value="' + h(l.qty == null ? 1 : l.qty) + '"></td><td><input data-k="price" inputmode="decimal" placeholder="0.00" value="' + h(typeof l.price === 'number' ? MB.cents2num(l.price) : (l.price || '')) + '"></td>' +
    '<td class="ac"><select data-k="account">' + acctOpts(c, f, 'Account').map(function(o){ return '<option value="' + h(o[0]) + '"' + (o[0] === l.account ? ' selected' : '') + '>' + h(o[1]) + '</option>'; }).join('') + '</select></td>' +
    (reg ? '<td><select data-k="vat">' + vatOpts().map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === (l.vat || 'S') ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></td>' : '') +
    '<td><button type="button" class="x" data-a="delline" aria-label="Remove line">✕</button></td></tr>';
}
function readDocForm(c, type, id){
  var f = $('#docForm');
  return { id:id || undefined, type:type, contactId:val(f, 'contactId'), date:val(f, 'date'), due:val(f, 'due'), ref:val(f, 'ref'), notes:val(f, 'notes'), inclusive:!!val(f, 'inclusive'),
    lines: $$('#lnBody tr').map(function(tr){ var o = {}; $$('[data-k]', tr).forEach(function(el){ o[el.getAttribute('data-k')] = el.value; }); return o; }) };
}
function docTotalsLive(c, type){
  var box = $('#docTot'); if(!box) return;
  try {
    var o = readDocForm(c, type); var t = MB.docTotals(c, { lines:o.lines.filter(function(l){ return l.desc || l.price; }).map(function(l){ return { qty:l.qty === '' ? 1 : l.qty, price:l.price === '' ? 0 : l.price, vat:l.vat }; }), inclusive:o.inclusive });
    box.innerHTML = '<span>Amount</span><b>' + m(t.net) + '</b>' + (MB.vatOnFor(c) ? '<span>VAT ' + c.vatRate + '%</span><b>' + m(t.vat) + '</b>' : '') + '<span>Total</span><b>' + m(t.gross) + '</b>';
  } catch(e){ box.innerHTML = '<span class="neg">' + h(e.message) + '</span>'; }
}
V.editAfter = function(c, type){ var f = $('#docForm'); if(f){ f.addEventListener('input', function(){ docTotalsLive(c, type); }); f.addEventListener('change', function(){ docTotalsLive(c, type); }); docTotalsLive(c, type); } };

/* contact */
V.contact = function(c, id){
  var x = MB.contact(c, id); if(!x) return '<p class="empty">Not found.</p>';
  var st = MB.statementOf(c, id, MB.addMonths(MB.today(), -12, 1), MB.today());
  var open = MB.openDocs(c, id);
  var sales = x.kind === 'customer';
  return '<p><button class="lnk" data-a="back">‹ Back</button></p><h1>' + h(x.name) + '</h1>' +
    '<div class="cards">' + kpi(sales ? 'Owes you' : 'You owe', MB.contactBalance(c, id)) + '</div>' +
    '<div class="card small">' + h([x.phone, x.email, x.vatNumber ? 'VAT ' + x.vatNumber : '', 'Terms ' + x.terms + ' days'].filter(Boolean).join(' · ')) + (x.address ? '<br>' + h(x.address) : '') + '</div>' +
    '<div class="row"><button class="btn" data-a="nav" data-to="edit/' + (sales ? 'invoice' : 'bill') + '" data-contact="' + id + '">' + (sales ? 'New invoice' : 'New bill') + '</button><button class="btn ghost" data-a="pay" data-t="' + (sales ? 'receipt' : 'payment') + '" data-contact="' + id + '">' + (sales ? 'Receive money' : 'Pay') + '</button><button class="btn ghost" data-a="contact" data-kind="' + x.kind + '" data-id="' + id + '">Edit details</button>' + (sales ? '<button class="btn ghost" data-a="stmtpdf" data-id="' + id + '">Statement PDF</button>' : '') + '</div>' +
    '<h2>Open documents</h2>' + (open.length ? '<div class="list">' + open.map(function(d){ return docItem(c, d); }).join('') + '</div>' : '<p class="muted">Nothing open.</p>') +
    '<h2>Account for the last 12 months</h2><div class="scroll"><table class="t"><thead><tr><th>Date</th><th>Reference</th><th class="r">Amount</th><th class="r">Balance</th></tr></thead><tbody><tr><td></td><td class="muted">Brought forward</td><td></td><td class="r">' + m(st.open) + '</td></tr>' +
    st.rows.map(function(r){ return '<tr><td class="nw">' + d2(r.date) + '</td><td>' + h(r.ref) + '</td><td class="r">' + mc(r.amount) + '</td><td class="r">' + m(r.balance) + '</td></tr>'; }).join('') + '</tbody></table></div>';
};

/* bank */
V.bank = function(c, code){
  var banks = c.accounts.filter(function(a){ return a.bank && a.active; });
  if(!code){
    return '<h1>Bank and cash</h1><div class="row" style="margin-bottom:10px"><button class="btn ghost" data-a="bankentry" data-dir="out">Spend money</button><button class="btn ghost" data-a="bankentry" data-dir="in">Receive other money</button><button class="btn ghost" data-a="transfer">Transfer</button>' + (MB.vatOnFor(c) ? '<button class="btn ghost" data-a="vatpay">Pay VAT to NamRA</button>' : '') + '</div>' +
      '<div class="list">' + banks.map(function(a){
        var n = c.bankLines.filter(function(l){ return l.account === a.code && l.status !== 'matched'; }).length, st = c.statements.filter(function(s){ return s.account === a.code && s.closing != null; }).sort(function(x, y){ return x.closingDate < y.closingDate ? -1 : 1; }).pop();
        return '<div class="item" data-a="nav" data-to="bank/' + a.code + '"><div class="m"><b>' + h(a.name) + '</b><small>' + (st ? 'Statement ' + m(st.closing) + ' on ' + d2(st.closingDate) : 'No statement imported yet') + (n ? ' · <span class="neg">' + n + ' to process</span>' : '') + '</small></div><div class="a">' + mc(MB.balance(c, a.code)) + '<br><small class="muted">in the books</small></div></div>';
      }).join('') + '</div><p class="small muted">To add another bank account, go to More, Chart of accounts, and add an asset account marked as a bank account.</p>';
  }
  var a = MB.acct(c, code); if(!a) return '<p class="empty">Not found.</p>';
  var lines = c.bankLines.filter(function(l){ return l.account === code; });
  var todo = lines.filter(function(l){ return l.status !== 'matched'; }).sort(function(x, y){ return x.date < y.date ? -1 : 1; });
  var done = lines.filter(function(l){ return l.status === 'matched'; }).sort(function(x, y){ return x.date < y.date ? 1 : -1; }).slice(0, 25);
  var rec = MB.reconcile(c, code);
  var recHtml = rec.statement == null ? '<div class="note">Import a statement to reconcile this account.</div>' :
    '<div class="card"><h3 style="margin-top:0">Reconciliation on ' + d2(rec.asOf) + '</h3><table class="t"><tbody>' +
    '<tr><td>Balance in the books</td><td class="r">' + m(rec.book) + '</td></tr>' +
    '<tr><td>Less: in the books, not on the statement yet (' + rec.notOnStatement.length + ')</td><td class="r">' + m(-rec.notOnStatement.reduce(function(s, u){ return s + u.amount; }, 0)) + '</td></tr>' +
    '<tr><td>Add: on the statement, not in the books yet (' + rec.notInBooks.length + ')</td><td class="r">' + m(rec.notInBooks.reduce(function(s, l){ return s + l.amount; }, 0)) + '</td></tr>' +
    '<tr class="sub"><td>Should be on the statement</td><td class="r">' + m(rec.expected) + '</td></tr><tr><td>Statement balance</td><td class="r">' + m(rec.statement) + '</td></tr>' +
    '<tr class="tot"><td>' + (rec.difference === 0 ? '✓ Reconciled' : 'Unexplained difference') + '</td><td class="r ' + (rec.difference === 0 ? 'pos' : 'neg') + '">' + m(rec.difference) + '</td></tr></tbody></table>' +
    (rec.notOnStatement.length ? '<details><summary class="small muted">In the books, not on the statement</summary>' + rec.notOnStatement.map(function(u){ return '<div class="small">' + d2(u.journal.date) + ' ' + h(u.journal.no) + ' ' + h(u.journal.memo) + ' <b>' + m(u.amount) + '</b></div>'; }).join('') + '</details>' : '') + '</div>';
  return '<p><button class="lnk" data-a="nav" data-to="bank">‹ All accounts</button></p><h1>' + h(a.name) + '</h1>' +
    '<div class="card"><div class="row"><label class="btn">Import statement (CSV)<input type="file" accept=".csv,text/csv,.txt" data-a="import" data-code="' + code + '" hidden></label>' +
    (todo.length ? '<button class="btn ghost" data-a="automatch" data-code="' + code + '">Match automatically</button><button class="btn ghost" data-a="acceptall" data-code="' + code + '">Accept all suggestions</button>' : '') + '</div>' +
    '<p class="small muted">Download the statement from internet banking as CSV. Lines already imported are skipped, so importing a file twice is safe. Sure matches are made by themselves; the rest wait for you below.</p></div>' + recHtml +
    '<h2>To process (' + todo.length + ')</h2>' + (todo.length ? '<div class="list">' + todo.map(function(l){
      var s = MB.suggest(c, l.id)[0];
      return '<div class="item"><div class="m"><b>' + h(l.desc || '(no description)') + '</b><small>' + d2(l.date) + '</small>' + (s ? '<div class="sug">Suggestion: <b>' + h(s.text) + '</b></div>' : '<div class="sug muted">No suggestion yet</div>') + '</div><div class="a">' + mc(l.amount) + '<div class="row end" style="margin-top:6px">' +
        (s ? '<button class="btn ok sm" data-a="accept" data-id="' + l.id + '">Accept</button>' : '') + '<button class="btn ghost sm" data-a="choose" data-id="' + l.id + '">Choose</button></div></div></div>';
    }).join('') + '</div>' : '<p class="muted">Nothing to process.</p>') +
    '<h2>Rules</h2><p class="small muted">A rule sends every line whose description contains the words to one account, without asking.</p>' +
    (c.rules.length ? '<div class="list">' + c.rules.map(function(r){ var ac = MB.acct(c, r.account) || {}; return '<div class="item"><div class="m"><b>"' + h(r.contains) + '"</b><small>' + h(ac.code + ' ' + ac.name) + ' · ' + (r.direction === 'in' ? 'money in' : r.direction === 'out' ? 'money out' : 'in or out') + (MB.vatOnFor(c) ? ' · ' + MB.VAT_CODES[r.vat].name : '') + '</small></div><div class="a"><button class="btn ghost sm" data-a="delrule" data-id="' + r.id + '">Remove</button></div></div>'; }).join('') + '</div>' : '') +
    '<p><button class="btn ghost sm" data-a="addrule">Add a rule</button></p>' +
    (done.length ? '<h2>Recently matched</h2><div class="list">' + done.map(function(l){ var j = MB.journal(c, l.match.journalId) || {}; return '<div class="item"><div class="m"><b>' + h(l.desc) + '</b><small>' + d2(l.date) + ' · ' + h(j.no + ' ' + (j.memo || '')) + '</small></div><div class="a">' + mc(l.amount) + '<br><button class="lnk small" data-a="unmatch" data-id="' + l.id + '">Untick</button></div></div>'; }).join('') + '</div>' : '');
};

/* journals */
V.journals = function(c, q){
  var js = c.journals.slice().sort(function(a, b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.no < b.no ? 1 : -1); });
  return '<h1>Journals</h1><div class="row" style="margin-bottom:10px"><button class="btn" data-a="nav" data-to="newjournal">New journal</button><button class="btn ghost" data-a="nav" data-to="opening">Opening balances</button></div>' +
    '<input class="in" id="jq" placeholder="Search by number, date, description or amount" value="' + h(q || '') + '">' +
    '<div class="list" id="jlist" style="margin-top:10px">' + js.slice(0, 400).map(function(j){ var t = j.lines.reduce(function(s, l){ return s + l.dr; }, 0); return '<div class="item" data-a="nav" data-to="journal/' + j.id + '" data-s="' + h((j.no + ' ' + j.date + ' ' + d2(j.date) + ' ' + j.memo + ' ' + j.ref + ' ' + MB.cents2num(t)).toLowerCase()) + '"><div class="m"><b>' + h(j.memo || j.ref) + '</b><small>' + h(j.no) + ' · ' + d2(j.date) + (j.reversedBy ? '<span class="tag void">Reversed</span>' : '') + (j.reversalOf ? '<span class="tag">Reversal</span>' : '') + '</small></div><div class="a">' + m(t) + '</div></div>'; }).join('') + '</div>';
};
V.journalsAfter = function(){ var q = $('#jq'); if(q) q.addEventListener('input', function(){ var v = q.value.toLowerCase().trim(); $$('#jlist .item').forEach(function(it){ it.hidden = v && it.getAttribute('data-s').indexOf(v) < 0; }); }); };
V.journal = function(c, id){
  var j = MB.journal(c, id); if(!j) return '<p class="empty">Not found.</p>';
  var rows = j.lines.map(function(l){ var a = MB.acct(c, l.account) || {}; var ct = l.contactId ? MB.contact(c, l.contactId) : null; return '<tr><td>' + h(a.code + ' ' + (a.name || 'Unknown')) + (ct ? '<br><small class="muted">' + h(ct.name) + '</small>' : '') + (l.memo ? '<br><small class="muted">' + h(l.memo) + '</small>' : '') + '</td><td class="r">' + (l.dr ? m(l.dr) : '') + '</td><td class="r">' + (l.cr ? m(l.cr) : '') + '</td></tr>'; }).join('');
  var dr = j.lines.reduce(function(s, l){ return s + l.dr; }, 0), cr = j.lines.reduce(function(s, l){ return s + l.cr; }, 0);
  var src = j.source && j.source.type === 'doc' ? MB.doc(c, j.source.id) : null;
  return '<p><button class="lnk" data-a="back">‹ Back</button></p><h1>' + h(j.no) + '</h1><p class="muted">' + d2(j.date) + ' · ' + h(j.memo) + (j.ref ? ' · ' + h(j.ref) : '') + '</p>' +
    '<div class="scroll"><table class="t"><thead><tr><th>Account</th><th class="r">Debit</th><th class="r">Credit</th></tr></thead><tbody>' + rows + '<tr class="tot"><td>Total</td><td class="r">' + m(dr) + '</td><td class="r">' + m(cr) + '</td></tr></tbody></table></div>' +
    (j.reversedBy ? '<div class="note">Reversed by <button class="lnk" data-a="nav" data-to="journal/' + j.reversedBy + '">' + h((MB.journal(c, j.reversedBy) || {}).no) + '</button>.</div>' : '') +
    (j.reversalOf ? '<div class="note">This reverses <button class="lnk" data-a="nav" data-to="journal/' + j.reversalOf + '">' + h((MB.journal(c, j.reversalOf) || {}).no) + '</button>.</div>' : '') +
    '<p class="small muted">Posted ' + h(new Date(j.created).toLocaleString()) + '. Posted entries are never changed; to undo one, reverse it.</p><div class="row">' +
    (src ? '<button class="btn ghost" data-a="nav" data-to="doc/' + src.id + '">Open ' + h(src.number || 'document') + '</button>' : '') +
    (j.source && j.source.type === 'manual' && !j.reversedBy ? '<button class="btn ghost" data-a="repeat" data-kind="journal" data-id="' + j.id + '">Repeat monthly</button>' : '') +
    (!j.reversedBy && !j.reversalOf && !(j.source && (j.source.type === 'doc' || j.source.type === 'payment')) ? '<button class="btn danger" data-a="reverse" data-id="' + j.id + '">Reverse</button>' : '') +
    (j.source && j.source.type === 'payment' && !j.reversedBy ? '<button class="btn danger" data-a="voidpay" data-id="' + j.source.id + '">Cancel this ' + (j.kind === 'RCT' ? 'receipt' : 'payment') + '</button>' : '') + '</div>';
};
V.newjournal = function(c){
  var opts = acctOpts(c, null, 'Account');
  function row(){ return '<tr><td class="ac"><select data-k="account">' + opts.map(function(o){ return '<option value="' + h(o[0]) + '">' + h(o[1]) + '</option>'; }).join('') + '</select></td><td><input data-k="dr" inputmode="decimal" placeholder="Debit"></td><td><input data-k="cr" inputmode="decimal" placeholder="Credit"></td><td class="d"><select data-k="contactId"><option value="">No customer or supplier</option>' + c.contacts.map(function(x){ return '<option value="' + x.id + '">' + h(x.name) + (x.kind === 'supplier' ? ' (supplier)' : '') + '</option>'; }).join('') + '</select></td><td><button type="button" class="x" data-a="delline" aria-label="Remove line">✕</button></td></tr>'; }
  V._jrow = row;
  return '<p><button class="lnk" data-a="back">‹ Back</button></p><h1>New journal</h1><form id="jForm" onsubmit="return false"><div class="grid">' + field('Date', inp('date', MB.today(), 'date')) + field('Reference', inp('ref', '')) + field('Description', inp('memo', ''), true) + '</div>' +
    '<h2>Lines</h2><table class="lines"><thead><tr><th>Account</th><th>Debit</th><th>Credit</th><th>Customer or supplier</th><th></th></tr></thead><tbody id="lnBody">' + row() + row() + '</tbody></table>' +
    '<p><button type="button" class="btn ghost sm" data-a="addjline">Add a line</button></p><div class="tot3" id="jTot"></div>' +
    '<div class="row end"><button type="button" class="btn ok" id="jPost" data-a="postjournal">Post journal</button></div></form>';
};
function jRead(){ return $$('#lnBody tr').map(function(tr){ var o = {}; $$('[data-k]', tr).forEach(function(el){ o[el.getAttribute('data-k')] = el.value; }); return o; }); }
function jTotals(){
  var dr = 0, cr = 0, bad = false; jRead().forEach(function(l){ var a = l.dr ? MB.toCents(l.dr) : 0, b = l.cr ? MB.toCents(l.cr) : 0; if(isNaN(a) || isNaN(b)) bad = true; else { dr += a; cr += b; } });
  var box = $('#jTot'); if(!box) return; var diff = dr - cr;
  box.innerHTML = '<span>Debits</span><b>' + m(dr) + '</b><span>Credits</span><b>' + m(cr) + '</b><span>' + (bad ? 'An amount is not a number' : diff ? 'Out by' : 'Balanced') + '</span><b class="' + (diff || bad ? 'neg' : 'pos') + '">' + (diff ? m(Math.abs(diff)) : bad ? '' : '✓') + '</b>';
  $('#jPost').disabled = bad || diff !== 0 || dr === 0;
}
V.newjournalAfter = function(){ var f = $('#jForm'); f.addEventListener('input', jTotals); f.addEventListener('change', jTotals); jTotals(); };
V.opening = function(c){
  var ex = c.journals.filter(function(j){ return j.kind === 'OPEN' && !j.reversedBy; });
  var accs = c.accounts.filter(function(a){ return a.active && a.role !== 'ar' && a.role !== 'ap' && a.role !== 'opening' && TYPESbs(a.type); });
  return '<p><button class="lnk" data-a="back">‹ Back</button></p><h1>Opening balances</h1>' +
    (ex.length ? '<div class="note">Opening balances were already entered on ' + ex.map(function(j){ return d2(j.date) + ' (' + h(j.no) + ')'; }).join(', ') + '. Entering more adds to them. To start again, reverse that journal first.</div>' : '') +
    '<p class="muted">Enter each balance on the day the books start in Mula Books, the usual way round: assets as positive, and liabilities and equity as positive too. Customers and suppliers are entered one by one, so you can match their payments later. Anything that does not balance stays in Opening balance clearing, and the checks will show it.</p>' +
    '<form id="obForm" onsubmit="return false">' + field('Books start on', inp('date', c.booksStart || MB.fyStart(c, MB.today()), 'date')) +
    '<h2>Accounts</h2><table class="t"><tbody>' + accs.map(function(a){ return '<tr><td>' + h(a.code + ' ' + a.name) + '<br><small class="muted">' + MB.TYPES[a.type].name + '</small></td><td style="width:40%"><input class="in" data-ob="' + a.code + '" inputmode="decimal" placeholder="0.00"></td></tr>'; }).join('') + '</tbody></table>' +
    ['customer','supplier'].map(function(k){ var cs = c.contacts.filter(function(x){ return x.kind === k; }); return '<h2>' + (k === 'customer' ? 'What customers owe you' : 'What you owe suppliers') + '</h2>' + (cs.length ? '<table class="t"><tbody>' + cs.map(function(x){ return '<tr><td>' + h(x.name) + '</td><td style="width:40%"><input class="in" data-obc="' + x.id + '" inputmode="decimal" placeholder="0.00"></td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted small">Add ' + k + 's first under ' + (k === 'customer' ? 'Sales' : 'Purchases') + '.</p>'); }).join('') +
    '<div class="tot3" id="obTot"></div><div class="row end"><button class="btn ok" data-a="postopening">Post opening balances</button></div></form>';
};
function TYPESbs(t){ return MB.TYPES[t].bs; }
V.openingAfter = function(c){
  var f = $('#obForm'); function tot(){ var dr = 0, cr = 0; $$('[data-ob]', f).forEach(function(el){ var v = el.value ? MB.toCents(el.value) : 0; if(isNaN(v) || !v) return; var a = MB.acct(c, el.getAttribute('data-ob')); var drSide = MB.TYPES[a.type].side === 'dr'; if((v > 0) === drSide) dr += Math.abs(v); else cr += Math.abs(v); });
    $$('[data-obc]', f).forEach(function(el){ var v = el.value ? MB.toCents(el.value) : 0; if(isNaN(v) || !v) return; var x = MB.contact(c, el.getAttribute('data-obc')); if((v > 0) === (x.kind === 'customer')) dr += Math.abs(v); else cr += Math.abs(v); });
    $('#obTot').innerHTML = '<span>Debits</span><b>' + m(dr) + '</b><span>Credits</span><b>' + m(cr) + '</b><span>' + (dr === cr ? 'Balanced' : 'Goes to Opening balance clearing') + '</span><b class="' + (dr === cr ? 'pos' : 'neg') + '">' + (dr === cr ? '✓' : m(Math.abs(dr - cr))) + '</b>'; }
  f.addEventListener('input', tot); tot();
};

/* reports */
var REPORTS = [['tb','Trial balance'],['is','Income statement'],['bs','Balance sheet'],['gl','General ledger'],['aged-customer','Customers owe you (age)'],['aged-supplier','You owe suppliers (age)'],['vat','VAT working figures'],['journal','Journal listing']];
V.reports = function(c){ return '<h1>Reports</h1><div class="list">' + REPORTS.map(function(r){ return '<div class="item" data-a="nav" data-to="report/' + r[0] + '"><div class="m"><b>' + r[1] + '</b></div><div class="a">›</div></div>'; }).join('') + '</div>'; };
function rptDates(c, kind){
  var t = MB.today(), q = S.rq || {};
  var to = q.to || t, from = q.from || MB.fyStart(c, to);
  if(kind === 'vat' && !q.from){ var mo = +to.slice(5, 7); var startM = mo % 2 === 0 ? mo - 1 : mo; from = to.slice(0, 5) + String(startM).padStart(2, '0') + '-01'; }
  return { from:from, to:to };
}
function buildReport(c, kind){
  var d = rptDates(c, kind), cols, rows = [], title = (REPORTS.filter(function(r){ return r[0] === kind; })[0] || [0, ''])[1], sub, period = true;
  function grp(g, label){ rows.push({ sub:true, cells:[label, ''] }); g.rows.forEach(function(r){ rows.push({ cells:[(r.code ? r.code + ' ' : '') + r.name, r.amount], acct:r.code }); }); rows.push({ tot:true, cells:['Total ' + label.toLowerCase(), g.total] }); }
  if(kind === 'tb'){ period = false; var tb = MB.trialBalance(c, d.to); cols = ['Account', 'Debit', 'Credit']; tb.rows.forEach(function(r){ rows.push({ cells:[r.code + ' ' + r.name, r.dr || '', r.cr || ''], acct:r.code }); }); rows.push({ tot:true, cells:['Total', tb.dr, tb.cr] }); sub = 'As at ' + d2(d.to) + (tb.ok ? '. Balances.' : '. DOES NOT BALANCE.'); }
  else if(kind === 'is'){ var is = MB.incomeStatement(c, d.from, d.to); cols = ['', 'Amount']; grp(is.income, 'Income'); if(is.cos.rows.length){ grp(is.cos, 'Cost of sales'); rows.push({ tot:true, cells:['Gross profit', is.gross] }); } grp(is.expenses, 'Expenses'); rows.push({ tot:true, cells:[is.net >= 0 ? 'Net profit' : 'Net loss', is.net] }); sub = d2(d.from) + ' to ' + d2(d.to); }
  else if(kind === 'bs'){ period = false; var bs = MB.balanceSheet(c, d.to); cols = ['', 'Amount']; grp(bs.assets, 'Assets'); grp(bs.liabilities, 'Liabilities'); grp(bs.equity, 'Equity'); rows.push({ tot:true, cells:['Liabilities and equity', bs.liabilities.total + bs.equity.total] }); sub = 'As at ' + d2(d.to) + (bs.ok ? '' : '. OUT BY ' + m(bs.check)); }
  else if(kind === 'gl'){ var code = S.rq && S.rq.acct || '1000', gl = MB.generalLedger(c, code, d.from, d.to), a = MB.acct(c, code) || {}; cols = ['Date', 'Entry', 'Description', 'Debit', 'Credit', 'Balance']; rows.push({ cells:[d2(d.from), '', 'Opening balance', '', '', gl.open] }); gl.rows.forEach(function(r){ rows.push({ cells:[d2(r.date), r.no, (r.contact ? r.contact + ': ' : '') + (r.memo || r.ref), r.dr || '', r.cr || '', r.balance], jid:r.jid }); }); rows.push({ tot:true, cells:['', '', 'Closing balance', '', '', gl.close] }); title = 'General ledger: ' + a.code + ' ' + a.name; sub = d2(d.from) + ' to ' + d2(d.to); }
  else if(kind === 'aged-customer' || kind === 'aged-supplier'){ period = false; var ag = MB.aged(c, kind === 'aged-customer' ? 'customer' : 'supplier', d.to); cols = ['Name', 'Current', '1 to 30 days', '31 to 60', 'Over 60', 'Not allocated', 'Total']; ag.rows.forEach(function(r){ rows.push({ cells:[r.name, r.current, r.d30, r.d60, r.d90, r.unallocated, r.total], cid:r.contactId }); }); rows.push({ tot:true, cells:['Total', ag.total.current, ag.total.d30, ag.total.d60, ag.total.d90, ag.total.unallocated, ag.total.total] }); sub = 'As at ' + d2(d.to) + '. Days past the due date.'; }
  else if(kind === 'vat'){ var v = MB.vatReport(c, d.from, d.to); cols = ['', 'Amount']; rows = [{ sub:true, cells:['Sales (output)', ''] }, { cells:['Standard rated sales, before VAT', v.salesS] }, { cells:['Zero rated sales', v.salesZ] }, { cells:['Exempt sales', v.salesE] }, { tot:true, cells:['Output VAT', v.outVat] },
      { sub:true, cells:['Purchases (input)', ''] }, { cells:['Standard rated purchases, before VAT', v.buyS] }, { cells:['Zero rated purchases', v.buyZ] }, { cells:['Exempt purchases', v.buyE] }, { tot:true, cells:['Input VAT', v.inVat] },
      { tot:true, cells:[v.payable >= 0 ? 'VAT payable for the period' : 'VAT refundable for the period', Math.abs(v.payable)] }, { cells:['VAT paid to or refunded by NamRA in the period', v.paid] }];
    sub = d2(d.from) + ' to ' + d2(d.to) + '. Working figures to help with the VAT return. To be confirmed with NamRA before filing.' + (MB.vatOnFor(c) ? '' : ' This company has no VAT number saved.'); }
  else if(kind === 'journal'){ cols = ['Date', 'Entry', 'Account', 'Debit', 'Credit']; c.journals.filter(function(j){ return j.date >= d.from && j.date <= d.to; }).sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.no < b.no ? -1 : 1); }).forEach(function(j){ rows.push({ sub:true, cells:[d2(j.date), j.no, j.memo, '', ''], jid:j.id }); j.lines.forEach(function(l){ var a = MB.acct(c, l.account) || {}; rows.push({ cells:['', '', a.code + ' ' + a.name, l.dr || '', l.cr || ''] }); }); }); sub = d2(d.from) + ' to ' + d2(d.to); }
  return { title:title, sub:sub, cols:cols, rows:rows, period:period, d:d };
}
V.report = function(c, kind){
  var R = buildReport(c, kind);
  var body = R.rows.map(function(r){
    var link = r.acct ? ' class="click' + (r.tot ? ' tot' : r.sub ? ' sub' : '') + '" data-a="glink" data-code="' + r.acct + '"' : r.jid ? ' class="click' + (r.sub ? ' sub' : '') + '" data-a="nav" data-to="journal/' + r.jid + '"' : r.cid ? ' class="click" data-a="nav" data-to="contact/' + r.cid + '"' : (r.tot ? ' class="tot"' : r.sub ? ' class="sub"' : '');
    return '<tr' + link + '>' + r.cells.map(function(v, i){ return typeof v === 'number' ? '<td class="r">' + mc(v) + '</td>' : '<td' + (i ? '' : '') + '>' + h(v) + '</td>'; }).join('') + '</tr>';
  }).join('');
  var glSel = kind === 'gl' ? field('Account', sel('acct', acctOpts(c), (S.rq && S.rq.acct) || '1000', ' id="rAcct"')) : '';
  return '<p><button class="lnk" data-a="nav" data-to="reports">‹ Reports</button></p><h1>' + h(R.title) + '</h1>' +
    '<div class="card"><div class="grid">' + (R.period ? field('From', '<input type="date" id="rFrom" value="' + R.d.from + '">') : '') + field(R.period ? 'To' : 'As at', '<input type="date" id="rTo" value="' + R.d.to + '">') + glSel + '</div>' +
    '<div class="row" style="margin-top:10px"><button class="btn ghost sm" data-a="rrun">Show</button><button class="btn ghost sm" data-a="rpdf" data-k="' + kind + '">Download PDF</button><button class="btn ghost sm" data-a="rcsv" data-k="' + kind + '">Download for Excel (CSV)</button></div></div>' +
    '<p class="muted small">' + h(R.sub) + '</p><div class="scroll"><table class="t"><thead><tr>' + R.cols.map(function(x, i){ return '<th' + (i && x !== 'Entry' && x !== 'Description' && x !== 'Account' ? ' class="r"' : '') + '>' + h(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
};

/* checks */
V.checks = function(c){
  S.checks[c.id] = null; var ch = checksOf(c);
  var icon = function(x){ return x.ok ? '<span class="pos">✓</span>' : x.level === 'error' ? '<span class="neg">✕</span>' : x.level === 'warn' ? '<span style="color:var(--warn)">!</span>' : '<span class="muted">i</span>'; };
  var order = { error:0, warn:1, info:2 };
  var list = ch.checks.slice().sort(function(a, b){ return (a.ok - b.ok) || (order[a.level] - order[b.level]); });
  return '<h1>Checks</h1>' + (ch.errors ? '<div class="banner bad"><b>✕</b><div>' + ch.errors + ' check' + (ch.errors > 1 ? 's' : '') + ' failed. These mean a figure in the books is wrong or was changed.</div></div>' : '<div class="banner ok"><b>✓</b><div>The books balance and agree with themselves' + (ch.warnings ? '. ' + ch.warnings + ' thing' + (ch.warnings > 1 ? 's' : '') + ' to look at below.' : '.') + '</div></div>') +
    '<p class="small muted">The checks run again after every change. No system can promise there are no mistakes, so these look for the mistakes that happen most: entries that do not balance, records changed after posting, payments that do not fit, bank balances that do not agree, and amounts that look wrong.</p>' +
    '<div class="card" style="padding:0">' + list.map(function(x){ return '<div class="chk-i"><div class="ic">' + icon(x) + '</div><div class="sp"><b>' + h(x.title) + '</b>' + (x.detail ? '<div class="small muted">' + h(x.detail) + '</div>' : '') + (x.items && x.items.length ? '<details><summary>Show ' + x.items.length + '</summary><div class="small">' + x.items.slice(0, 100).map(h).join('<br>') + '</div></details>' : '') + '</div></div>'; }).join('') + '</div>';
};

/* more and settings */
V.more = function(c){
  var items = [['journals','Journals'],['checks','Checks'],['opening','Opening balances'],['settings','Company details and VAT'],['settings/accounts','Chart of accounts'],['settings/recurring','Repeating entries'],['settings/lock','Lock months'],['settings/backup','Backup and restore'],['audit','Audit trail'],['companies','All companies']];
  return '<h1>More</h1><div class="list">' + items.map(function(i){ return '<div class="item" data-a="nav" data-to="' + i[0] + '"><div class="m"><b>' + i[1] + '</b></div><div class="a">›</div></div>'; }).join('') + '</div>' +
    (S.installEvt ? '<p><button class="btn" data-a="install">Install Mula Books on this device</button></p>' : '<p class="small muted">To install Mula Books as an app: in Chrome, tap the three dots, then Install app. On a computer, use the install icon at the right of the address bar.</p>') +
    '<p class="foot">Mula Books ' + MB.VERSION + ' · A product of Mula Pride Technologies CC</p>';
};
V.settings = function(c, part){
  if(part === 'accounts'){
    var groups = Object.keys(MB.TYPES);
    return '<p><button class="lnk" data-a="nav" data-to="more">‹ More</button></p><h1>Chart of accounts</h1><p><button class="btn" data-a="addacct">Add an account</button></p>' +
      groups.map(function(g){ return '<h2>' + MB.TYPES[g].name + '</h2><div class="list">' + c.accounts.filter(function(a){ return a.type === g; }).map(function(a){ return '<div class="item' + (a.active ? '' : ' muted') + '"><div class="m"><b>' + h(a.code + ' ' + a.name) + '</b><small>' + (a.bank ? 'Bank or cash · ' : '') + (a.role ? 'Used by the books · ' : '') + (a.active ? '' : 'Switched off · ') + 'Balance ' + m(MB.balance(c, a.code)) + '</small></div><div class="a"><button class="btn ghost sm" data-a="renacct" data-code="' + a.code + '">Rename</button> ' + (a.role ? '' : '<button class="btn ghost sm" data-a="toggleacct" data-code="' + a.code + '">' + (a.active ? 'Switch off' : 'Switch on') + '</button>') + ' <button class="btn ghost sm" data-a="glink" data-code="' + a.code + '">Ledger</button></div></div>'; }).join('') + '</div>'; }).join('');
  }
  if(part === 'recurring'){
    return '<p><button class="lnk" data-a="nav" data-to="more">‹ More</button></p><h1>Repeating entries</h1><p class="muted">To repeat an invoice, bill or journal every month, open a posted one and choose Repeat monthly. Repeating entries that are due are made when you open the company.</p>' +
      (c.recurring.length ? '<div class="list">' + c.recurring.map(function(r){ return '<div class="item"><div class="m"><b>' + h(r.name) + '</b><small>' + h(r.kind) + ' · next ' + d2(r.next) + (r.end ? ' · until ' + d2(r.end) : '') + ' · ' + (r.autoPost ? 'posted automatically' : 'made as a draft') + (r.pending && r.pending.length ? ' · <span class="neg">waiting: ' + r.pending.map(d2).join(', ') + '</span>' : '') + '</small></div><div class="a">' + (r.pending && r.pending.length ? '<button class="btn ok sm" data-a="postpending" data-id="' + r.id + '">Post now</button> ' : '') + '<button class="btn ghost sm" data-a="delrec" data-id="' + r.id + '">Stop</button></div></div>'; }).join('') + '</div>' : '<p class="empty">No repeating entries.</p>');
  }
  if(part === 'lock'){
    return '<p><button class="lnk" data-a="nav" data-to="more">‹ More</button></p><h1>Lock months</h1><p class="muted">Once a month is done and reported, lock it so nothing can be posted into it by mistake. Locking and unlocking are written in the audit trail.</p>' +
      '<div class="card">' + (c.lockDate ? '<p>The books are locked up to and including <b>' + d2(c.lockDate) + '</b>.</p>' : '<p>Nothing is locked.</p>') + '<div class="row">' + field('Lock up to and including', '<input type="date" id="lockD" value="' + (c.lockDate || MB.addDays(MB.today().slice(0, 8) + '01', -1)) + '">') + '</div><div class="row" style="margin-top:10px"><button class="btn" data-a="lock">Lock</button>' + (c.lockDate ? '<button class="btn ghost" data-a="unlock">Unlock everything</button>' : '') + '</div></div>';
  }
  if(part === 'backup'){
    return '<p><button class="lnk" data-a="nav" data-to="more">‹ More</button></p><h1>Backup and restore</h1><p class="muted">The books of ' + h(c.name) + ' are kept only on this device. A backup file holds everything for this company. Keep it somewhere safe, such as Google Drive or email it to yourself.</p>' +
      '<div class="row"><button class="btn" data-a="backup">Download backup</button><label class="btn ghost">Restore a backup file<input type="file" accept=".json,application/json" data-a="restore" hidden></label></div>' +
      '<p class="small muted">Last backup: ' + (c.lastBackup ? h(new Date(c.lastBackup).toLocaleString()) : 'never') + '. Restoring a file of the same company replaces the books on this device with the file\'s.</p>' +
      '<h2>Remove this company</h2><p class="small muted">Removes ' + h(c.name) + ' from this device. Download a backup first.</p><button class="btn danger" data-a="delco">Remove from this device</button>';
  }
  return '<p><button class="lnk" data-a="nav" data-to="more">‹ More</button></p><h1>Company details</h1><form id="coForm" onsubmit="return false">' + companyForm(c) +
    '<div class="note">Invoices only show VAT and become tax invoices once a VAT number is saved. VAT figures are working figures to be confirmed with NamRA. Changing the VAT rate only changes new documents.</div><div class="row end"><button class="btn" data-a="saveco">Save</button></div></form>';
};
V.audit = function(c){
  var bad = MB.verifyAudit(c);
  return '<p><button class="lnk" data-a="nav" data-to="more">‹ More</button></p><h1>Audit trail</h1>' + (bad.length ? '<div class="banner bad">The trail is broken at entry ' + bad[0] + '. Something was changed outside Mula Books.</div>' : '<div class="banner ok">✓ The trail of ' + c.audit.length + ' entries is whole. Each entry is chained to the one before, so a change shows.</div>') +
    '<div class="list">' + c.audit.slice().reverse().slice(0, 500).map(function(e){ return '<div class="item"><div class="m"><b>' + h(e.text) + '</b><small>#' + e.seq + ' · ' + h(new Date(e.at).toLocaleString()) + '</small></div></div>'; }).join('') + '</div>';
};

/* ---------------- sheets (pop up forms) ---------------- */
function contactSheet(c, kind, id, pick){
  var x = id ? MB.contact(c, id) : { kind:kind, terms:30 };
  sheet('<h3>' + (id ? 'Edit ' : 'New ') + kind + '</h3><div class="grid">' + field('Name', inp('name', x.name), true) + field('Phone', inp('phone', x.phone, 'tel')) + field('Email', inp('email', x.email, 'email')) + field('Their VAT number', inp('vatNumber', x.vatNumber)) + field('Payment terms (days)', inp('terms', x.terms, 'number', ' min="0"')) + field('Address', '<textarea name="address">' + h(x.address) + '</textarea>', true) + '</div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Save</button></div>', function(box){
    box.addEventListener('click', function(e){
      var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
      var o = { kind:kind, name:val(box, 'name'), phone:val(box, 'phone'), email:val(box, 'email'), vatNumber:val(box, 'vatNumber'), terms:val(box, 'terms'), address:val(box, 'address') };
      if(pick){
        try { var n = MB.addContact(c, o); save(); closeSheet(); var s = $('#docForm select[name=contactId]'); if(s){ s.insertAdjacentHTML('beforeend', '<option value="' + n.id + '">' + h(n.name) + '</option>'); s.value = n.id; } toast('Added ' + n.name); } catch(err){ showErr(box, err); }
        return;
      }
      act(function(){ return id ? MB.updateContact(c, id, o) : MB.addContact(c, o); }, box, id ? 'Saved' : 'Added');
    });
  });
}
function paySheet(c, type, preset){
  preset = preset || {}; var isR = type === 'receipt', kind = isR ? 'customer' : 'supplier';
  var line = preset.stmtLineId ? MB.bankLine(c, preset.stmtLineId) : null;
  var box = sheet('<h3>' + (isR ? 'Receive money from a customer' : 'Pay a supplier') + '</h3><div class="grid">' +
    field(isR ? 'Customer' : 'Supplier', sel('contactId', contactOpts(c, kind, 'Choose'), preset.contactId || ''), true) +
    field('Bank or cash', sel('bank', bankOpts(c), line ? line.account : '1000', line ? ' disabled' : '')) + field('Date', inp('date', line ? line.date : MB.today(), 'date', line ? ' readonly' : '')) +
    field('Amount', inp('amount', line ? MB.cents2num(Math.abs(line.amount)) : '', 'text', ' inputmode="decimal"' + (line ? ' readonly' : ''))) + field('Reference', inp('ref', line ? line.desc.slice(0, 60) : '')) +
    '</div><h3 style="margin-top:14px">Allocate to</h3><div id="allocBox" class="small muted">Choose the ' + kind + ' first.</div><div id="allocNote" class="note" hidden></div>' +
    '<div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">' + (isR ? 'Record receipt' : 'Record payment') + '</button></div>');
  function fill(){
    var cid = val(box, 'contactId'), ab = $('#allocBox', box); if(!cid){ ab.innerHTML = 'Choose the ' + kind + ' first.'; return; }
    var ds = MB.openDocs(c, cid, isR ? ['invoice'] : ['bill']);
    ab.innerHTML = ds.length ? '<table class="t"><tbody>' + ds.map(function(d){ var left = MB.outstanding(c, d); return '<tr><td>' + h(d.number) + ' · ' + d2(d.date) + (d.ref ? ' · ' + h(d.ref) : '') + '<br><small class="muted">' + m(left) + ' open</small></td><td style="width:38%"><input class="in" data-alloc="' + d.id + '" data-max="' + left + '" inputmode="decimal" value="' + (preset.docId === d.id ? MB.cents2num(Math.min(left, line ? Math.abs(line.amount) : left)) : '') + '"></td></tr>'; }).join('') + '</tbody></table><button class="btn ghost sm" data-s="auto">Fill in oldest first</button>' : 'Nothing open. The money stays on the ' + kind + '\'s account until there is something to allocate it to.';
    if(preset.docId && !val(box, 'amount')){ var d0 = MB.doc(c, preset.docId); if(d0) box.querySelector('[name=amount]').value = MB.cents2num(MB.outstanding(c, d0)); }
    note();
  }
  function note(){
    var amt = MB.toCents(val(box, 'amount')), used = 0; $$('[data-alloc]', box).forEach(function(el){ var v = el.value ? MB.toCents(el.value) : 0; if(!isNaN(v)) used += v; });
    var n = $('#allocNote', box); if(isNaN(amt) || !amt){ n.hidden = true; return; }
    n.hidden = false; n.textContent = used > amt ? 'You allocated ' + m(used) + ', more than the ' + m(amt) + '.' : used < amt ? m(amt - used) + ' is not allocated and stays on the ' + kind + '\'s account as a credit.' : 'All of it is allocated.';
  }
  box.addEventListener('change', function(e){ if(e.target.name === 'contactId') fill(); else note(); });
  box.addEventListener('input', note);
  box.addEventListener('click', function(e){
    var b = e.target.closest('[data-s]'); if(!b) return; var s = b.getAttribute('data-s');
    if(s === 'close') return closeSheet();
    if(s === 'auto'){ var left = MB.toCents(val(box, 'amount')); if(isNaN(left)) return showErr(box, 'Enter the amount first.'); $$('[data-alloc]', box).forEach(function(el){ var mx = +el.getAttribute('data-max'), v = Math.min(mx, Math.max(0, left)); el.value = v ? MB.cents2num(v) : ''; left -= v; }); note(); return; }
    act(function(){
      var allocs = $$('[data-alloc]', box).filter(function(el){ return el.value; }).map(function(el){ var v = MB.toCents(el.value); if(isNaN(v)) throw new Error('An allocation is not a number.'); return { docId:el.getAttribute('data-alloc'), amount:v }; });
      return MB.recordPayment(c, { type:type, contactId:val(box, 'contactId'), bank:line ? line.account : val(box, 'bank'), date:val(box, 'date'), amount:val(box, 'amount'), ref:val(box, 'ref'), allocations:allocs, stmtLineId:preset.stmtLineId });
    }, box, function(p){ return (isR ? 'Receipt ' : 'Payment ') + p.number + ' recorded'; });
  });
  if(preset.contactId) fill();
}
function bankEntrySheet(c, dir, preset){
  preset = preset || {}; var line = preset.stmtLineId ? MB.bankLine(c, preset.stmtLineId) : null; if(line) dir = line.amount > 0 ? 'in' : 'out';
  var reg = MB.vatOnFor(c);
  var f = function(a){ return !a.bank && a.role !== 'ar' && a.role !== 'ap'; };
  var box = sheet('<h3>' + (dir === 'in' ? 'Money in' : 'Money out') + '</h3>' + (line ? '<p class="muted small">' + d2(line.date) + ' · ' + h(line.desc) + ' · <b>' + m(line.amount) + '</b></p>' : '') + '<div class="grid">' +
    (line ? '' : field('Bank or cash', sel('bank', bankOpts(c), '1000')) + field('Date', inp('date', MB.today(), 'date')) + field('Amount', inp('amount', '', 'text', ' inputmode="decimal"'))) +
    field(dir === 'in' ? 'What the money is for' : 'What it was spent on', sel('account', acctOpts(c, f, 'Choose an account'), preset.account || ''), true) +
    (reg ? field('VAT', sel('vat', vatOpts(), preset.vat || (dir === 'in' ? 'S' : 'S'))) : '') + field('Description', inp('memo', line ? line.desc : ''), !reg) +
    (line ? '<label class="chk wide"><input type="checkbox" name="mkrule"> Always do this for lines containing <input name="ruletext" class="in" style="max-width:220px;padding:5px 8px" value="' + h(MB.normDesc(line.desc)) + '"></label>' : '') +
    '</div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Post</button></div>');
  box.addEventListener('click', function(e){
    var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    act(function(){
      var acc = val(box, 'account'), vat = reg ? val(box, 'vat') : 'N';
      if(line){
        if(val(box, 'mkrule')) MB.addRule(c, { contains:val(box, 'ruletext'), account:acc, vat:vat, direction:line.amount > 0 ? 'in' : 'out' });
        return MB.applySuggestion(c, line.id, { kind:'account', account:acc, vat:vat });
      }
      var amt = MB.toCents(val(box, 'amount')); if(isNaN(amt) || amt <= 0) throw new Error('Enter the amount, more than zero.');
      return MB.bankEntry(c, { bank:val(box, 'bank'), date:val(box, 'date'), amount: dir === 'in' ? amt : -amt, account:acc, vat:vat, memo:val(box, 'memo') });
    }, box, 'Posted');
  });
}
function transferSheet(c, preset){
  preset = preset || {}; var line = preset.stmtLineId ? MB.bankLine(c, preset.stmtLineId) : null;
  var box = sheet('<h3>Transfer between accounts</h3><div class="grid">' + field('From', sel('from', bankOpts(c), line && line.amount < 0 ? line.account : '1000', line && line.amount < 0 ? ' disabled' : '')) + field('To', sel('to', bankOpts(c), line && line.amount > 0 ? line.account : '1050', line && line.amount > 0 ? ' disabled' : '')) +
    field('Date', inp('date', line ? line.date : MB.today(), 'date', line ? ' readonly' : '')) + field('Amount', inp('amount', line ? MB.cents2num(Math.abs(line.amount)) : '', 'text', ' inputmode="decimal"' + (line ? ' readonly' : ''))) + '</div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Post transfer</button></div>');
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    act(function(){ return MB.transfer(c, { from:line && line.amount < 0 ? line.account : val(box, 'from'), to:line && line.amount > 0 ? line.account : val(box, 'to'), date:val(box, 'date'), amount:val(box, 'amount'), stmtLineId:preset.stmtLineId }); }, box, 'Transfer posted'); });
}
function vatPaySheet(c, preset){
  preset = preset || {}; var line = preset.stmtLineId ? MB.bankLine(c, preset.stmtLineId) : null; var owed = -MB.balance(c, MB.roleAcct(c, 'vat'));
  var box = sheet('<h3>' + (line && line.amount > 0 ? 'VAT refund from NamRA' : 'VAT paid to NamRA') + '</h3><p class="small muted">VAT owed in the books today: ' + m(owed) + '.</p><div class="grid">' + field('Bank', sel('bank', bankOpts(c), line ? line.account : '1000', line ? ' disabled' : '')) + field('Date', inp('date', line ? line.date : MB.today(), 'date', line ? ' readonly' : '')) +
    field('Amount', inp('amount', line ? MB.cents2num(Math.abs(line.amount)) : (owed > 0 ? MB.cents2num(owed) : ''), 'text', ' inputmode="decimal"' + (line ? ' readonly' : ''))) + field('Reference', inp('ref', 'NamRA')) + '</div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Post</button></div>');
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    act(function(){ var a = MB.toCents(val(box, 'amount')); if(isNaN(a) || a <= 0) throw new Error('Enter the amount.'); return MB.vatPayment(c, { bank:line ? line.account : val(box, 'bank'), date:val(box, 'date'), amount: line && line.amount > 0 ? -a : a, ref:val(box, 'ref'), stmtLineId:preset.stmtLineId }); }, box, 'VAT payment posted'); });
}
function chooseSheet(c, lineId){
  var L = MB.bankLine(c, lineId); if(!L) return;
  var sg = MB.suggest(c, lineId), unc = MB.unclearedBook(c, L.account).filter(function(u){ return u.amount === L.amount; });
  var box = sheet('<h3>What is this?</h3><p class="muted">' + d2(L.date) + ' · ' + h(L.desc) + ' · <b>' + m(L.amount) + '</b></p>' +
    (sg.length ? '<h3>Suggestions</h3><div class="list">' + sg.map(function(s, i){ return '<div class="item" data-s="sug" data-i="' + i + '"><div class="m">' + h(s.text) + '</div><div class="a small muted">' + s.score + '%</div></div>'; }).join('') + '</div>' : '') +
    '<h3>Or</h3><div class="list">' +
    '<div class="item" data-s="acct"><div class="m"><b>Post it to an account</b><small>Bank fees, rent, fuel, interest, sales paid in cash</small></div></div>' +
    '<div class="item" data-s="party"><div class="m"><b>' + (L.amount > 0 ? 'A customer paid' : 'A supplier was paid') + '</b><small>Allocate it to ' + (L.amount > 0 ? 'invoices' : 'bills') + '</small></div></div>' +
    '<div class="item" data-s="trf"><div class="m"><b>Transfer between my own accounts</b></div></div>' +
    (MB.vatOnFor(c) ? '<div class="item" data-s="vat"><div class="m"><b>VAT ' + (L.amount > 0 ? 'refund from' : 'paid to') + ' NamRA</b></div></div>' : '') +
    (unc.length ? '<div class="item" data-s="book"><div class="m"><b>Already in the books</b><small>' + unc.length + ' entr' + (unc.length > 1 ? 'ies' : 'y') + ' with the same amount</small></div></div>' : '') +
    '</div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button></div>');
  box.addEventListener('click', function(e){
    var b = e.target.closest('[data-s]'); if(!b) return; var s = b.getAttribute('data-s');
    if(s === 'close') return closeSheet();
    if(s === 'sug') return act(function(){ return MB.applySuggestion(c, lineId, sg[+b.getAttribute('data-i')]); }, box, 'Done');
    if(s === 'acct') return bankEntrySheet(c, null, { stmtLineId:lineId });
    if(s === 'party') return paySheet(c, L.amount > 0 ? 'receipt' : 'payment', { stmtLineId:lineId });
    if(s === 'trf') return transferSheet(c, { stmtLineId:lineId });
    if(s === 'vat') return vatPaySheet(c, { stmtLineId:lineId });
    if(s === 'book'){
      var b2 = sheet('<h3>Which entry?</h3><div class="list">' + unc.map(function(u){ return '<div class="item" data-s="pick" data-id="' + u.journal.id + '"><div class="m"><b>' + h(u.journal.memo) + '</b><small>' + h(u.journal.no) + ' · ' + d2(u.journal.date) + '</small></div><div class="a">' + m(u.amount) + '</div></div>'; }).join('') + '</div><div class="row end"><button class="btn ghost" data-s="close">Cancel</button></div>');
      b2.addEventListener('click', function(e2){ var x = e2.target.closest('[data-s]'); if(!x) return; if(x.getAttribute('data-s') === 'close') return closeSheet(); act(function(){ return MB.matchLine(c, lineId, x.getAttribute('data-id')); }, b2, 'Ticked'); });
    }
  });
}
function ruleSheet(c){
  var reg = MB.vatOnFor(c);
  var box = sheet('<h3>Add a rule</h3><div class="grid">' + field('When the description contains', inp('contains', ''), true) + field('Post to', sel('account', acctOpts(c, function(a){ return !a.bank && !a.control; }, 'Choose an account'), ''), true) + field('Money', sel('direction', [['any','in or out'],['in','in only'],['out','out only']], 'out')) + (reg ? field('VAT', sel('vat', vatOpts(), 'S')) : '') + '</div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Add rule</button></div>');
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    act(function(){ var r = MB.addRule(c, { contains:val(box, 'contains'), account:val(box, 'account'), direction:val(box, 'direction'), vat:reg ? val(box, 'vat') : 'N' }); var a = MB.autoMatch(c); return a; }, box, function(a){ return 'Rule added' + (a.done ? ', ' + a.done + ' lines matched' : ''); }); });
}
function repeatSheet(c, kind, id){
  var src = kind === 'journal' ? MB.journal(c, id) : MB.doc(c, id); if(!src) return;
  var ct = src.contactId ? MB.contact(c, src.contactId) : null;
  var box = sheet('<h3>Repeat monthly</h3><div class="grid">' + field('Name', inp('name', kind === 'journal' ? src.memo : (ct ? ct.name : '') + (src.ref ? ' ' + src.ref : '')), true) + field('Next date', inp('next', MB.addMonths(src.date, 1), 'date')) + field('Last date (optional)', inp('end', '', 'date')) +
    '<label class="chk wide"><input type="checkbox" name="auto" checked> Post it automatically (otherwise it waits for you as a draft)</label></div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Repeat</button></div>');
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    act(function(){
      var t = kind === 'journal' ? { memo:src.memo, lines:src.lines.map(function(l){ return { account:l.account, dr:l.dr, cr:l.cr, contactId:l.contactId }; }) } : { contactId:src.contactId, ref:src.ref, inclusive:src.inclusive, notes:src.notes, lines:src.lines };
      var r = MB.addRecurring(c, { name:val(box, 'name'), kind:kind, next:val(box, 'next'), end:val(box, 'end'), autoPost:!!val(box, 'auto'), template:t });
      var made = MB.runRecurring(c); return made;
    }, box, function(made){ return 'Repeats monthly' + (made && made.length ? '. ' + made.length + ' made now' : ''); });
  });
}
function applyCreditSheet(c, id){
  var cr = MB.doc(c, id), ds = MB.openDocs(c, cr.contactId, isSales(cr.type) ? ['invoice'] : ['bill']);
  if(!ds.length) return toast('There is nothing open to apply it to.', true);
  var free = MB.outstanding(c, cr);
  var box = sheet('<h3>Apply ' + h(cr.number) + '</h3><p class="muted">' + m(free) + ' to use.</p><div class="list">' + ds.map(function(d){ var amt = Math.min(free, MB.outstanding(c, d)); return '<div class="item" data-s="pick" data-id="' + d.id + '" data-amt="' + amt + '"><div class="m"><b>' + h(d.number) + '</b><small>' + d2(d.date) + ' · ' + m(MB.outstanding(c, d)) + ' open</small></div><div class="a">Apply ' + m(amt) + '</div></div>'; }).join('') + '</div><div class="row end"><button class="btn ghost" data-s="close">Cancel</button></div>');
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    act(function(){ return MB.applyCredit(c, id, b.getAttribute('data-id'), +b.getAttribute('data-amt')); }, box, 'Applied'); });
}
function confirmSheet(title, text, btn, fn, needType){
  var box = sheet('<h3>' + h(title) + '</h3><p class="muted">' + h(text) + '</p>' + (needType ? field('Type ' + needType + ' to confirm', inp('conf', '')) : '') + '<div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn danger" data-s="ok">' + h(btn) + '</button></div>');
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
    if(needType && String(val(box, 'conf')).trim() !== needType) return showErr(box, 'Type ' + needType + ' exactly.');
    fn(box); });
}

/* ---------------- PDF ---------------- */
function pdfLib(){ if(!window.jspdf) throw new Error('The PDF maker has not loaded yet. Open the app once with internet, then try again.'); return new window.jspdf.jsPDF({ unit:'mm', format:'a4' }); }
function pdfHead(doc, c, title, sub){
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(c.name, 15, 18);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90);
  var info = [c.regNo ? 'Reg. ' + c.regNo : '', c.vatNumber ? 'VAT ' + c.vatNumber : '', c.tin ? 'TIN ' + c.tin : ''].filter(Boolean).join('   ');
  if(info) doc.text(info, 15, 23);
  var addr = doc.splitTextToSize([c.address, [c.phone, c.email].filter(Boolean).join('  ')].filter(Boolean).join('\n'), 90);
  doc.text(addr, 15, 27);
  doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(title, 195, 18, { align:'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); if(sub) doc.text(doc.splitTextToSize(sub, 90), 195, 23, { align:'right' });
  doc.setDrawColor(200); doc.line(15, 36 + Math.max(0, addr.length - 2) * 3.5, 195, 36 + Math.max(0, addr.length - 2) * 3.5);
  return 42 + Math.max(0, addr.length - 2) * 3.5;
}
function pdfTable(doc, y, cols, rows){
  var x = 15, W = 180; var widths = cols.map(function(c){ return c.w; }); var tw = widths.reduce(function(a, b){ return a + b; }, 0); widths = widths.map(function(w){ return w * W / tw; });
  function headRow(){ doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); var xx = x; cols.forEach(function(c, i){ doc.text(c.h, c.r ? xx + widths[i] - 1 : xx + 1, y, c.r ? { align:'right' } : undefined); xx += widths[i]; }); y += 2; doc.setDrawColor(150); doc.line(x, y, x + W, y); y += 4.5; doc.setFont('helvetica', 'normal'); }
  headRow();
  rows.forEach(function(r){
    var cells = r.cells.map(function(v, i){ return typeof v === 'number' ? MB.fmt(v) : doc.splitTextToSize(String(v == null ? '' : v), widths[i] - 2); });
    var hgt = Math.max.apply(null, cells.map(function(v){ return Array.isArray(v) ? v.length : 1; })) * 4;
    if(y + hgt > 280){ doc.addPage(); y = 18; headRow(); }
    if(r.tot || r.sub){ doc.setFont('helvetica', 'bold'); if(r.tot){ doc.setDrawColor(120); doc.line(x, y - 3.3, x + W, y - 3.3); } }
    var xx = x; cells.forEach(function(v, i){ doc.setFontSize(8.5); if(cols[i].r) doc.text(Array.isArray(v) ? v : String(v), xx + widths[i] - 1, y, { align:'right' }); else doc.text(v, xx + 1, y); xx += widths[i]; });
    doc.setFont('helvetica', 'normal'); y += hgt + 0.8;
  });
  return y;
}
function savePdf(doc, name){ download(name, doc.output('blob'), 'application/pdf'); }
function pdfFoot(doc, text){ var n = doc.getNumberOfPages(); for(var i = 1; i <= n; i++){ doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(120); doc.text(text + '   Page ' + i + ' of ' + n, 105, 290, { align:'center' }); doc.setTextColor(0); } }
function reportPdf(c, kind){
  var R = buildReport(c, kind), doc = pdfLib(), y = pdfHead(doc, c, R.title, R.sub);
  var cols = R.cols.map(function(h0, i){ return { h:h0, w: i === 0 && R.cols.length <= 3 ? 110 : (h0 === 'Description' || h0 === 'Account' || h0 === 'Name' ? 60 : 25), r: R.rows.some(function(r){ return typeof r.cells[i] === 'number'; }) }; });
  pdfTable(doc, y, cols, R.rows);
  pdfFoot(doc, c.name + '   ' + R.title + '   Printed ' + d2(MB.today()));
  savePdf(doc, safeName(c.name + ' ' + R.title + ' ' + R.d.to) + '.pdf');
}
function docPdf(c, id){
  var d = MB.doc(c, id), k = MB.DOC_KINDS[d.type], ct = MB.contact(c, d.contactId) || {}, reg = MB.vatOnFor(c), t = d.totals;
  var title = d.type === 'invoice' ? (reg ? 'TAX INVOICE' : 'INVOICE') : (reg ? 'TAX CREDIT NOTE' : 'CREDIT NOTE');
  var doc = pdfLib(), y = pdfHead(doc, c, title, d.number + '\nDate ' + d2(d.date) + (d.type === 'invoice' ? '\nDue ' + d2(d.due) : '') + (d.ref ? '\nYour ref ' + d.ref : ''));
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('To', 15, y); doc.setFont('helvetica', 'normal');
  var to = doc.splitTextToSize([ct.name, ct.address, ct.vatNumber ? 'VAT ' + ct.vatNumber : ''].filter(Boolean).join('\n'), 100); doc.text(to, 15, y + 4.5); y += 8 + to.length * 4;
  var cols = [{ h:'Description', w:90 }, { h:'Qty', w:15, r:true }, { h:'Price', w:25, r:true }].concat(reg ? [{ h:'VAT', w:12 }] : []).concat([{ h:'Amount', w:28, r:true }]);
  var rows = d.lines.map(function(l, i){ var x = t.lines[i] || {}; return { cells:[l.desc, String(l.qty), l.price].concat(reg ? [x.code === 'S' ? c.vatRate + '%' : x.code === 'Z' ? '0%' : 'Ex'] : []).concat([d.inclusive ? x.net + x.vat : x.net]) }; });
  y = pdfTable(doc, y, cols, rows) + 2;
  var tl = [['Amount' + (d.inclusive ? ' before VAT' : ''), t.net]].concat(reg ? [['VAT ' + c.vatRate + '%', t.vat]] : []).concat([['Total ' + (c.currency || 'N$'), t.gross]]);
  tl.forEach(function(r, i){ doc.setFont('helvetica', i === tl.length - 1 ? 'bold' : 'normal'); doc.setFontSize(9.5); doc.text(r[0], 150, y, { align:'right' }); doc.text(MB.fmt(r[1]), 195, y, { align:'right' }); y += 5; });
  if(d.inclusive) { doc.setFontSize(7.5); doc.setTextColor(110); doc.text('Prices include VAT.', 15, y); doc.setTextColor(0); y += 4; }
  y += 4; doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  if(d.notes){ var nl = doc.splitTextToSize(d.notes, 180); doc.text(nl, 15, y); y += nl.length * 4 + 3; }
  if(c.bankDetails && d.type === 'invoice'){ doc.setFont('helvetica', 'bold'); doc.text('Banking details', 15, y); doc.setFont('helvetica', 'normal'); var bl = doc.splitTextToSize(c.bankDetails, 120); doc.text(bl, 15, y + 4.5); }
  pdfFoot(doc, c.name + (c.vatNumber ? '   VAT ' + c.vatNumber : ''));
  savePdf(doc, safeName(c.name + ' ' + d.number) + '.pdf');
}
function stmtPdf(c, id){
  var to = MB.today(), from = MB.addMonths(to, -3, 1), st = MB.statementOf(c, id, from, to), ct = st.contact, doc = pdfLib();
  var y = pdfHead(doc, c, 'STATEMENT', 'Date ' + d2(to) + '\n' + d2(from) + ' to ' + d2(to));
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('To', 15, y); doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize([ct.name, ct.address].filter(Boolean).join('\n'), 100), 15, y + 4.5); y += 16;
  var rows = [{ cells:[d2(from), 'Brought forward', '', st.open] }].concat(st.rows.map(function(r){ return { cells:[d2(r.date), r.ref, r.amount, r.balance] }; })); rows.push({ tot:true, cells:['', 'Balance owing', '', st.close] });
  y = pdfTable(doc, y, [{ h:'Date', w:25 }, { h:'Reference', w:95 }, { h:'Amount', w:30, r:true }, { h:'Balance', w:30, r:true }], rows) + 4;
  var ag = MB.aged(c, 'customer', to).rows.filter(function(r){ return r.contactId === id; })[0];
  if(ag) y = pdfTable(doc, y, [{ h:'Current', w:30, r:true }, { h:'1 to 30 days', w:30, r:true }, { h:'31 to 60', w:30, r:true }, { h:'Over 60', w:30, r:true }, { h:'Total due', w:30, r:true }], [{ cells:[ag.current, ag.d30, ag.d60, ag.d90, ag.total] }]);
  if(c.bankDetails){ doc.setFont('helvetica', 'bold'); doc.text('Banking details', 15, y + 4); doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize(c.bankDetails, 120), 15, y + 8.5); }
  pdfFoot(doc, c.name);
  savePdf(doc, safeName(c.name + ' statement ' + ct.name + ' ' + to) + '.pdf');
}

/* ---------------- actions ---------------- */
var A = {
  nav: function(b){ var to = b.getAttribute('data-to'); if(b.getAttribute('data-contact')) S.preContact = b.getAttribute('data-contact'); go(to); },
  back: function(){ if(history.length > 1) history.back(); else go('home'); },
  newco: function(){ var box = sheet('<h3>New company</h3><form onsubmit="return false">' + companyForm() + '</form><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Create</button></div>');
    box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet();
      try { var o = readCompanyForm(box); var c = MB.newCompany(o); c.bankDetails = o.bankDetails; addCompany(c); closeSheet(); toast(c.name + ' created'); go('opening'); } catch(err){ showErr(box, err); } }); },
  sample: function(){
    var old = S.order.filter(function(id){ return S.cos[id].sample; })[0]; if(old){ S.cur = old; localStorage.setItem('mbk_cur', old); go('home'); return; }
    var c = window.MBSample(MB); var p = MB.readStatement(c.sampleStatement); MB.importStatement(c, '1000', p, { file:'sample statement' }); var a = MB.autoMatch(c);
    addCompany(c); toast('Sample company ready. ' + a.done + ' bank lines matched by themselves.'); go('home');
  },
  openco: function(b){ S.cur = b.getAttribute('data-id'); localStorage.setItem('mbk_cur', S.cur); autoRun(C()); go('home'); },
  contact: function(b){ contactSheet(C(), b.getAttribute('data-kind'), b.getAttribute('data-id'), !!b.getAttribute('data-pick')); },
  pay: function(b){ paySheet(C(), b.getAttribute('data-t'), { contactId:b.getAttribute('data-contact') || '', docId:b.getAttribute('data-doc') || '' }); },
  addline: function(){ var c = C(), p = (location.hash.split('/')[1] || 'invoice'); $('#lnBody').insertAdjacentHTML('beforeend', lineRow(c, isSales(p), MB.vatOnFor(c), { desc:'', qty:1, price:'', account: isSales(p) ? '4000' : '', vat:'S' })); },
  addjline: function(){ $('#lnBody').insertAdjacentHTML('beforeend', V._jrow()); },
  delline: function(b){ var tb = $('#lnBody'); if(tb.children.length > 1) b.closest('tr').remove(); var f = b.closest('form'); if(f) f.dispatchEvent(new Event('input')); },
  savedoc: function(b){ var c = C(), type = b.getAttribute('data-type'), post = !!b.getAttribute('data-post');
    try { var d = MB.saveDoc(c, readDocForm(c, type, b.getAttribute('data-id'))); if(post) MB.postDoc(c, d.id); save(); toast(post ? MB.DOC_KINDS[type].label + ' ' + d.number + ' posted' : 'Draft saved'); location.replace('#doc/' + d.id); }
    catch(e){ var f = $('#docForm'); showErr(f, e); } },
  postdoc: function(b){ act(function(){ return MB.postDoc(C(), b.getAttribute('data-id')); }, null, function(d){ return d.number + ' posted'; }); },
  deldraft: function(b){ confirmSheet('Delete this draft?', 'The draft was never posted, so nothing in the books changes.', 'Delete', function(box){ act(function(){ MB.deleteDraft(C(), b.getAttribute('data-id')); }, box, 'Draft deleted'); history.back(); }); },
  voiddoc: function(b){ var d = MB.doc(C(), b.getAttribute('data-id')); confirmSheet('Void ' + d.number + '?', 'A reversing journal is posted and the document stays on record, marked void. Its number is not used again.', 'Void it', function(box){ act(function(){ MB.voidDoc(C(), d.id, 'voided by user'); }, box, d.number + ' voided'); }); },
  voidpay: function(b){ var c = C(), p = c.payments.filter(function(x){ return x.id === b.getAttribute('data-id'); })[0]; if(!p) return;
    confirmSheet('Cancel ' + p.number + '?', 'A reversing journal is posted and its allocations are removed, so the invoices or bills are open again.', 'Cancel it', function(box){ act(function(){
      var line = c.bankLines.filter(function(l){ return l.match && l.match.journalId === p.journalId; })[0]; if(line) MB.unmatchLine(c, line.id);
      MB.reverse(c, p.journalId, p.date > (c.lockDate || '') ? p.date : MB.addDays(c.lockDate, 1), 'cancelled'); p.status = 'void'; p.allocations = []; MB.logAudit(c, 'payment.void', p.id, p.number + ' cancelled');
    }, box, p.number + ' cancelled'); }); },
  applycredit: function(b){ applyCreditSheet(C(), b.getAttribute('data-id')); },
  docpdf: function(b){ try { docPdf(C(), b.getAttribute('data-id')); } catch(e){ toast(e.message, true); } },
  stmtpdf: function(b){ try { stmtPdf(C(), b.getAttribute('data-id')); } catch(e){ toast(e.message, true); } },
  repeat: function(b){ repeatSheet(C(), b.getAttribute('data-kind'), b.getAttribute('data-id')); },
  reverse: function(b){ var j = MB.journal(C(), b.getAttribute('data-id')); confirmSheet('Reverse ' + j.no + '?', 'A new journal with the opposite amounts is posted on the same date (or the first open date), so the books are as if it never happened. Both stay on record.', 'Reverse', function(box){ var c = C(); act(function(){ return MB.reverse(c, j.id, j.date > (c.lockDate || '') ? j.date : MB.addDays(c.lockDate, 1), 'reversed by user'); }, box, 'Reversed'); }); },
  postjournal: function(){ var f = $('#jForm'), c = C();
    try { var j = MB.manualJournal(c, { date:val(f, 'date'), ref:val(f, 'ref'), memo:val(f, 'memo'), lines:jRead() }); save(); toast(j.no + ' posted'); location.replace('#journal/' + j.id); } catch(e){ showErr(f, e); } },
  postopening: function(){ var f = $('#obForm'), c = C();
    try { var j = MB.openingBalances(c, { date:val(f, 'date'), accounts:$$('[data-ob]', f).filter(function(el){ return el.value; }).map(function(el){ return { account:el.getAttribute('data-ob'), amount:el.value }; }), contacts:$$('[data-obc]', f).filter(function(el){ return el.value; }).map(function(el){ return { contactId:el.getAttribute('data-obc'), amount:el.value }; }) });
      save(); toast('Opening balances posted'); location.replace('#journal/' + j.id); } catch(e){ showErr(f, e); } },
  bankentry: function(b){ bankEntrySheet(C(), b.getAttribute('data-dir')); },
  transfer: function(){ transferSheet(C()); },
  vatpay: function(){ vatPaySheet(C()); },
  automatch: function(b){ act(function(){ return MB.autoMatch(C(), { account:b.getAttribute('data-code') }); }, null, function(r){ return r.done + ' matched' + (r.waiting ? ', ' + r.waiting + ' wait for you' : ''); }); },
  acceptall: function(b){ var c = C(), code = b.getAttribute('data-code'), n = 0, fail = 0;
    act(function(){ c.bankLines.filter(function(l){ return l.account === code && l.status !== 'matched'; }).forEach(function(l){ var s = MB.suggest(c, l.id)[0]; if(!s) return; try { MB.applySuggestion(c, l.id, s); n++; } catch(e){ fail++; } }); }, null, function(){ return n + ' accepted' + (fail ? ', ' + fail + ' could not be done' : ''); }); },
  accept: function(b){ var c = C(), id = b.getAttribute('data-id'); act(function(){ return MB.applySuggestion(c, id, MB.suggest(c, id)[0]); }, null, 'Done'); },
  choose: function(b){ chooseSheet(C(), b.getAttribute('data-id')); },
  unmatch: function(b){ confirmSheet('Untick this line?', 'The statement line goes back to the list to process. The entry in the books stays; reverse it separately if it was wrong.', 'Untick', function(box){ act(function(){ MB.unmatchLine(C(), b.getAttribute('data-id')); }, box, 'Unticked'); }); },
  addrule: function(){ ruleSheet(C()); },
  delrule: function(b){ var c = C(); act(function(){ var r = c.rules.filter(function(x){ return x.id === b.getAttribute('data-id'); })[0]; c.rules = c.rules.filter(function(x){ return x !== r; }); MB.logAudit(c, 'rule.remove', r.id, 'Rule removed: "' + r.contains + '"'); }, null, 'Rule removed'); },
  glink: function(b){ S.rq = Object.assign({}, S.rq || {}, { acct:b.getAttribute('data-code') }); go('report/gl'); },
  rrun: function(){ var f = $('#rFrom'), t = $('#rTo'), a = $('#rAcct'); S.rq = { from:f ? f.value : '', to:t.value, acct:a ? a.value : (S.rq && S.rq.acct) }; render(); },
  rpdf: function(b){ A.rrun(); try { reportPdf(C(), b.getAttribute('data-k')); } catch(e){ toast(e.message, true); } },
  rcsv: function(b){ A.rrun(); var c = C(), R = buildReport(c, b.getAttribute('data-k'));
    var rows = [[c.name], [R.title], [R.sub], [], R.cols].concat(R.rows.map(function(r){ return r.cells.map(function(v){ return typeof v === 'number' ? MB.cents2num(v) : v; }); }));
    download(safeName(c.name + ' ' + R.title + ' ' + R.d.to) + '.csv', '\ufeff' + MB.toCsv(rows), 'text/csv'); },
  saveco: function(){ var c = C(), f = $('#coForm'); try { var o = readCompanyForm(f); var vatChange = (o.vatNumber || '') !== (c.vatNumber || '');
      Object.keys(o).forEach(function(k){ c[k] = o[k]; }); MB.logAudit(c, 'company.edit', c.id, 'Company details saved' + (vatChange ? (o.vatNumber ? ', VAT number set to ' + o.vatNumber : ', VAT number removed') : '')); save(); toast('Saved'); render(); } catch(e){ showErr(f, e); } },
  addacct: function(){ var c = C(); var box = sheet('<h3>Add an account</h3><div class="grid">' + field('Code (3 to 6 digits)', inp('code', '', 'text', ' inputmode="numeric"')) + field('Kind', sel('type', Object.keys(MB.TYPES).map(function(k){ return [k, MB.TYPES[k].name]; }), 'expense')) + field('Name', inp('name', ''), true) + '<label class="chk wide"><input type="checkbox" name="bank"> This is a bank or cash account (assets only)</label></div><div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Add</button></div>');
    box.addEventListener('click', function(e){ var b = e.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet(); act(function(){ return MB.addAccount(c, { code:val(box, 'code'), name:val(box, 'name'), type:val(box, 'type'), bank:!!val(box, 'bank') }); }, box, 'Account added'); }); },
  renacct: function(b){ var c = C(), a = MB.acct(c, b.getAttribute('data-code')); var box = sheet('<h3>Rename ' + h(a.code) + '</h3>' + field('Name', inp('name', a.name)) + '<div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Cancel</button><button class="btn" data-s="ok">Save</button></div>');
    box.addEventListener('click', function(e){ var x = e.target.closest('[data-s]'); if(!x) return; if(x.getAttribute('data-s') === 'close') return closeSheet(); act(function(){ MB.renameAccount(c, a.code, val(box, 'name')); }, box, 'Renamed'); }); },
  toggleacct: function(b){ var c = C(), a = MB.acct(c, b.getAttribute('data-code')); act(function(){ MB.setAccountActive(c, a.code, !a.active); }, null, a.active ? 'Switched on' : 'Switched off'); },
  delrec: function(b){ var c = C(); confirmSheet('Stop repeating?', 'Entries already made stay in the books.', 'Stop', function(box){ act(function(){ var r = c.recurring.filter(function(x){ return x.id === b.getAttribute('data-id'); })[0]; c.recurring = c.recurring.filter(function(x){ return x !== r; }); MB.logAudit(c, 'recurring.stop', r.id, 'Repeating stopped: ' + r.name); }, box, 'Stopped'); }); },
  postpending: function(b){ var c = C(), r = c.recurring.filter(function(x){ return x.id === b.getAttribute('data-id'); })[0];
    act(function(){ var n = 0; (r.pending || []).slice().forEach(function(d){ MB.manualJournal(c, { date:d, memo:r.template.memo || r.name, ref:'REPEAT', lines:r.template.lines }); r.pending.shift(); n++; }); return n; }, null, function(n){ return n + ' posted'; }); },
  lock: function(){ act(function(){ MB.lockTo(C(), $('#lockD').value); }, null, 'Locked'); },
  unlock: function(){ confirmSheet('Unlock the books?', 'Anyone using this device can then post into those months again. This is written in the audit trail.', 'Unlock', function(box){ act(function(){ MB.lockTo(C(), ''); }, box, 'Unlocked'); }); },
  backup: function(){ var c = C(); c.lastBackup = new Date().toISOString(); MB.logAudit(c, 'backup', c.id, 'Backup downloaded'); save(); download(safeName('Mula Books ' + c.name + ' ' + MB.today()) + '.json', MB.exportCompany(c), 'application/json'); toast('Backup downloaded'); render(); },
  delco: function(){ var c = C(); confirmSheet('Remove ' + c.name + '?', 'Everything of this company is removed from this device. This cannot be undone without a backup file.', 'Remove', function(){ Store.del(c.id).then(function(){ delete S.cos[c.id]; S.order = S.order.filter(function(x){ return x !== c.id; }); S.cur = S.order[0] || null; localStorage.setItem('mbk_cur', S.cur || ''); closeSheet(); toast('Removed'); go(S.cur ? 'home' : 'companies'); }); }, 'REMOVE'); },
  install: function(){ if(!S.installEvt) return; S.installEvt.prompt(); S.installEvt.userChoice.then(function(){ S.installEvt = null; render(); }); }
};
function readFile(input, fn){ var f = input.files && input.files[0]; if(!f) return; var r = new FileReader(); r.onload = function(){ fn(String(r.result), f.name); input.value = ''; }; r.readAsText(f); }
function onFile(e){
  var t = e.target; if(t.type !== 'file') return; var a = t.getAttribute('data-a');
  if(a === 'import') readFile(t, function(text, name){
    var c = C(), code = t.getAttribute('data-code');
    try {
      var p = MB.readStatement(text); var r = MB.importStatement(c, code, p, { file:name }); var am = MB.autoMatch(c, { account:code }); save();
      toast(r.added.length + ' new lines' + (r.duplicates ? ', ' + r.duplicates + ' already there' : '') + '. ' + am.done + ' matched by themselves' + (am.waiting ? ', ' + am.waiting + ' wait for you.' : '.'));
      if(!c.statements.filter(function(s){ return s.account === code; }).pop() || c.statements[c.statements.length - 1].closing == null){
        var box = sheet('<h3>Closing balance on the statement</h3><p class="muted">This file has no balance column. Enter the closing balance printed on the statement so the account can be reconciled.</p>' + field('Closing balance', inp('cl', '', 'text', ' inputmode="decimal"')) + field('On', inp('cd', p.lines.map(function(l){ return l.date; }).sort().pop(), 'date')) + '<div class="row end" style="margin-top:12px"><button class="btn ghost" data-s="close">Skip</button><button class="btn" data-s="ok">Save</button></div>');
        box.addEventListener('click', function(ev){ var b = ev.target.closest('[data-s]'); if(!b) return; if(b.getAttribute('data-s') === 'close') return closeSheet(); var v = MB.toCents(val(box, 'cl')); if(isNaN(v)) return showErr(box, 'Enter the balance.'); var st = c.statements[c.statements.length - 1]; st.closing = v; st.closingDate = val(box, 'cd'); MB.logAudit(c, 'bank.closing', code, 'Statement closing balance ' + MB.fmt(v) + ' on ' + st.closingDate); save(); closeSheet(); render(); });
      }
      render();
    } catch(err){ toast(err.message, true); }
  });
  if(a === 'restore') readFile(t, function(text){
    try {
      var c = MB.importCompany(text); var existing = S.cos[c.id];
      function done(){ addCompany(c); closeSheet(); toast(c.name + ' restored'); go('home'); }
      if(existing) confirmSheet('Replace ' + existing.name + '?', 'This device already has this company with ' + existing.journals.length + ' entries. The backup file has ' + c.journals.length + '. Restoring replaces the books on this device with the file\'s.', 'Replace', done);
      else done();
    } catch(err){ toast(err.message || 'This file could not be read.', true); }
  });
}
/** Things that happen by themselves when a company is opened: repeating entries that are due, and sure bank matches. */
function autoRun(c){
  if(!c) return;
  try {
    var made = MB.runRecurring(c), am = MB.autoMatch(c);
    if(made.length || am.done){ save(c); toast([made.length ? made.length + ' repeating entr' + (made.length > 1 ? 'ies' : 'y') + ' made' : '', am.done ? am.done + ' bank lines matched' : ''].filter(Boolean).join(', ')); }
  } catch(e){ console.warn(e); }
}

/* ---------------- start ---------------- */
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-a]'); if(!b || b.type === 'file' || b.tagName === 'INPUT') return;
  if(b.closest('#modal') && !b.closest('#main')){ /* sheets handle their own buttons */ }
  var fn = A[b.getAttribute('data-a')]; if(fn){ e.preventDefault(); fn(b); }
});
document.addEventListener('change', onFile);
$('#nav').addEventListener('click', function(e){ var b = e.target.closest('button'); if(b) go(b.getAttribute('data-go')); });
$('#brand').addEventListener('click', function(){ go(C() ? 'home' : 'companies'); });
$('#cosel').addEventListener('change', function(e){ var v = e.target.value; if(v === '__all'){ go('companies'); return; } S.cur = v; localStorage.setItem('mbk_cur', v); autoRun(C()); go('home'); });
window.addEventListener('hashchange', function(){ closeSheet(); render(); });
window.addEventListener('online', frame); window.addEventListener('offline', frame);
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); S.installEvt = e; });
document.addEventListener('focusin', function(e){ if(e.target.matches && e.target.matches('#docForm select[name=contactId]') && S.preContact){ } });
Store.open().then(function(){ return Store.all(); }).then(function(list){
  list.forEach(function(c){ S.cos[c.id] = c; });
  S.order = Object.keys(S.cos).sort(function(a, b){ return S.cos[a].name.localeCompare(S.cos[b].name); });
  var want = localStorage.getItem('mbk_cur'); S.cur = S.cos[want] ? want : (S.order[0] || null);
  autoRun(C());
  if(!C() && location.hash && location.hash !== '#companies') location.hash = 'companies';
  render();
  /* a pre-chosen customer or supplier from the contact page */
  window.addEventListener('hashchange', function(){ if(S.preContact){ var s = $('#docForm select[name=contactId]'); if(s){ s.value = S.preContact; } S.preContact = null; } });
});
if('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
window.MBApp = { S:S, save:save, render:render };
})();
