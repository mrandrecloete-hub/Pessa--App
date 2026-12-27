/* Mula Books engine: double entry bookkeeping for many companies.
   Pure logic, no screen code, so the same file runs in the app and in the Node tests (tests/engine.test.js).
   Money is always whole cents (integers). A journal that does not balance to the cent is refused. */
(function(root, factory){
  if(typeof module === 'object' && module.exports) module.exports = factory();
  else root.MB = factory();
})(typeof self !== 'undefined' ? self : this, function(){
'use strict';

var VERSION = '1.0.0';

/* ---------------- small helpers ---------------- */
function uid(p){ return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function isInt(n){ return typeof n === 'number' && isFinite(n) && Math.floor(n) === n; }
function pad(n, w){ n = String(n); while(n.length < w) n = '0' + n; return n; }
function iso(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
function today(){ return iso(new Date()); }
function validDate(s){
  if(typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  if(m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}
function addDays(s, n){ var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function daysBetween(a, b){ return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
function addMonths(s, n, day){
  var y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  var d = Math.min(day || +s.slice(8, 10), last);
  return y + '-' + pad(m + 1, 2) + '-' + pad(d, 2);
}

/** Text or number to whole cents. Understands "1 234,56", "1,234.56", "(12.50)", "12.50-", "12.50 Dr", "N$ 99". Returns NaN when it is not money. */
function toCents(v){
  if(typeof v === 'number') return isFinite(v) ? Math.round(v * 100 + (v >= 0 ? 1e-9 : -1e-9)) : NaN;
  var s = String(v == null ? '' : v).trim();
  if(!s) return NaN;
  var neg = false;
  if(/^\(.*\)$/.test(s)){ neg = true; s = s.slice(1, -1); }
  if(/\s*(dr|db)\.?$/i.test(s)){ neg = true; s = s.replace(/\s*(dr|db)\.?$/i, ''); }
  else if(/\s*cr\.?$/i.test(s)){ s = s.replace(/\s*cr\.?$/i, ''); }
  s = s.replace(/^(n\$|nad|r|zar|\$)\s*/i, '').replace(/\s*(n\$|nad)$/i, '');
  if(/-$/.test(s)){ neg = !neg; s = s.slice(0, -1); }
  if(/^-/.test(s)){ neg = !neg; s = s.slice(1); }
  if(/^\+/.test(s)) s = s.slice(1);
  s = s.replace(/[\s\u00a0']/g, '').replace(/^(n\$|nad|r)/i, '');
  if(!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
  var lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if(lc >= 0 && ld >= 0){
    if(lc > ld) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  } else if(lc >= 0){
    var tail = s.length - lc - 1, commas = s.split(',').length - 1;
    if(commas === 1 && tail !== 3) s = s.replace(',', '.'); else s = s.replace(/,/g, '');
  } else if(ld >= 0 && s.split('.').length > 2){ s = s.replace(/\./g, ''); }
  var parts = s.split('.');
  var whole = parts[0] || '0', frac = (parts[1] || '').slice(0, 3);
  var c = parseInt(whole, 10) * 100 + Math.round(parseFloat('0.' + (frac || '0')) * 100);
  if(!isFinite(c)) return NaN;
  return neg ? -c : c;
}
function fmt(c, opts){
  opts = opts || {};
  if(!isInt(c)) c = 0;
  var neg = c < 0, a = Math.abs(c);
  var w = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  var s = w + '.' + pad(a % 100, 2);
  if(opts.cur) s = opts.cur + ' ' + s;
  if(neg) s = opts.brackets ? '(' + s + ')' : '-' + s;
  return s;
}
/** VAT inside a VAT inclusive amount, and VAT on top of an exclusive amount, rounded to the cent. Rate in percent (15). */
function vatOn(net, rate){ return Math.round(net * Math.round(rate * 100) / 10000); }
function vatIn(gross, rate){ var bp = Math.round(rate * 100); return Math.round(gross * bp / (10000 + bp)); }

/* ---------------- SHA-256 (for the audit chain) ---------------- */
var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function utf8(s){
  var out = [];
  for(var i = 0; i < s.length; i++){
    var c = s.charCodeAt(i);
    if(c >= 0xd800 && c < 0xdc00 && i + 1 < s.length){ var c2 = s.charCodeAt(i + 1); if(c2 >= 0xdc00 && c2 < 0xe000){ c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00); i++; } }
    if(c < 0x80) out.push(c);
    else if(c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if(c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}
function sha256(str){
  var b = utf8(String(str)), l = b.length * 8;
  b.push(0x80); while(b.length % 64 !== 56) b.push(0);
  var hi = Math.floor(l / 4294967296);
  b.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (l >>> 24) & 255, (l >>> 16) & 255, (l >>> 8) & 255, l & 255);
  var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], W = new Array(64);
  for(var o = 0; o < b.length; o += 64){
    for(var t = 0; t < 16; t++) W[t] = (b[o + 4 * t] << 24) | (b[o + 4 * t + 1] << 16) | (b[o + 4 * t + 2] << 8) | b[o + 4 * t + 3];
    for(t = 16; t < 64; t++){
      var x = W[t - 15], y = W[t - 2];
      var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
    }
    var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for(t = 0; t < 64; t++){
      var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      var ch = (e & f) ^ (~e & g);
      var t1 = (h + S1 + ch + K[t] + W[t]) | 0;
      var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      var mj = (a & bb) ^ (a & c) ^ (bb & c);
      var t2 = (S0 + mj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(function(v){ return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
}
/** JSON with sorted keys, so the same record always gives the same hash. */
function canon(v){
  if(v === null || typeof v !== 'object') return JSON.stringify(v);
  if(Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(function(k){ return v[k] !== undefined; }).map(function(k){ return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
}

/* ---------------- chart of accounts ---------------- */
var TYPES = {
  asset:     { name:'Assets',          side:'dr', bs:true,  order:1 },
  liability: { name:'Liabilities',     side:'cr', bs:true,  order:2 },
  equity:    { name:'Equity',          side:'cr', bs:true,  order:3 },
  income:    { name:'Income',          side:'cr', bs:false, order:4 },
  cos:       { name:'Cost of sales',   side:'dr', bs:false, order:5 },
  expense:   { name:'Expenses',        side:'dr', bs:false, order:6 }
};
/* role marks the accounts the books post to by themselves */
var CHART = [
  ['1000','Bank: cheque account','asset',{ bank:true, role:'bank' }],
  ['1010','Bank: savings account','asset',{ bank:true }],
  ['1050','Petty cash','asset',{ bank:true, cash:true }],
  ['1100','Debtors control (customers)','asset',{ role:'ar', control:true }],
  ['1200','Inventory','asset',{}],
  ['1300','Prepayments and deposits','asset',{}],
  ['1500','Equipment and furniture','asset',{}],
  ['1510','Equipment: accumulated depreciation','asset',{}],
  ['1520','Motor vehicles','asset',{}],
  ['1530','Motor vehicles: accumulated depreciation','asset',{}],
  ['1600','Loans to members','asset',{}],
  ['2000','Creditors control (suppliers)','liability',{ role:'ap', control:true }],
  ['2100','Accrued expenses','liability',{}],
  ['2200','VAT control','liability',{ role:'vat', control:true }],
  ['2300','PAYE payable','liability',{}],
  ['2310','Social Security payable','liability',{}],
  ['2400','Loans from members','liability',{}],
  ['2500','Bank loan','liability',{}],
  ['2900','Suspense','liability',{ role:'suspense' }],
  ['3000','Members\' contribution','equity',{}],
  ['3100','Retained earnings','equity',{ role:'retained' }],
  ['3200','Members\' drawings','equity',{}],
  ['3900','Opening balance clearing','equity',{ role:'opening' }],
  ['4000','Sales','income',{ role:'sales' }],
  ['4100','Services income','income',{}],
  ['4500','Interest received','income',{}],
  ['4900','Other income','income',{}],
  ['5000','Cost of sales','cos',{}],
  ['5100','Purchases','cos',{ role:'purchases' }],
  ['6000','Accounting and audit fees','expense',{}],
  ['6010','Advertising and marketing','expense',{}],
  ['6020','Bank charges','expense',{ role:'bankfees' }],
  ['6030','Cleaning','expense',{}],
  ['6040','Computer and software','expense',{}],
  ['6050','Depreciation','expense',{}],
  ['6060','Electricity and water','expense',{}],
  ['6070','Insurance','expense',{}],
  ['6080','Interest paid','expense',{}],
  ['6090','Motor vehicle expenses','expense',{}],
  ['6100','Printing and stationery','expense',{}],
  ['6110','Rent','expense',{}],
  ['6120','Repairs and maintenance','expense',{}],
  ['6130','Salaries and wages','expense',{}],
  ['6140','Social Security contributions','expense',{}],
  ['6150','Telephone and internet','expense',{}],
  ['6160','Travel and accommodation','expense',{}],
  ['6170','Licences and fees','expense',{}],
  ['6180','Staff welfare','expense',{}],
  ['6190','General expenses','expense',{}],
  ['6200','Rounding differences','expense',{ role:'rounding' }]
];
var VAT_CODES = {
  S: { name:'Standard rate', rated:true },
  Z: { name:'Zero rated', rated:false },
  E: { name:'Exempt', rated:false },
  N: { name:'No VAT', rated:false }
};

/* ---------------- a company ---------------- */
function newCompany(o){
  o = o || {};
  var c = {
    id: o.id || uid('co'), name: String(o.name || 'New company').trim(), regNo: o.regNo || '', vatNumber: o.vatNumber || '', vatRate: o.vatRate == null ? 15 : +o.vatRate,
    tin: o.tin || '', address: o.address || '', email: o.email || '', phone: o.phone || '',
    fyStartMonth: o.fyStartMonth || 3, currency: o.currency || 'N$', lockDate: '', created: o.created || new Date().toISOString(),
    accounts: CHART.map(function(a){ return Object.assign({ code:a[0], name:a[1], type:a[2], active:true, system:true }, a[3]); }),
    contacts: [], docs: [], payments: [], journals: [], bankLines: [], statements: [], rules: [], learn: {}, recurring: [], audit: [],
    seq: { JNL:0, INV:0, CRN:0, BILL:0, SCN:0, RCT:0, PAY:0, BNK:0 }, schema: 1
  };
  logAudit(c, 'company.create', c.id, 'Company created: ' + c.name);
  return c;
}
function acct(c, code){ for(var i = 0; i < c.accounts.length; i++) if(c.accounts[i].code === code) return c.accounts[i]; return null; }
function roleAcct(c, role){ for(var i = 0; i < c.accounts.length; i++) if(c.accounts[i].role === role) return c.accounts[i].code; throw new Error('This company has no account for ' + role); }
function contact(c, id){ for(var i = 0; i < c.contacts.length; i++) if(c.contacts[i].id === id) return c.contacts[i]; return null; }
function doc(c, id){ for(var i = 0; i < c.docs.length; i++) if(c.docs[i].id === id) return c.docs[i]; return null; }
function journal(c, id){ for(var i = 0; i < c.journals.length; i++) if(c.journals[i].id === id) return c.journals[i]; return null; }
function vatOnFor(c){ return !!String(c.vatNumber || '').trim(); }
function nextNo(c, kind){ c.seq[kind] = (c.seq[kind] || 0) + 1; return kind + '-' + pad(c.seq[kind], 4); }
/* the next number, used only once the entry is really posted, so a refused entry leaves no gap in the numbering */
function peekNo(c, kind){ return kind + '-' + pad((c.seq[kind] || 0) + 1, 4); }

function addAccount(c, a){
  var code = String(a.code || '').trim(), name = String(a.name || '').trim();
  if(!/^\d{3,6}$/.test(code)) throw new Error('An account code is 3 to 6 digits.');
  if(acct(c, code)) throw new Error('Account ' + code + ' already exists.');
  if(!name) throw new Error('Give the account a name.');
  if(!TYPES[a.type]) throw new Error('Choose what kind of account it is.');
  var n = { code:code, name:name, type:a.type, active:true, system:false };
  if(a.bank && a.type === 'asset') n.bank = true;
  c.accounts.push(n); c.accounts.sort(function(x, y){ return x.code < y.code ? -1 : 1; });
  logAudit(c, 'account.add', code, 'Account added: ' + code + ' ' + name);
  return n;
}
function renameAccount(c, code, name){
  var a = acct(c, code); if(!a) throw new Error('No account ' + code);
  name = String(name || '').trim(); if(!name) throw new Error('Give the account a name.');
  var old = a.name; a.name = name;
  logAudit(c, 'account.rename', code, 'Account ' + code + ' renamed from "' + old + '" to "' + name + '"');
}
function setAccountActive(c, code, on){
  var a = acct(c, code); if(!a) throw new Error('No account ' + code);
  if(!on && a.role) throw new Error('The books need this account, so it stays active.');
  if(!on && balance(c, code) !== 0) throw new Error('This account still has a balance, so it stays active.');
  a.active = !!on; logAudit(c, 'account.' + (on ? 'on' : 'off'), code, 'Account ' + code + (on ? ' switched on' : ' switched off'));
}

function addContact(c, o){
  var name = String(o.name || '').trim(); if(!name) throw new Error('Give the customer or supplier a name.');
  if(o.kind !== 'customer' && o.kind !== 'supplier') throw new Error('Choose customer or supplier.');
  var dup = c.contacts.filter(function(x){ return x.kind === o.kind && x.name.toLowerCase() === name.toLowerCase(); })[0];
  if(dup) throw new Error('There is already a ' + o.kind + ' called ' + dup.name + '.');
  var n = { id: o.id || uid('ct'), kind:o.kind, name:name, email:o.email || '', phone:o.phone || '', vatNumber:o.vatNumber || '', address:o.address || '', terms: o.terms == null ? 30 : +o.terms, account: o.account || '' };
  c.contacts.push(n); logAudit(c, 'contact.add', n.id, (o.kind === 'customer' ? 'Customer' : 'Supplier') + ' added: ' + name);
  return n;
}
function updateContact(c, id, o){
  var x = contact(c, id); if(!x) throw new Error('Not found');
  ['name','email','phone','vatNumber','address','account'].forEach(function(k){ if(o[k] != null) x[k] = String(o[k]).trim(); });
  if(o.terms != null) x.terms = +o.terms || 0;
  if(!x.name) throw new Error('Give the customer or supplier a name.');
  logAudit(c, 'contact.edit', id, 'Details changed: ' + x.name);
}

/* ---------------- audit chain ---------------- */
function logAudit(c, action, ref, text, data){
  var prev = c.audit.length ? c.audit[c.audit.length - 1].hash : 'start';
  var e = { seq: c.audit.length + 1, at: new Date().toISOString(), action: action, ref: ref || '', text: text || '' };
  if(data) e.data = data;
  e.prev = prev; e.hash = sha256(prev + '|' + canon({ seq:e.seq, at:e.at, action:e.action, ref:e.ref, text:e.text, data:e.data }));
  c.audit.push(e); return e;
}
function journalHash(j){ return sha256(canon({ id:j.id, no:j.no, date:j.date, lines:j.lines.map(function(l){ return { a:l.account, d:l.dr, c:l.cr, ct:l.contactId || '', t:l.tax || '' }; }) })); }
function verifyAudit(c){
  var prev = 'start', bad = [];
  c.audit.forEach(function(e, i){
    var h = sha256(prev + '|' + canon({ seq:e.seq, at:e.at, action:e.action, ref:e.ref, text:e.text, data:e.data }));
    if(e.prev !== prev || e.hash !== h || e.seq !== i + 1) bad.push(e.seq);
    prev = e.hash;
  });
  return bad;
}

/* ---------------- journals ---------------- */
/** Checks a journal before it is saved. Returns a list of problems in plain words (empty means it may be posted). */
function journalProblems(c, j){
  var p = [], dr = 0, cr = 0, ar = roleAcct(c, 'ar'), ap = roleAcct(c, 'ap');
  if(!validDate(j.date)) p.push('The date is not a real date.');
  if(c.lockDate && j.date <= c.lockDate) p.push('The books are locked up to ' + c.lockDate + '. Use a date after that, or unlock the month first.');
  if(!j.lines || j.lines.length < 2) p.push('A journal needs at least two lines.');
  (j.lines || []).forEach(function(l, i){
    var a = acct(c, l.account), n = 'Line ' + (i + 1);
    if(!a) p.push(n + ': choose an account.');
    else if(!a.active) p.push(n + ': account ' + a.code + ' is switched off.');
    if(!isInt(l.dr) || !isInt(l.cr) || l.dr < 0 || l.cr < 0) p.push(n + ': amounts must be whole cents, not below zero.');
    else if(l.dr > 0 && l.cr > 0) p.push(n + ': a line is either a debit or a credit, not both.');
    else if(l.dr === 0 && l.cr === 0) p.push(n + ': the amount is zero.');
    if(a && (l.account === ar || l.account === ap) && !l.contactId) p.push(n + ': ' + a.name + ' needs a ' + (l.account === ar ? 'customer' : 'supplier') + ' on the line.');
    if(l.contactId){ var ct = contact(c, l.contactId); if(!ct) p.push(n + ': the customer or supplier no longer exists.'); }
    dr += l.dr || 0; cr += l.cr || 0;
  });
  if(isInt(dr) && isInt(cr) && dr !== cr) p.push('Debits (' + fmt(dr) + ') and credits (' + fmt(cr) + ') differ by ' + fmt(Math.abs(dr - cr)) + '. A journal must balance to the cent.');
  return p;
}
/** Posts a balanced journal. Throws with the reasons when it is not right. */
function post(c, j, opts){
  opts = opts || {};
  var lines = (j.lines || []).map(function(l){
    var o = { account:String(l.account), dr: l.dr || 0, cr: l.cr || 0 };
    if(l.contactId) o.contactId = l.contactId; if(l.tax) o.tax = l.tax; if(l.memo) o.memo = String(l.memo);
    return o;
  }).filter(function(l){ return l.dr !== 0 || l.cr !== 0; });
  var n = { id: uid('j'), no: '', date: j.date, kind: j.kind || 'JNL', ref: j.ref || '', memo: String(j.memo || '').trim(), lines: lines, source: j.source || null, created: new Date().toISOString() };
  var p = journalProblems(c, n);
  if(p.length){ var e = new Error(p.join(' ')); e.problems = p; throw e; }
  n.no = nextNo(c, 'JNL');
  n.hash = journalHash(n);
  c.journals.push(n);
  var tot = n.lines.reduce(function(s, l){ return s + l.dr; }, 0);
  logAudit(c, 'journal.post', n.id, n.no + ' posted ' + n.date + ' for ' + fmt(tot) + (n.memo ? ': ' + n.memo : ''), { no:n.no, hash:n.hash });
  return n;
}
/** A posted journal is never changed. To undo it, a reversing journal is posted. */
function reverse(c, jid, date, why){
  var j = journal(c, jid); if(!j) throw new Error('Journal not found.');
  if(j.reversedBy) throw new Error(j.no + ' was already reversed.');
  if(j.reversalOf) throw new Error(j.no + ' is itself a reversal.');
  var r = post(c, { date: date || j.date, kind:'REV', ref:j.no, memo:'Reversal of ' + j.no + (why ? ': ' + why : ''), source:{ type:'reversal', id:j.id },
    lines: j.lines.map(function(l){ var o = { account:l.account, dr:l.cr, cr:l.dr }; if(l.contactId) o.contactId = l.contactId; if(l.tax) o.tax = { code:l.tax.code, net:-l.tax.net, side:l.tax.side }; return o; }) });
  r.reversalOf = j.id; j.reversedBy = r.id;
  logAudit(c, 'journal.reverse', j.id, j.no + ' reversed by ' + r.no + (why ? ': ' + why : ''));
  return r;
}
function manualJournal(c, o){
  var lines = (o.lines || []).map(function(l){
    var dr = typeof l.dr === 'number' ? l.dr : (l.dr ? toCents(l.dr) : 0), cr = typeof l.cr === 'number' ? l.cr : (l.cr ? toCents(l.cr) : 0);
    if(isNaN(dr) || isNaN(cr)) throw new Error('An amount on the journal is not a number.');
    return { account:l.account, dr:dr, cr:cr, contactId:l.contactId || undefined, memo:l.memo };
  }).filter(function(l){ return l.account && (l.dr || l.cr); });
  return post(c, { date:o.date, kind:'JNL', ref:o.ref || '', memo:o.memo || '', lines:lines, source:{ type:'manual' } });
}
/** Opening balances: account balances on the day the books start. Anything that does not balance goes to Opening balance clearing. */
function openingBalances(c, o){
  var lines = [], ob = roleAcct(c, 'opening');
  (o.accounts || []).forEach(function(x){
    var v = typeof x.amount === 'number' ? x.amount : toCents(x.amount); if(isNaN(v)) throw new Error('Opening balance for ' + x.account + ' is not a number.');
    if(!v) return;
    var a = acct(c, x.account); if(!a) throw new Error('No account ' + x.account);
    if(a.role === 'ar' || a.role === 'ap') throw new Error('Enter customer and supplier balances one by one under each customer or supplier.');
    /* positive means the account's usual side */
    var drSide = TYPES[a.type].side === 'dr';
    if((v > 0) === drSide) lines.push({ account:a.code, dr:Math.abs(v), cr:0 }); else lines.push({ account:a.code, dr:0, cr:Math.abs(v) });
  });
  (o.contacts || []).forEach(function(x){
    var v = typeof x.amount === 'number' ? x.amount : toCents(x.amount); if(isNaN(v)) throw new Error('Opening balance is not a number.');
    if(!v) return;
    var ct = contact(c, x.contactId); if(!ct) throw new Error('Customer or supplier not found.');
    var code = roleAcct(c, ct.kind === 'customer' ? 'ar' : 'ap');
    var drSide = ct.kind === 'customer';
    lines.push((v > 0) === drSide ? { account:code, dr:Math.abs(v), cr:0, contactId:ct.id } : { account:code, dr:0, cr:Math.abs(v), contactId:ct.id });
    /* also a document, so the balance shows in the age analysis and can be paid off */
    c.docs.push({ id:uid('d'), type: ct.kind === 'customer' ? (v > 0 ? 'invoice' : 'credit') : (v > 0 ? 'bill' : 'supcredit'), opening:true, number:'OPEN-' + ct.name.slice(0, 12), contactId:ct.id, date:o.date, due:o.date, ref:'Opening balance', lines:[], status:'pending', totals:{ net:Math.abs(v), vat:0, gross:Math.abs(v) } });
  });
  var dr = 0, cr = 0; lines.forEach(function(l){ dr += l.dr; cr += l.cr; });
  if(dr > cr) lines.push({ account:ob, dr:0, cr:dr - cr }); else if(cr > dr) lines.push({ account:ob, dr:cr - dr, cr:0 });
  var pend = c.docs.filter(function(d){ return d.status === 'pending'; });
  if(lines.length < 2){ c.docs = c.docs.filter(function(d){ return d.status !== 'pending'; }); throw new Error('Enter at least one opening balance.'); }
  try {
    var j = post(c, { date:o.date, kind:'OPEN', ref:'OPENING', memo:'Opening balances', lines:lines, source:{ type:'opening' } });
  } catch(e){ c.docs = c.docs.filter(function(d){ return d.status !== 'pending'; }); throw e; }
  pend.forEach(function(d){ d.status = 'posted'; d.journalId = j.id; });
  c.booksStart = c.booksStart && c.booksStart < o.date ? c.booksStart : o.date;
  return j;
}

/* ---------------- sales and purchase documents ---------------- */
var DOC_KINDS = {
  invoice:   { label:'Invoice', prefix:'INV', party:'customer', sign:1 },
  credit:    { label:'Credit note', prefix:'CRN', party:'customer', sign:-1 },
  bill:      { label:'Supplier bill', prefix:'BILL', party:'supplier', sign:1 },
  supcredit: { label:'Supplier credit note', prefix:'SCN', party:'supplier', sign:-1 }
};
/** Works out each line's amount and VAT, rounding per line, so the total always equals the sum of the lines. */
function docTotals(c, d){
  var registered = vatOnFor(c), net = 0, vat = 0, lines = [];
  (d.lines || []).forEach(function(l){
    var qty = Number(l.qty == null || l.qty === '' ? 1 : l.qty), price = typeof l.price === 'number' ? l.price : toCents(l.price);
    if(!isFinite(qty) || isNaN(price)) throw new Error('A line has a quantity or price that is not a number.');
    var amt = Math.round(qty * price), code = registered ? (l.vat || "S") : "N", v = 0, n;
    if(code === 'S'){ if(d.inclusive){ v = vatIn(amt, c.vatRate); n = amt - v; } else { n = amt; v = vatOn(n, c.vatRate); } }
    else n = amt;
    net += n; vat += v; lines.push({ net:n, vat:v, code:code });
  });
  return { net:net, vat:vat, gross:net + vat, lines:lines };
}
function saveDoc(c, o){
  var k = DOC_KINDS[o.type]; if(!k) throw new Error('Unknown document type');
  var d = o.id ? doc(c, o.id) : null;
  if(d && d.status !== 'draft') throw new Error('This ' + k.label.toLowerCase() + ' is posted, so it cannot be edited. Void it or put a credit note against it.');
  var ct = contact(c, o.contactId);
  if(!ct || ct.kind !== k.party) throw new Error('Choose the ' + k.party + '.');
  if(!validDate(o.date)) throw new Error('Enter the date.');
  var lines = (o.lines || []).filter(function(l){ return String(l.desc || '').trim() || l.price; }).map(function(l){
    return { desc:String(l.desc || '').trim(), qty: l.qty === '' || l.qty == null ? 1 : Number(l.qty), price: typeof l.price === 'number' ? l.price : toCents(l.price), account:String(l.account || ''), vat: l.vat || 'S' };
  });
  if(!lines.length) throw new Error('Add at least one line.');
  lines.forEach(function(l, i){
    if(isNaN(l.price) || !isFinite(l.qty)) throw new Error('Line ' + (i + 1) + ': the quantity or price is not a number.');
    var a = acct(c, l.account); if(!a) throw new Error('Line ' + (i + 1) + ': choose an account.');
    if(a.control || a.bank) throw new Error('Line ' + (i + 1) + ': ' + a.name + ' cannot be used on a ' + k.label.toLowerCase() + '.');
    if(!VAT_CODES[l.vat]) l.vat = 'S';
  });
  if(!d){ d = { id:uid('d'), type:o.type, status:'draft', created:new Date().toISOString() }; c.docs.push(d); }
  d.contactId = ct.id; d.date = o.date; d.due = validDate(o.due) ? o.due : addDays(o.date, ct.terms || 0);
  d.ref = String(o.ref || '').trim(); d.notes = String(o.notes || '').trim(); d.inclusive = !!o.inclusive; d.lines = lines;
  d.totals = docTotals(c, d);
  if(d.totals.gross <= 0) throw new Error('The total must be more than zero.');
  return d;
}
function postDoc(c, id){
  var d = doc(c, id); if(!d) throw new Error('Not found'); if(d.status !== 'draft') throw new Error('Already posted.');
  var k = DOC_KINDS[d.type], ct = contact(c, d.contactId), t = docTotals(c, d);
  var sales = k.party === 'customer', normal = k.sign > 0;
  var ctl = roleAcct(c, sales ? 'ar' : 'ap'), vatA = roleAcct(c, 'vat');
  /* sales invoice: Dr debtors, Cr income, Cr VAT. Purchase bill: Dr expense, Dr VAT, Cr creditors. Credit notes are the mirror image. */
  var revDr = sales ? !normal : normal, lines = [];
  d.lines.forEach(function(l, i){
    var x = t.lines[i]; if(!x.net && !x.vat) return;
    var tax = { code:x.code, net:x.net * (normal ? 1 : -1), side: sales ? 'out' : 'in' };
    lines.push(revDr ? { account:l.account, dr:x.net, cr:0, tax:tax, memo:l.desc } : { account:l.account, dr:0, cr:x.net, tax:tax, memo:l.desc });
  });
  if(t.vat) lines.push(revDr ? { account:vatA, dr:t.vat, cr:0 } : { account:vatA, dr:0, cr:t.vat });
  lines.push(revDr ? { account:ctl, dr:0, cr:t.gross, contactId:ct.id } : { account:ctl, dr:t.gross, cr:0, contactId:ct.id });
  /* a line with a negative amount (a discount line) goes to the other side */
  lines = lines.map(function(l){ if(l.dr < 0){ return Object.assign({}, l, { dr:0, cr:-l.dr }); } if(l.cr < 0){ return Object.assign({}, l, { cr:0, dr:-l.cr }); } return l; });
  var number = d.number || peekNo(c, k.prefix);
  var j = post(c, { date:d.date, kind:k.prefix, ref:number + (d.ref ? ' / ' + d.ref : ''), memo:k.label + ' ' + number + ' ' + ct.name, lines:lines, source:{ type:'doc', id:d.id } });
  if(!d.number) nextNo(c, k.prefix);
  d.number = number; d.status = 'posted'; d.journalId = j.id; d.totals = t; d.posted = new Date().toISOString();
  logAudit(c, 'doc.post', d.id, k.label + ' ' + number + ' to ' + ct.name + ' for ' + fmt(t.gross));
  return d;
}
function deleteDraft(c, id){
  var d = doc(c, id); if(!d) return; if(d.status !== 'draft') throw new Error('Only drafts can be deleted.');
  c.docs = c.docs.filter(function(x){ return x.id !== id; });
}
/** Voids a posted document that has nothing paid against it: its journal is reversed, the record stays. */
function voidDoc(c, id, why){
  var d = doc(c, id); if(!d || d.status !== 'posted') throw new Error('Only a posted document can be voided.');
  if(allocatedTo(c, id) !== 0) throw new Error('Money is already allocated to ' + d.number + '. Remove the payment first, or use a credit note.');
  var r = reverse(c, d.journalId, d.date > (c.lockDate || '') ? d.date : addDays(c.lockDate, 1), why || 'voided');
  d.status = 'void'; d.voidJournalId = r.id;
  logAudit(c, 'doc.void', d.id, DOC_KINDS[d.type].label + ' ' + d.number + ' voided' + (why ? ': ' + why : ''));
}
function allocatedTo(c, docId){
  var s = 0;
  c.payments.forEach(function(p){ if(p.status === 'void') return; (p.allocations || []).forEach(function(a){ if(a.docId === docId) s += a.amount; }); });
  return s;
}
function outstanding(c, d){ if(d.status !== 'posted') return 0; return d.totals.gross - allocatedTo(c, d.id); }
function openDocs(c, contactId, types){
  return c.docs.filter(function(d){ return d.status === 'posted' && (!contactId || d.contactId === contactId) && (!types || types.indexOf(d.type) >= 0) && outstanding(c, d) !== 0; })
    .sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
}

/* ---------------- money in and out ---------------- */
/** A receipt from a customer or a payment to a supplier, through a bank or cash account, allocated to documents.
    Money not allocated stays on the customer's or supplier's account as a credit, so nothing is lost. */
function recordPayment(c, o){
  var isR = o.type === 'receipt'; if(!isR && o.type !== 'payment') throw new Error('Unknown payment type');
  var ct = contact(c, o.contactId); if(!ct || ct.kind !== (isR ? 'customer' : 'supplier')) throw new Error('Choose the ' + (isR ? 'customer' : 'supplier') + '.');
  var bank = acct(c, o.bank); if(!bank || !bank.bank) throw new Error('Choose the bank or cash account.');
  var amt = typeof o.amount === 'number' ? o.amount : toCents(o.amount);
  if(!isInt(amt) || amt <= 0) throw new Error('Enter the amount, more than zero.');
  var allocs = (o.allocations || []).map(function(a){ return { docId:a.docId, amount: typeof a.amount === 'number' ? a.amount : toCents(a.amount) }; }).filter(function(a){ return a.amount; });
  var sum = 0;
  allocs.forEach(function(a){
    var d = doc(c, a.docId);
    if(!d || d.contactId !== ct.id || d.status !== 'posted') throw new Error('An allocation points to a document of someone else, or one that is not posted.');
    if(!isInt(a.amount) || a.amount <= 0) throw new Error('Allocations must be more than zero.');
    if(DOC_KINDS[d.type].sign < 0) throw new Error('Allocate credit notes with "Apply credit", not with a payment.');
    if(a.amount > outstanding(c, d)) throw new Error(d.number + ' only has ' + fmt(outstanding(c, d)) + ' left to pay.');
    sum += a.amount;
  });
  if(sum > amt) throw new Error('You allocated ' + fmt(sum) + ' but the ' + (isR ? 'receipt' : 'payment') + ' is ' + fmt(amt) + '.');
  var ctl = roleAcct(c, isR ? 'ar' : 'ap');
  var no = peekNo(c, isR ? 'RCT' : 'PAY');
  var lines = isR ? [{ account:bank.code, dr:amt, cr:0 }, { account:ctl, dr:0, cr:amt, contactId:ct.id }]
                  : [{ account:ctl, dr:amt, cr:0, contactId:ct.id }, { account:bank.code, dr:0, cr:amt }];
  var p = { id:uid('p'), type:o.type, number:no, contactId:ct.id, bank:bank.code, date:o.date, amount:amt, ref:String(o.ref || '').trim(), allocations:allocs, status:'posted' };
  var j = post(c, { date:o.date, kind:isR ? 'RCT' : 'PAY', ref:no + (p.ref ? ' / ' + p.ref : ''), memo:(isR ? 'Receipt from ' : 'Payment to ') + ct.name, lines:lines, source:{ type:'payment', id:p.id } });
  nextNo(c, isR ? 'RCT' : 'PAY'); p.journalId = j.id; c.payments.push(p);
  if(o.stmtLineId) matchLine(c, o.stmtLineId, j.id);
  logAudit(c, 'payment.post', p.id, (isR ? 'Receipt ' : 'Payment ') + no + ' ' + ct.name + ' ' + fmt(amt));
  return p;
}
/** Allocates money already received or paid (left on account) to a document. */
function allocate(c, paymentId, docId, amount){
  var p = c.payments.filter(function(x){ return x.id === paymentId; })[0]; if(!p || p.status === 'void') throw new Error('Payment not found.');
  var d = doc(c, docId); if(!d || d.contactId !== p.contactId || d.status !== 'posted') throw new Error('That document is not for the same customer or supplier.');
  amount = typeof amount === 'number' ? amount : toCents(amount);
  var free = p.amount - p.allocations.reduce(function(s, a){ return s + a.amount; }, 0);
  if(!isInt(amount) || amount <= 0 || amount > free || amount > outstanding(c, d)) throw new Error('You can allocate at most ' + fmt(Math.min(free, outstanding(c, d))) + '.');
  p.allocations.push({ docId:docId, amount:amount });
  logAudit(c, 'payment.allocate', p.id, p.number + ' allocated ' + fmt(amount) + ' to ' + d.number);
}
/** Applies a posted credit note against an invoice (or a supplier credit against a bill). No journal is needed, both sit on the same control account. */
function applyCredit(c, creditId, docId, amount){
  var cr = doc(c, creditId), d = doc(c, docId);
  if(!cr || !d || cr.contactId !== d.contactId || DOC_KINDS[cr.type].sign > 0 || DOC_KINDS[d.type].sign < 0) throw new Error('Choose a credit note and a document of the same customer or supplier.');
  amount = typeof amount === 'number' ? amount : toCents(amount);
  var free = cr.totals.gross - allocatedTo(c, cr.id);
  if(!isInt(amount) || amount <= 0 || amount > free || amount > outstanding(c, d)) throw new Error('You can apply at most ' + fmt(Math.min(free, outstanding(c, d))) + '.');
  /* a zero cash "payment" pairs the credit with the document so both show as settled */
  var p = { id:uid('p'), type:'apply', number:'APPLY', contactId:d.contactId, bank:'', date:d.date > cr.date ? d.date : cr.date, amount:0, ref:cr.number + ' to ' + d.number,
    allocations:[{ docId:d.id, amount:amount }, { docId:cr.id, amount:amount }], status:'posted' };
  c.payments.push(p);
  logAudit(c, 'credit.apply', cr.id, cr.number + ' applied to ' + d.number + ' for ' + fmt(amount));
}
/** Money in or out of the bank straight to an account (bank fees, rent, interest), with VAT worked out when the company is registered. */
function bankEntry(c, o){
  var bank = acct(c, o.bank); if(!bank || !bank.bank) throw new Error('Choose the bank or cash account.');
  var amt = typeof o.amount === 'number' ? o.amount : toCents(o.amount);
  if(!isInt(amt) || amt === 0) throw new Error('Enter the amount.');
  var a = acct(c, o.account); if(!a) throw new Error('Choose what the money is for.');
  if(a.code === bank.code) throw new Error('Choose an account other than the bank itself.');
  if(a.role === 'ar' || a.role === 'ap') throw new Error('For customers and suppliers, record a receipt or payment instead.');
  var code = vatOnFor(c) ? (o.vat || 'N') : 'N', gross = Math.abs(amt), v = code === 'S' ? vatIn(gross, c.vatRate) : 0, net = gross - v, into = amt > 0;
  var vatA = roleAcct(c, 'vat'), lines;
  var tax = { code:code, net: net, side: into ? 'out' : 'in' };
  if(into) lines = [{ account:bank.code, dr:gross, cr:0 }, { account:a.code, dr:0, cr:net, tax:tax }].concat(v ? [{ account:vatA, dr:0, cr:v }] : []);
  else lines = [{ account:a.code, dr:net, cr:0, tax:tax }].concat(v ? [{ account:vatA, dr:v, cr:0 }] : []).concat([{ account:bank.code, dr:0, cr:gross }]);
  if(code === 'N' || !vatOnFor(c)) lines.forEach(function(l){ if(l.tax && code === 'N') delete l.tax; });
  var no = peekNo(c, 'BNK');
  var j = post(c, { date:o.date, kind:'BNK', ref:no + (o.ref ? ' / ' + o.ref : ''), memo:String(o.memo || '').trim() || a.name, lines:lines, source:{ type:'bank', stmtLineId:o.stmtLineId || null } });
  nextNo(c, 'BNK');
  if(o.stmtLineId) matchLine(c, o.stmtLineId, j.id);
  return j;
}
/** Moves money between two bank or cash accounts. */
function transfer(c, o){
  var f = acct(c, o.from), t = acct(c, o.to); if(!f || !t || !f.bank || !t.bank || f.code === t.code) throw new Error('Choose two different bank or cash accounts.');
  var amt = typeof o.amount === 'number' ? o.amount : toCents(o.amount); if(!isInt(amt) || amt <= 0) throw new Error('Enter the amount.');
  var j = post(c, { date:o.date, kind:'TRF', ref:o.ref || '', memo:'Transfer ' + f.name + ' to ' + t.name, lines:[{ account:t.code, dr:amt, cr:0 }, { account:f.code, dr:0, cr:amt }], source:{ type:'transfer' } });
  if(o.stmtLineId) matchLine(c, o.stmtLineId, j.id);
  return j;
}

/* ---------------- ledger and reports ---------------- */
function postedLines(c, opt){
  opt = opt || {}; var out = [];
  c.journals.forEach(function(j){
    if(opt.from && j.date < opt.from) return; if(opt.to && j.date > opt.to) return;
    j.lines.forEach(function(l){ if(!opt.account || l.account === opt.account) out.push({ j:j, l:l }); });
  });
  return out;
}
/** Balance as debits less credits, up to and including a date. */
function balance(c, code, to, from){
  var s = 0;
  c.journals.forEach(function(j){ if(to && j.date > to) return; if(from && j.date < from) return; j.lines.forEach(function(l){ if(l.account === code) s += l.dr - l.cr; }); });
  return s;
}
function fyStart(c, d){
  var y = +d.slice(0, 4), m = +d.slice(5, 7), s = c.fyStartMonth || 3;
  if(m < s) y--; return y + '-' + pad(s, 2) + '-01';
}
function fyEnd(c, d){ return addDays(addMonths(fyStart(c, d), 12, 1), -1); }
function trialBalance(c, to, from){
  var map = {};
  c.journals.forEach(function(j){ if(to && j.date > to) return; if(from && j.date < from) return; j.lines.forEach(function(l){ var m = map[l.account] || (map[l.account] = { dr:0, cr:0 }); m.dr += l.dr; m.cr += l.cr; }); });
  var rows = [], td = 0, tc = 0;
  c.accounts.forEach(function(a){
    var m = map[a.code]; if(!m) return; var b = m.dr - m.cr; if(b === 0 && !m.dr) return;
    var r = { code:a.code, name:a.name, type:a.type, dr: b > 0 ? b : 0, cr: b < 0 ? -b : 0 }; td += r.dr; tc += r.cr; rows.push(r);
  });
  Object.keys(map).forEach(function(k){ if(!acct(c, k)){ var b = map[k].dr - map[k].cr; rows.push({ code:k, name:'Unknown account', type:'asset', dr:b > 0 ? b : 0, cr:b < 0 ? -b : 0 }); td += b > 0 ? b : 0; tc += b < 0 ? -b : 0; } });
  return { rows:rows, dr:td, cr:tc, ok: td === tc, to:to || '', from:from || '' };
}
function sumType(c, types, from, to){
  var s = 0, set = {}; c.accounts.forEach(function(a){ if(types.indexOf(a.type) >= 0) set[a.code] = 1; });
  c.journals.forEach(function(j){ if(from && j.date < from) return; if(to && j.date > to) return; j.lines.forEach(function(l){ if(set[l.account]) s += l.dr - l.cr; }); });
  return s;
}
/** Income statement for a period. Figures are shown the usual way round (income and expenses as positive numbers). */
function incomeStatement(c, from, to){
  function group(type){
    var rows = [], tot = 0;
    c.accounts.forEach(function(a){ if(a.type !== type) return; var b = balance(c, a.code, to, from); if(!b) return; var v = TYPES[type].side === 'cr' ? -b : b; rows.push({ code:a.code, name:a.name, amount:v }); tot += v; });
    return { rows:rows, total:tot };
  }
  var inc = group('income'), cos = group('cos'), exp = group('expense');
  var gp = inc.total - cos.total, np = gp - exp.total;
  return { from:from, to:to, income:inc, cos:cos, gross:gp, expenses:exp, net:np };
}
/** Balance sheet on a date. Profit of earlier years shows as retained earnings, this year's profit on its own line. */
function balanceSheet(c, to){
  var fy = fyStart(c, to);
  function group(type){
    var rows = [], tot = 0;
    c.accounts.forEach(function(a){ if(a.type !== type) return; var b = balance(c, a.code, to); if(!b) return; var v = TYPES[type].side === 'cr' ? -b : b; rows.push({ code:a.code, name:a.name, amount:v }); tot += v; });
    return { rows:rows, total:tot };
  }
  var as = group('asset'), li = group('liability'), eq = group('equity');
  var plAll = -sumType(c, ['income','cos','expense'], null, to);
  var plBefore = -sumType(c, ['income','cos','expense'], null, addDays(fy, -1));
  var cur = plAll - plBefore;
  if(plBefore) eq.rows.push({ code:'', name:'Retained earnings from earlier years', amount:plBefore, auto:true });
  eq.rows.push({ code:'', name:'Profit for this year so far', amount:cur, auto:true });
  eq.total += plAll;
  return { to:to, fyStart:fy, assets:as, liabilities:li, equity:eq, check: as.total - li.total - eq.total, ok: as.total === li.total + eq.total };
}
function generalLedger(c, code, from, to){
  var open = from ? balance(c, code, addDays(from, -1)) : 0, run = open, rows = [];
  c.journals.slice().sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.no < b.no ? -1 : 1); }).forEach(function(j){
    if(from && j.date < from) return; if(to && j.date > to) return;
    j.lines.forEach(function(l){ if(l.account !== code) return; run += l.dr - l.cr; rows.push({ date:j.date, no:j.no, ref:j.ref, memo:l.memo || j.memo, contact: l.contactId ? (contact(c, l.contactId) || {}).name : '', dr:l.dr, cr:l.cr, balance:run, jid:j.id }); });
  });
  return { code:code, open:open, rows:rows, close:run };
}
/** What each customer (or supplier) owes, by age of the document. */
function aged(c, party, asOf){
  asOf = asOf || today();
  var byC = {}, types = party === 'customer' ? ['invoice','credit'] : ['bill','supcredit'];
  c.docs.forEach(function(d){
    if(d.status !== 'posted' || types.indexOf(d.type) < 0 || d.date > asOf) return;
    var paid = 0;
    c.payments.forEach(function(p){ if(p.status === 'void' || p.date > asOf) return; (p.allocations || []).forEach(function(a){ if(a.docId === d.id) paid += a.amount; }); });
    var left = (d.totals.gross - paid) * DOC_KINDS[d.type].sign; if(!left) return;
    var r = byC[d.contactId] || (byC[d.contactId] = { contactId:d.contactId, name:(contact(c, d.contactId) || {}).name, current:0, d30:0, d60:0, d90:0, unallocated:0, total:0 });
    var age = daysBetween(d.due || d.date, asOf);
    if(left < 0 || age <= 0) r.current += left; else if(age <= 30) r.d30 += left; else if(age <= 60) r.d60 += left; else r.d90 += left;
    r.total += left;
  });
  /* money received or paid and not yet allocated */
  c.payments.forEach(function(p){
    if(p.status === 'void' || p.type === 'apply' || p.date > asOf) return; var ct = contact(c, p.contactId); if(!ct || ct.kind !== party) return;
    var used = 0; (p.allocations || []).forEach(function(a){ var d = doc(c, a.docId); if(d && d.date <= asOf) used += a.amount; });
    var free = p.amount - used; if(!free) return;
    var r = byC[p.contactId] || (byC[p.contactId] = { contactId:p.contactId, name:ct.name, current:0, d30:0, d60:0, d90:0, unallocated:0, total:0 });
    r.unallocated -= free; r.total -= free;
  });
  var rows = Object.keys(byC).map(function(k){ return byC[k]; }).filter(function(r){ return r.total || r.current || r.d30 || r.d60 || r.d90 || r.unallocated; }).sort(function(a, b){ return a.name < b.name ? -1 : 1; });
  var tot = { current:0, d30:0, d60:0, d90:0, unallocated:0, total:0 };
  rows.forEach(function(r){ Object.keys(tot).forEach(function(k){ tot[k] += r[k]; }); });
  return { party:party, asOf:asOf, rows:rows, total:tot };
}
/** A customer's or supplier's balance straight from the ledger lines on the control account. Positive means they owe us (customer) or we owe them (supplier). */
function contactBalance(c, id, to){
  var ct = contact(c, id); if(!ct) return 0; var code = roleAcct(c, ct.kind === 'customer' ? 'ar' : 'ap'), s = 0;
  c.journals.forEach(function(j){ if(to && j.date > to) return; j.lines.forEach(function(l){ if(l.account === code && l.contactId === id) s += l.dr - l.cr; }); });
  return ct.kind === 'customer' ? s : -s;
}
function statementOf(c, id, from, to){
  var ct = contact(c, id); var code = roleAcct(c, ct.kind === 'customer' ? 'ar' : 'ap'), sign = ct.kind === 'customer' ? 1 : -1;
  var open = 0, rows = [], run;
  c.journals.slice().sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.no < b.no ? -1 : 1); }).forEach(function(j){
    j.lines.forEach(function(l){
      if(l.account !== code || l.contactId !== id) return; var v = (l.dr - l.cr) * sign;
      if(from && j.date < from){ open += v; return; } if(to && j.date > to) return;
      rows.push({ date:j.date, ref:j.ref, memo:j.memo, amount:v });
    });
  });
  run = open; rows.forEach(function(r){ run += r.amount; r.balance = run; });
  return { contact:ct, open:open, rows:rows, close:run };
}
/** VAT working figures for a period, from the VAT codes kept on each posted line. To be confirmed with NamRA before filing. */
function vatReport(c, from, to){
  var r = { from:from, to:to, salesS:0, salesZ:0, salesE:0, outVat:0, buyS:0, buyZ:0, buyE:0, inVat:0, sLinesOut:0, sLinesIn:0, paid:0 }, vatA = roleAcct(c, 'vat');
  c.journals.forEach(function(j){
    if(j.date < from || j.date > to) return;
    var mv = 0; j.lines.forEach(function(l){ if(l.account === vatA) mv += l.cr - l.dr; });
    /* VAT paid over to (or refunded by) NamRA settles the VAT account; it is not VAT on a sale or purchase */
    if(j.kind === 'VATPAY'){ r.paid -= mv; return; }
    var side = vatSide(j);
    j.lines.forEach(function(l){
      if(!l.tax || l.tax.code === 'N') return;
      if(l.tax.side === 'out'){ if(l.tax.code === 'S'){ r.salesS += l.tax.net; r.sLinesOut++; } else if(l.tax.code === 'Z') r.salesZ += l.tax.net; else r.salesE += l.tax.net; }
      else { if(l.tax.code === 'S'){ r.buyS += l.tax.net; r.sLinesIn++; } else if(l.tax.code === 'Z') r.buyZ += l.tax.net; else r.buyE += l.tax.net; }
    });
    if(!mv) return;
    if(side === 'out' || (!side && mv > 0)) r.outVat += mv; else r.inVat -= mv;
  });
  r.payable = r.outVat - r.inVat;
  r.expectedOut = vatOn(r.salesS, c.vatRate); r.expectedIn = vatOn(r.buyS, c.vatRate);
  return r;
}
function vatPayment(c, o){
  var bank = acct(c, o.bank); if(!bank || !bank.bank) throw new Error('Choose the bank account.');
  var amt = typeof o.amount === 'number' ? o.amount : toCents(o.amount); if(!isInt(amt) || amt === 0) throw new Error('Enter the amount.');
  var vatA = roleAcct(c, 'vat');
  var lines = amt > 0 ? [{ account:vatA, dr:amt, cr:0 }, { account:bank.code, dr:0, cr:amt }] : [{ account:bank.code, dr:-amt, cr:0 }, { account:vatA, dr:0, cr:-amt }];
  var j = post(c, { date:o.date, kind:'VATPAY', ref:o.ref || 'NamRA', memo: amt > 0 ? 'VAT paid to NamRA' : 'VAT refund from NamRA', lines:lines, source:{ type:'vatpay' } });
  if(o.stmtLineId) matchLine(c, o.stmtLineId, j.id);
  return j;
}

/* ---------------- bank statements ---------------- */
function parseCsv(text){
  text = String(text || '').replace(/^\ufeff/, '');
  var first = text.split(/\r?\n/).slice(0, 5).join('\n');
  var delim = [',', ';', '\t', '|'].map(function(d){ return [d, first.split(d).length]; }).sort(function(a, b){ return b[1] - a[1]; })[0][0];
  var rows = [], row = [], f = '', q = false;
  for(var i = 0; i < text.length; i++){
    var ch = text[i];
    if(q){ if(ch === '"'){ if(text[i + 1] === '"'){ f += '"'; i++; } else q = false; } else f += ch; continue; }
    if(ch === '"'){ q = true; continue; }
    if(ch === delim){ row.push(f); f = ''; continue; }
    if(ch === '\n' || ch === '\r'){ if(ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if(row.some(function(x){ return String(x).trim(); })) rows.push(row); row = []; continue; }
    f += ch;
  }
  row.push(f); if(row.some(function(x){ return String(x).trim(); })) rows.push(row);
  return rows.map(function(r){ return r.map(function(x){ return String(x).trim(); }); });
}
var MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, sept:9, oct:10, nov:11, dec:12 };
/** Reads a statement date. Namibian banks write day before month (31/12/2026). */
function parseDate(s){
  s = String(s || '').trim(); var m, y, mo, d;
  if((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))){ y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))){ y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))){ d = +m[1]; mo = +m[2]; y = +m[3]; }
  else if((m = s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,9})[\s\-,]*(\d{2,4})/))){ d = +m[1]; mo = MONTHS[m[2].slice(0, 4).toLowerCase()] || MONTHS[m[2].slice(0, 3).toLowerCase()]; y = +m[3]; }
  else if((m = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})/))){ mo = MONTHS[m[1].slice(0, 3).toLowerCase()]; d = +m[2]; y = +m[3]; }
  else return '';
  if(y < 100) y += 2000;
  var r = y + '-' + pad(mo || 0, 2) + '-' + pad(d || 0, 2);
  return validDate(r) ? r : '';
}
var HEAD = {
  date: /^(transaction |trans\.? |posting |post |value |txn )?date$|^datum$/i,
  desc: /desc|detail|narrat|particular|transaction$|reference|beskrywing|memo/i,
  amount: /^(amount|value|bedrag|amount \(n\$\)|amount \(nad\))$/i,
  debit: /^(debit|debits|withdrawal|withdrawals|money out|paid out|dr|debit amount|uitbetaling)$/i,
  credit: /^(credit|credits|deposit|deposits|money in|paid in|cr|credit amount|inbetaling)$/i,
  balance: /balance|saldo/i
};
/** Turns a CSV bank statement into lines: { date, desc, amount (cents, money in is positive), balance }. */
function readStatement(text, map){
  var rows = parseCsv(text); if(!rows.length) throw new Error('The file is empty.');
  var hi = -1, cols = {};
  if(map){ cols = map; hi = map.headerRow == null ? -1 : map.headerRow; }
  else {
    for(var i = 0; i < Math.min(rows.length, 15); i++){
      var r = rows[i], c2 = {};
      r.forEach(function(h, k){ Object.keys(HEAD).forEach(function(key){ if(c2[key] == null && HEAD[key].test(h)) c2[key] = k; }); });
      if(c2.date != null && (c2.amount != null || c2.debit != null || c2.credit != null)){ hi = i; cols = c2; break; }
    }
    if(hi < 0){
      /* no headings: work it out from what the columns hold */
      var sample = rows.slice(0, 20), n = Math.max.apply(null, sample.map(function(r){ return r.length; })), dc = -1, nums = [], txt = -1, best = 0;
      for(var k = 0; k < n; k++){
        var vals = sample.map(function(r){ return r[k] || ''; }).filter(Boolean);
        if(!vals.length) continue;
        if(dc < 0 && vals.filter(function(v){ return parseDate(v); }).length >= vals.length * 0.8) { dc = k; continue; }
        if(vals.filter(function(v){ return !isNaN(toCents(v)); }).length >= vals.length * 0.8) { nums.push(k); continue; }
        var len = vals.reduce(function(s, v){ return s + v.length; }, 0); if(len > best){ best = len; txt = k; }
      }
      if(dc < 0 || !nums.length) throw new Error('Could not find the date and amount columns in this file. Check that it is a CSV export of a bank statement.');
      cols = { date:dc, desc:txt };
      if(nums.length === 1) cols.amount = nums[0];
      else if(nums.length === 2){ cols.amount = nums[0]; cols.balance = nums[1]; }
      else { cols.debit = nums[0]; cols.credit = nums[1]; cols.balance = nums[2]; }
    }
  }
  var out = [], skipped = 0;
  rows.slice(hi + 1).forEach(function(r){
    var d = parseDate(r[cols.date]); if(!d){ skipped++; return; }
    var amt;
    if(cols.amount != null){ amt = toCents(r[cols.amount]); }
    else {
      var db = cols.debit != null && r[cols.debit] ? toCents(r[cols.debit]) : 0, cr = cols.credit != null && r[cols.credit] ? toCents(r[cols.credit]) : 0;
      if(isNaN(db)) db = 0; if(isNaN(cr)) cr = 0;
      amt = Math.abs(cr) - Math.abs(db);
    }
    if(isNaN(amt) || amt === 0){ skipped++; return; }
    var bal = cols.balance != null ? toCents(r[cols.balance]) : NaN;
    var desc = cols.desc != null ? r[cols.desc] : r.filter(function(x, i){ return i !== cols.date && isNaN(toCents(x)); }).join(' ');
    out.push({ date:d, desc:String(desc || '').replace(/\s+/g, ' ').trim(), amount:amt, balance: isNaN(bal) ? null : bal });
  });
  if(!out.length) throw new Error('No transactions were found in this file.');
  return { lines:out, skipped:skipped, cols:cols, headerRow:hi };
}
function lineKey(account, l, n){ return sha256([account, l.date, l.amount, l.desc.toLowerCase(), l.balance == null ? '' : l.balance, n || 0].join('|')).slice(0, 24); }
/** Adds statement lines to a bank account. A line that was already imported is skipped, so importing the same file twice does nothing. */
function importStatement(c, bankCode, parsed, opts){
  opts = opts || {};
  var bank = acct(c, bankCode); if(!bank || !bank.bank) throw new Error('Choose the bank account the statement is for.');
  var have = {}; c.bankLines.forEach(function(l){ if(l.account === bankCode) have[l.key] = 1; });
  var seen = {}, added = [], dup = 0;
  parsed.lines.forEach(function(l){
    var base = [l.date, l.amount, l.desc.toLowerCase(), l.balance].join('|'), n = seen[base] = (seen[base] || 0) + 1;
    var key = lineKey(bankCode, l, n);
    if(have[key]){ dup++; return; }
    var x = { id:uid('b'), key:key, account:bankCode, date:l.date, desc:l.desc, amount:l.amount, balance:l.balance, status:'new', imported:new Date().toISOString() };
    c.bankLines.push(x); added.push(x);
  });
  if(added.length){
    var dates = added.map(function(l){ return l.date; }).sort();
    var withBal = parsed.lines.filter(function(l){ return l.balance != null; });
    var st = { id:uid('s'), account:bankCode, imported:new Date().toISOString(), from:dates[0], to:dates[dates.length - 1], count:added.length, file:opts.file || '' };
    if(opts.closing != null && !isNaN(opts.closing)){ st.closing = opts.closing; st.closingDate = opts.closingDate || st.to; }
    else if(withBal.length){
      /* the balance after the last line of the latest day. Statements list newest first or last, so look at both ends */
      var lastDay = withBal.map(function(l){ return l.date; }).sort().pop();
      var onDay = withBal.filter(function(l){ return l.date === lastDay; });
      var ix = parsed.lines.indexOf(onDay[0]) < parsed.lines.indexOf(onDay[onDay.length - 1]) ? onDay[onDay.length - 1] : onDay[0];
      if(parsed.lines[0].date > parsed.lines[parsed.lines.length - 1].date) ix = onDay[0];
      st.closing = ix.balance; st.closingDate = lastDay;
    }
    c.statements.push(st);
  }
  logAudit(c, 'bank.import', bankCode, 'Statement imported for ' + bank.name + ': ' + added.length + ' new lines' + (dup ? ', ' + dup + ' already there' : ''));
  return { added:added, duplicates:dup };
}
function normDesc(s){
  return String(s || '').toLowerCase().replace(/\d+/g, ' ').replace(/[^a-z& ]+/g, ' ').replace(/\b(pos|purchase|payment|debit|credit|order|card|ref|eft|int|internet|trf|transfer|from|to|the)\b/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ');
}
function bankLine(c, id){ for(var i = 0; i < c.bankLines.length; i++) if(c.bankLines[i].id === id) return c.bankLines[i]; return null; }
/** Bank journal lines on a bank account that are not yet ticked against a statement line. */
function unclearedBook(c, bankCode){
  var cleared = {}; c.bankLines.forEach(function(l){ if(l.match && l.match.journalId) cleared[l.match.journalId + '|' + l.account] = 1; });
  var out = [];
  c.journals.forEach(function(j){
    /* the opening balance is where the bank statement starts, so it counts as already on the statement */
    if(j.kind === 'OPEN') return;
    var net = 0; j.lines.forEach(function(l){ if(l.account === bankCode) net += l.dr - l.cr; });
    if(net && !cleared[j.id + '|' + bankCode]) out.push({ journal:j, amount:net });
  });
  return out;
}
/** Suggestions for one statement line, best first: an entry already in the books, an open invoice or bill of the same amount, a rule, or what was chosen before for a similar line. */
function suggest(c, lineId){
  var L = bankLine(c, lineId); if(!L) return [];
  var s = [], desc = L.desc.toLowerCase();
  unclearedBook(c, L.account).forEach(function(u){
    if(u.amount !== L.amount) return; var gap = Math.abs(daysBetween(u.journal.date, L.date)); if(gap > 10) return;
    s.push({ kind:'book', score: 96 - gap, journalId:u.journal.id, text:'Already in the books: ' + u.journal.no + ' ' + u.journal.date + ' ' + u.journal.memo });
  });
  var types = L.amount > 0 ? ['invoice'] : ['bill'];
  c.docs.forEach(function(d){
    if(d.status !== 'posted' || types.indexOf(d.type) < 0) return;
    var left = outstanding(c, d); if(left !== Math.abs(L.amount)) return;
    var ct = contact(c, d.contactId) || {}, sc = 86;
    if(d.number && desc.indexOf(d.number.toLowerCase()) >= 0) sc += 8;
    if(d.ref && desc.indexOf(String(d.ref).toLowerCase()) >= 0) sc += 6;
    var nm = String(ct.name || '').toLowerCase().split(/\s+/)[0]; if(nm && nm.length > 2 && desc.indexOf(nm) >= 0) sc += 5;
    if(L.date < d.date) sc -= 20;
    s.push({ kind:'doc', score:Math.min(sc, 99), docId:d.id, contactId:d.contactId, text:(L.amount > 0 ? 'Payment of ' : 'Payment for ') + d.number + ' ' + ct.name });
  });
  c.rules.forEach(function(r){
    if(!r.contains || desc.indexOf(String(r.contains).toLowerCase()) < 0) return;
    if(r.direction === 'in' && L.amount < 0) return; if(r.direction === 'out' && L.amount > 0) return;
    var a = acct(c, r.account); if(!a) return;
    s.push({ kind:'rule', score:90, account:r.account, vat:r.vat || 'N', ruleId:r.id, text:'Rule "' + r.contains + '": ' + a.code + ' ' + a.name });
  });
  var k = normDesc(L.desc), le = k && c.learn[k];
  if(le && le[L.amount > 0 ? 'in' : 'out']){
    var x = le[L.amount > 0 ? 'in' : 'out'], a2 = acct(c, x.account);
    if(a2) s.push({ kind:'learned', score: 70 + Math.min(x.count, 10) * 2, account:x.account, vat:x.vat || 'N', text:'Like before (' + x.count + ' times): ' + a2.code + ' ' + a2.name });
  }
  s.sort(function(a, b){ return b.score - a.score; });
  return s;
}
function remember(c, L, account, vat){
  var k = normDesc(L.desc); if(!k) return;
  var e = c.learn[k] || (c.learn[k] = {}), side = L.amount > 0 ? 'in' : 'out';
  if(e[side] && e[side].account === account) e[side].count++; else e[side] = { account:account, vat:vat || 'N', count:1 };
}
function matchLine(c, lineId, journalId){
  var L = bankLine(c, lineId); if(!L) throw new Error('Statement line not found.');
  if(L.status === 'matched') throw new Error('This statement line is already matched.');
  var j = journal(c, journalId); if(!j) throw new Error('Journal not found.');
  var net = 0; j.lines.forEach(function(l){ if(l.account === L.account) net += l.dr - l.cr; });
  if(net !== L.amount) throw new Error('The amounts differ: statement ' + fmt(L.amount) + ', books ' + fmt(net) + '.');
  L.status = 'matched'; L.match = { journalId:j.id, at:new Date().toISOString() };
  return L;
}
/** Does what a suggestion says, for one statement line. */
function applySuggestion(c, lineId, sg){
  var L = bankLine(c, lineId); if(!L || L.status === 'matched') throw new Error('This line is already done.');
  if(sg.kind === 'book') return matchLine(c, lineId, sg.journalId);
  if(sg.kind === 'doc'){
    var d = doc(c, sg.docId);
    return recordPayment(c, { type: L.amount > 0 ? 'receipt' : 'payment', contactId:d.contactId, bank:L.account, date:L.date, amount:Math.abs(L.amount), ref:L.desc.slice(0, 60), allocations:[{ docId:d.id, amount:Math.abs(L.amount) }], stmtLineId:lineId });
  }
  if(sg.kind === 'rule' || sg.kind === 'learned' || sg.kind === 'account'){
    var j = bankEntry(c, { bank:L.account, date:L.date, amount:L.amount, account:sg.account, vat:sg.vat, memo:L.desc, stmtLineId:lineId });
    remember(c, L, sg.account, sg.vat);
    return j;
  }
  throw new Error('Unknown suggestion');
}
/** Matches every line whose best suggestion is sure: an entry already in the books, an invoice or bill with the same amount and nothing else close, or one of your rules.
    Lines that are only "like before" wait for you to confirm, unless opts.learned is true. */
function autoMatch(c, opts){
  opts = opts || {}; var done = 0, waiting = 0;
  c.bankLines.filter(function(l){ return l.status !== 'matched' && (!opts.account || l.account === opts.account); }).forEach(function(L){
    var s = suggest(c, L.id); if(!s.length){ waiting++; return; }
    var top = s[0], second = s[1];
    var sure = (top.kind === 'book' || top.kind === 'doc') ? (top.score >= 86 && !(second && second.kind !== 'rule' && second.kind !== 'learned' && top.score - second.score < 5))
             : top.kind === 'rule' ? true : (opts.learned && top.kind === 'learned');
    if(!sure){ waiting++; return; }
    try { applySuggestion(c, L.id, top); done++; } catch(e){ waiting++; }
  });
  if(done) logAudit(c, 'bank.auto', '', done + ' statement lines matched automatically');
  return { done:done, waiting:waiting };
}
function addRule(c, o){
  var t = String(o.contains || '').trim(); if(t.length < 3) throw new Error('A rule needs at least 3 letters to look for.');
  var a = acct(c, o.account); if(!a) throw new Error('Choose the account.');
  if(a.control || a.bank) throw new Error('Rules post to an income, expense or other account, not to ' + a.name + '.');
  var r = { id:uid('r'), contains:t, account:a.code, vat:o.vat || 'N', direction:o.direction || 'any' };
  c.rules.push(r); logAudit(c, 'rule.add', r.id, 'Rule: "' + t + '" goes to ' + a.code + ' ' + a.name);
  return r;
}
function unmatchLine(c, lineId){
  var L = bankLine(c, lineId); if(!L || L.status !== 'matched') throw new Error('This line is not matched.');
  L.status = 'new'; delete L.match;
  logAudit(c, 'bank.unmatch', lineId, 'Statement line un-ticked: ' + L.date + ' ' + fmt(L.amount));
}
/** Bank reconciliation on a date: statement balance against the books, with what explains the gap. */
function reconcile(c, bankCode, asOf, statementBalance){
  var st = c.statements.filter(function(s){ return s.account === bankCode && s.closing != null; }).sort(function(a, b){ return a.closingDate < b.closingDate ? -1 : 1; });
  if(!asOf){ var last = st[st.length - 1]; if(last){ asOf = last.closingDate; if(statementBalance == null) statementBalance = last.closing; } else asOf = today(); }
  if(statementBalance == null){
    var on = st.filter(function(s){ return s.closingDate === asOf; }).pop(); if(on) statementBalance = on.closing;
  }
  var book = balance(c, bankCode, asOf);
  var notOnStatement = unclearedBook(c, bankCode).filter(function(u){ return u.journal.date <= asOf; });
  var notInBooks = c.bankLines.filter(function(l){ return l.account === bankCode && l.status !== 'matched' && l.date <= asOf; });
  var a = notOnStatement.reduce(function(s, u){ return s + u.amount; }, 0), b = notInBooks.reduce(function(s, l){ return s + l.amount; }, 0);
  var expected = book - a + b;
  return { account:bankCode, asOf:asOf, book:book, statement: statementBalance == null ? null : statementBalance, notOnStatement:notOnStatement, notInBooks:notInBooks,
    expected:expected, difference: statementBalance == null ? null : statementBalance - expected };
}

/* ---------------- repeating entries ---------------- */
function addRecurring(c, o){
  if(!validDate(o.next)) throw new Error('Choose the first date.');
  var r = { id:uid('rc'), name:String(o.name || '').trim() || 'Repeating entry', kind:o.kind, next:o.next, day:+o.next.slice(8, 10), every:o.every || 1, autoPost:!!o.autoPost, template:o.template, end:o.end || '' };
  if(r.kind !== 'journal' && r.kind !== 'invoice' && r.kind !== 'bill') throw new Error('Choose journal, invoice or bill.');
  /* try it once without saving, so a broken template is caught now and not next month */
  var test = JSON.parse(JSON.stringify(c)); test.audit = []; runOne(test, r, r.next, true);
  c.recurring.push(r); logAudit(c, 'recurring.add', r.id, 'Repeating ' + r.kind + ': ' + r.name + ' from ' + r.next);
  return r;
}
function runOne(c, r, date, post){
  var t = JSON.parse(JSON.stringify(r.template || {}));
  if(r.kind === 'journal'){
    var lines = (t.lines || []).map(function(l){ return { account:l.account, dr:l.dr || 0, cr:l.cr || 0, contactId:l.contactId }; });
    return post ? manualJournal(c, { date:date, memo:t.memo || r.name, ref:'REPEAT', lines:lines }) : null;
  }
  var d = saveDoc(c, Object.assign({}, t, { type:r.kind, date:date, due:'' }));
  d.recurringId = r.id;
  if(post && r.autoPost !== false) postDoc(c, d.id);
  return d;
}
/** Creates every repeating entry that has come due. With autoPost they are posted, otherwise they wait as drafts. */
function runRecurring(c, asOf){
  asOf = asOf || today(); var made = [];
  c.recurring.forEach(function(r){
    var guard = 0;
    while(r.next <= asOf && guard++ < 36 && (!r.end || r.next <= r.end)){
      if(c.lockDate && r.next <= c.lockDate){ r.next = addMonths(r.next, r.every, r.day); continue; }
      var x = r.kind === 'journal' ? (r.autoPost ? runOne(c, r, r.next, true) : null) : runOne(c, r, r.next, r.autoPost);
      if(r.kind === 'journal' && !r.autoPost){ r.pending = (r.pending || []).concat([r.next]); }
      made.push({ recurring:r.name, date:r.next, item:x });
      r.next = addMonths(r.next, r.every, r.day);
    }
  });
  if(made.length) logAudit(c, 'recurring.run', '', made.length + ' repeating entries made');
  return made;
}

/* ---------------- month lock ---------------- */
function lockTo(c, date){
  if(date && !validDate(date)) throw new Error('Choose a real date.');
  var old = c.lockDate; c.lockDate = date || '';
  logAudit(c, 'period.lock', '', date ? 'Books locked up to ' + date + (old ? ' (was ' + old + ')' : '') : 'Books unlocked (were locked up to ' + old + ')');
}

/* ---------------- checks ---------------- */
/** Every check the books run on themselves. level: error (the books are wrong), warn (look at it), info. */
function runChecks(c, asOf){
  asOf = asOf || today(); var out = [];
  function add(id, level, ok, title, detail, items){ out.push({ id:id, level:level, ok:ok, title:title, detail:detail || '', items:items || [] }); }
  /* 1 every journal balances, uses known accounts and whole cents */
  var bad = [];
  c.journals.forEach(function(j){
    var dr = 0, cr = 0, wrong = false;
    j.lines.forEach(function(l){ if(!isInt(l.dr) || !isInt(l.cr) || l.dr < 0 || l.cr < 0 || !acct(c, l.account)) wrong = true; dr += l.dr; cr += l.cr; });
    if(wrong || dr !== cr) bad.push(j.no + ' ' + j.date);
  });
  add('journals', 'error', !bad.length, 'Every journal balances to the cent', bad.length ? bad.length + ' journals do not balance or use an unknown account.' : c.journals.length + ' journals checked.', bad);
  /* 2 trial balance */
  var tb = trialBalance(c, asOf);
  add('tb', 'error', tb.ok, 'Trial balance balances', 'Debits ' + fmt(tb.dr) + ', credits ' + fmt(tb.cr) + (tb.ok ? '' : ', difference ' + fmt(tb.dr - tb.cr)));
  /* 3 balance sheet */
  var bs = balanceSheet(c, asOf);
  add('bs', 'error', bs.ok, 'Assets equal liabilities plus equity', bs.ok ? 'Assets ' + fmt(bs.assets.total) + ' = liabilities ' + fmt(bs.liabilities.total) + ' + equity ' + fmt(bs.equity.total) : 'Out by ' + fmt(bs.check));
  /* 4 posted records are unchanged */
  var hashBad = [], posted = {};
  c.audit.forEach(function(e){ if(e.action === 'journal.post' && e.data) posted[e.ref] = e.data.hash; });
  c.journals.forEach(function(j){ if(journalHash(j) !== j.hash || posted[j.id] !== j.hash) hashBad.push(j.no); });
  var chain = verifyAudit(c);
  add('audit', 'error', !hashBad.length && !chain.length, 'Posted entries have not been changed', hashBad.length || chain.length ? (hashBad.length ? hashBad.length + ' posted journals differ from what was recorded when they were posted. ' : '') + (chain.length ? 'The audit trail is broken at entry ' + chain[0] + '.' : '') : 'Audit trail of ' + c.audit.length + ' entries is whole.', hashBad.concat(chain.map(function(s){ return 'audit #' + s; })));
  /* 5 sub ledgers agree with the control accounts */
  ['ar','ap'].forEach(function(role){
    var code = roleAcct(c, role), gl = balance(c, code, asOf), sub = 0, noC = 0;
    c.journals.forEach(function(j){ if(j.date > asOf) return; j.lines.forEach(function(l){ if(l.account === code){ if(l.contactId) sub += l.dr - l.cr; else noC += l.dr - l.cr; } }); });
    var ag = aged(c, role === 'ar' ? 'customer' : 'supplier', asOf), agT = role === 'ar' ? ag.total.total : -ag.total.total;
    var ok = !noC && agT === gl;
    var nm = role === 'ar' ? 'Customers' : 'Suppliers';
    add(role, 'error', ok, nm + ' agree with the ' + (role === 'ar' ? 'debtors' : 'creditors') + ' control account',
      ok ? 'Control account ' + fmt(Math.abs(gl)) + ' equals the open documents.' : 'Control account ' + fmt(gl) + ', open documents ' + fmt(agT) + (noC ? ', ' + fmt(noC) + ' posted without a ' + (role === 'ar' ? 'customer' : 'supplier') : '') + '.');
  });
  /* 6 payments never more than the documents */
  var over = [];
  c.docs.forEach(function(d){ if(d.status !== 'posted' && allocatedTo(c, d.id)){ over.push(d.number + ' is not posted but has money allocated'); } if(d.status === 'posted' && allocatedTo(c, d.id) > d.totals.gross) over.push(d.number + ' is paid more than its total'); });
  c.payments.forEach(function(p){ if(p.type === 'apply') return; var u = p.allocations.reduce(function(s, a){ return s + a.amount; }, 0); if(u > p.amount) over.push(p.number + ' allocates more than it is'); });
  add('alloc', 'error', !over.length, 'No document is paid more than its total', over.length ? over.length + ' problems' : 'All allocations fit.', over);
  /* 7 statement lines point to the right amounts */
  var mm = [];
  c.bankLines.forEach(function(l){ if(l.status !== 'matched') return; var j = journal(c, l.match.journalId); var n = 0; if(j) j.lines.forEach(function(x){ if(x.account === l.account) n += x.dr - x.cr; }); if(!j || n !== l.amount) mm.push(l.date + ' ' + fmt(l.amount) + ' ' + l.desc); });
  add('match', 'error', !mm.length, 'Ticked statement lines agree with the books', mm.length ? mm.length + ' lines do not agree' : 'All ticked lines agree.', mm);
  /* 8 bank reconciliations */
  c.accounts.filter(function(a){ return a.bank; }).forEach(function(a){
    var st = c.statements.filter(function(s){ return s.account === a.code && s.closing != null; });
    if(!st.length) return;
    var r = reconcile(c, a.code);
    add('rec-' + a.code, 'error', r.difference === 0, a.name + ' agrees with the bank statement',
      r.difference === 0 ? 'On ' + r.asOf + ' the statement shows ' + fmt(r.statement) + ', fully explained by the books.' : 'On ' + r.asOf + ' the statement shows ' + fmt(r.statement) + ' and the books explain ' + fmt(r.expected) + '. Unexplained difference ' + fmt(r.difference) + '. Check the opening balance and any missing statement.');
    var old = r.notInBooks.filter(function(l){ return daysBetween(l.date, asOf) > 30; });
    if(r.notInBooks.length) add('unrec-' + a.code, old.length ? 'warn' : 'info', false, a.name + ': ' + r.notInBooks.length + ' statement lines still to process', old.length ? old.length + ' are older than 30 days.' : 'Open Bank to match them.');
  });
  /* 9 VAT */
  if(vatOnFor(c)){
    var vf = fyStart(c, asOf), vr = vatReport(c, vf, asOf);
    /* each line is rounded to the cent on its own, so allow one cent per line */
    var okO = Math.abs(vr.outVat - vr.expectedOut) <= Math.max(1, vr.sLinesOut), okI = Math.abs(vr.inVat - vr.expectedIn) <= Math.max(1, vr.sLinesIn);
    add('vat', 'warn', okO && okI, 'VAT agrees with ' + c.vatRate + '% of the standard rated amounts', 'This financial year: output VAT ' + fmt(vr.outVat) + ', input VAT ' + fmt(vr.inVat) + (okO && okI ? '' : '. Expected about ' + fmt(vr.expectedOut) + ' and ' + fmt(vr.expectedIn) + ', so a VAT line may have been posted by hand') + '. VAT figures are working figures to be confirmed with NamRA.');
  } else {
    var vl = 0; c.journals.forEach(function(j){ j.lines.forEach(function(l){ if(l.account === roleAcct(c, 'vat')) vl++; }); });
    add('vatoff', 'warn', vl === 0, 'No VAT is charged while there is no VAT number', vl ? vl + ' lines post to VAT control although no VAT number is saved.' : 'No VAT number saved, so no VAT is added.');
  }
  /* 10 suspense and opening clearing */
  var sus = balance(c, roleAcct(c, 'suspense'), asOf);
  add('suspense', 'warn', sus === 0, 'Suspense is empty', sus ? fmt(Math.abs(sus)) + ' is waiting in Suspense to be moved to the right account.' : '');
  var obc = balance(c, roleAcct(c, 'opening'), asOf);
  add('opening', 'warn', obc === 0, 'Opening balances balance', obc ? fmt(Math.abs(obc)) + ' sits in Opening balance clearing. The opening balances you entered do not balance yet.' : '');
  /* 11 bank and cash below zero */
  var neg = c.accounts.filter(function(a){ return a.bank && balance(c, a.code, asOf) < 0; });
  add('negbank', 'warn', !neg.length, 'No bank or cash account is below zero', neg.map(function(a){ return a.name + ' ' + fmt(balance(c, a.code, asOf)); }).join(', '));
  if(neg.filter(function(a){ return a.cash; }).length) out[out.length - 1].detail += ' Cash can never be below zero, so money is missing from the books.';
  /* 12 possible duplicates */
  var dups = [], posted2 = c.docs.filter(function(d){ return d.status === 'posted' && !d.opening; });
  for(var i = 0; i < posted2.length; i++) for(var k = i + 1; k < posted2.length; k++){
    var a1 = posted2[i], b1 = posted2[k];
    if(a1.type !== b1.type || a1.contactId !== b1.contactId || a1.totals.gross !== b1.totals.gross) continue;
    var sameRef = a1.ref && a1.ref === b1.ref && !(a1.recurringId && a1.recurringId === b1.recurringId);
    if(sameRef || Math.abs(daysBetween(a1.date, b1.date)) <= 3) dups.push(a1.number + ' and ' + b1.number + ' (' + (contact(c, a1.contactId) || {}).name + ', ' + fmt(a1.totals.gross) + ')');
  }
  add('dups', 'warn', !dups.length, 'No documents that look entered twice', dups.length ? dups.length + ' pairs have the same ' + 'customer or supplier, amount and reference or date' : '', dups);
  /* 13 unusual amounts on expense accounts */
  var unusual = [], hist = {};
  c.journals.slice().sort(function(a, b){ return a.date < b.date ? -1 : 1; }).forEach(function(j){
    if(j.kind === 'REV' || j.reversedBy || j.kind === 'OPEN') return;
    j.lines.forEach(function(l){
      var a = acct(c, l.account); if(!a || (a.type !== 'expense' && a.type !== 'cos') || !l.dr) return;
      var h = hist[l.account] || (hist[l.account] = []);
      if(h.length >= 5){ var avg = h.reduce(function(s, x){ return s + x; }, 0) / h.length; if(l.dr > avg * 4 && l.dr > 200000) unusual.push(j.no + ' ' + j.date + ' ' + a.name + ' ' + fmt(l.dr) + ' (usually about ' + fmt(Math.round(avg)) + ')'); }
      h.push(l.dr);
    });
  });
  add('unusual', 'warn', !unusual.length, 'No unusually large expenses', unusual.length ? unusual.length + ' amounts are more than 4 times the usual for their account' : '', unusual);
  /* 14 future dates */
  var fut = c.journals.filter(function(j){ return j.date > addDays(today(), 31); }).map(function(j){ return j.no + ' ' + j.date; });
  add('future', 'warn', !fut.length, 'No entries dated more than a month ahead', fut.length ? fut.length + ' entries' : '', fut);
  /* 15 customers paying ahead, suppliers paid ahead */
  var credits = [];
  c.contacts.forEach(function(ct){ var b = contactBalance(c, ct.id, asOf); if(b < 0) credits.push(ct.name + ' ' + fmt(-b) + (ct.kind === 'customer' ? ' in credit (paid ahead or a refund owed)' : ' paid ahead')); });
  add('credits', 'info', !credits.length, 'Customers and suppliers with a balance the other way round', credits.length ? credits.length + ' accounts' : '', credits);
  /* 16 overdue */
  var od = aged(c, 'customer', asOf), late = od.rows.filter(function(r){ return r.d90 > 0; });
  add('overdue', 'warn', !late.length, 'No invoices more than 90 days overdue', late.length ? late.map(function(r){ return r.name + ' ' + fmt(r.d90); }).join(', ') : '');
  /* 17 drafts and repeating entries */
  var drafts = c.docs.filter(function(d){ return d.status === 'draft' && daysBetween(d.date, asOf) > 14; });
  add('drafts', 'info', !drafts.length, 'No drafts older than 14 days', drafts.length ? drafts.length + ' drafts are not posted yet' : '');
  var due = c.recurring.filter(function(r){ return r.next <= asOf || (r.pending && r.pending.length); });
  add('recurring', 'info', !due.length, 'Repeating entries are up to date', due.length ? due.map(function(r){ return r.name; }).join(', ') : '');
  /* 18 numbering without gaps */
  var gaps = [];
  ['invoice','credit'].forEach(function(t){
    var ns = c.docs.filter(function(d){ return d.type === t && d.number && !d.opening; }).map(function(d){ return +d.number.split('-').pop(); }).sort(function(a, b){ return a - b; });
    for(var q = 1; q < ns.length; q++) if(ns[q] !== ns[q - 1] + 1) gaps.push(DOC_KINDS[t].prefix + ' ' + (ns[q - 1] + 1) + ' to ' + (ns[q] - 1));
  });
  add('numbering', 'warn', !gaps.length, 'Invoice numbers run without gaps', gaps.join(', '));
  var errors = out.filter(function(x){ return !x.ok && x.level === 'error'; }).length, warns = out.filter(function(x){ return !x.ok && x.level === 'warn'; }).length;
  return { asOf:asOf, checks:out, errors:errors, warnings:warns, ok: errors === 0 };
}
function vatSide(j){ for(var i = 0; i < j.lines.length; i++) if(j.lines[i].tax) return j.lines[i].tax.side; return ''; }

/* ---------------- dashboard figures ---------------- */
function summary(c, asOf){
  asOf = asOf || today(); var fy = fyStart(c, asOf);
  var cash = 0; c.accounts.forEach(function(a){ if(a.bank) cash += balance(c, a.code, asOf); });
  var is = incomeStatement(c, fy, asOf), ar = aged(c, 'customer', asOf), ap = aged(c, 'supplier', asOf);
  var unm = c.bankLines.filter(function(l){ return l.status !== 'matched'; }).length;
  return { asOf:asOf, fyStart:fy, cash:cash, owedToUs:ar.total.total, weOwe:ap.total.total, income:is.income.total, profit:is.net, unmatched:unm,
    drafts:c.docs.filter(function(d){ return d.status === 'draft'; }).length, overdue: ar.total.d30 + ar.total.d60 + ar.total.d90 };
}

/* ---------------- backup ---------------- */
function exportCompany(c){ return JSON.stringify({ app:'Mula Books', version:VERSION, exported:new Date().toISOString(), company:c }); }
function importCompany(text){
  var o = JSON.parse(text); var c = o && o.company;
  if(!c || !c.id || !Array.isArray(c.journals) || !Array.isArray(c.accounts)) throw new Error('This is not a Mula Books backup file.');
  ['contacts','docs','payments','bankLines','statements','rules','recurring','audit'].forEach(function(k){ if(!Array.isArray(c[k])) c[k] = []; });
  if(!c.learn) c.learn = {}; if(!c.seq) c.seq = {};
  return c;
}

/* ---------------- CSV for spreadsheets ---------------- */
function toCsv(rows){ return rows.map(function(r){ return r.map(function(v){ v = v == null ? '' : String(v); if(/^[=+\-@]/.test(v) && isNaN(Number(v))) v = "'" + v; return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n'); }
function cents2num(c){ return (c / 100).toFixed(2); }

return {
  VERSION:VERSION, TYPES:TYPES, CHART:CHART, VAT_CODES:VAT_CODES, DOC_KINDS:DOC_KINDS,
  uid:uid, today:today, validDate:validDate, addDays:addDays, addMonths:addMonths, daysBetween:daysBetween, iso:iso,
  toCents:toCents, fmt:fmt, vatOn:vatOn, vatIn:vatIn, sha256:sha256, canon:canon,
  newCompany:newCompany, acct:acct, roleAcct:roleAcct, contact:contact, doc:doc, journal:journal, vatOnFor:vatOnFor,
  addAccount:addAccount, renameAccount:renameAccount, setAccountActive:setAccountActive, addContact:addContact, updateContact:updateContact,
  logAudit:logAudit, verifyAudit:verifyAudit, journalHash:journalHash,
  journalProblems:journalProblems, post:post, reverse:reverse, manualJournal:manualJournal, openingBalances:openingBalances,
  docTotals:docTotals, saveDoc:saveDoc, postDoc:postDoc, deleteDraft:deleteDraft, voidDoc:voidDoc, allocatedTo:allocatedTo, outstanding:outstanding, openDocs:openDocs,
  recordPayment:recordPayment, allocate:allocate, applyCredit:applyCredit, bankEntry:bankEntry, transfer:transfer, vatPayment:vatPayment,
  balance:balance, fyStart:fyStart, fyEnd:fyEnd, trialBalance:trialBalance, incomeStatement:incomeStatement, balanceSheet:balanceSheet, generalLedger:generalLedger,
  aged:aged, contactBalance:contactBalance, statementOf:statementOf, vatReport:vatReport,
  parseCsv:parseCsv, parseDate:parseDate, readStatement:readStatement, importStatement:importStatement, bankLine:bankLine, suggest:suggest, applySuggestion:applySuggestion,
  autoMatch:autoMatch, matchLine:matchLine, unmatchLine:unmatchLine, addRule:addRule, reconcile:reconcile, unclearedBook:unclearedBook, normDesc:normDesc, remember:remember,
  addRecurring:addRecurring, runRecurring:runRecurring, lockTo:lockTo, runChecks:runChecks, summary:summary,
  exportCompany:exportCompany, importCompany:importCompany, toCsv:toCsv, cents2num:cents2num
};
});
