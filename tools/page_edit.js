/* ---- Blaze goes back and changes things (2026-12-17) ----
 * The owner asked: "if I tell Blaze, go back and change dates, numbers, etc, it must do that."
 * Blaze changes a field on the form that is open (or the form it just filled), or finds a saved record by what the owner says
 * ("yesterday's fuel expense", "Maria's phone", "quote QUO-0003") and opens that record's own edit form. It shows the old and the
 * new value, fills the new one in, and presses the form's own Save only after the owner taps Confirm. Pesa's own rules stay:
 * an issued invoice, a completed sale, recorded wastage and a closed till are never changed, and a month filed in Accountant keeps
 * its filed figures (Blaze says so). "go back", "it" and "that one" mean the record Blaze just worked on.
 * This block hooks into the page agents (paPre) and needs tools/page_agents.js before it. */
var _peLast = null, _pePending = null;
var PE_LEAD = /^(?:(?:please|blaze|can you|could you|ok|okay|no|nee|oops|sorry|wait|hey|and|also|now)[\s,]+)*/i;
var PE_BACK = /^(?:go back(?:\s+and)?|back and|go back to it and)\s+/i;
var PE_VERB = /^(?:change|chnage|chage|cahnge|edit|fix|correct|update|set|make|put|adjust|amend|alter|switch|verander|maak)\b/i;
var PE_FIELDS = [
  ['due', /\bdue(?:\s+date)?\b|\bpay by\b/],
  ['valid', /\bvalid(?:\s+(?:until|till|date|to))?\b/],
  ['expiry', /\b(?:expiry|expiration|expires?|best before|sell by)(?:\s+date)?\b/],
  ['date', /\b(?:date|day|datum)\b/],
  ['qty', /\b(?:qty|quantity|quantities|units|how many|count|aantal)\b/],
  ['sell', /\b(?:selling price|sell price|sale price|price|prys)\b/],
  ['cost', /\b(?:cost price|buying price|cost)\b/],
  ['limit', /\b(?:credit\s+)?limit\b/],
  ['low', /\b(?:low stock(?: level)?|reorder level|alert level|minimum stock)\b/],
  ['stock', /\b(?:stock level|stock on hand|on hand|in stock|stock)\b/],
  ['vat', /\bvat\b/],
  ['amount', /\b(?:amount|total|money|value|sum|float|counted|bedrag)\b/],
  ['email', /\be-?mail(?:\s+address)?\b/],
  ['phone', /\b(?:phone|cell(?:phone)?|mobile|tel|telephone|contact number|whatsapp|number)\b/],
  ['job', /\b(?:job title|job|position)\b/],
  ['address', /\baddress\b/],
  ['reason', /\breason\b/],
  ['category', /\b(?:category|kind)\b/],
  ['paid', /\b(?:paid from|paid with|payment method|method)\b/],
  ['ref', /\b(?:reference|ref(?:\s+no)?|receipt number|invoice number)\b/],
  ['contact', /\bcontact(?:\s+person)?\b/],
  ['unit', /\bunit\b/],
  ['barcode', /\bbarcode\b/],
  ['tin', /\btin\b/],
  ['received', /\b(?:received|deposit|paid already)\b/],
  ['note', /\b(?:notes?|description|details|memo|comment)\b/],
  ['name', /\bname\b/]
];
var PE_IDS = {
  date:['invDate', 'siDate', 'spDate', 'lfFrom', 'stDate'], due:['invDue'], valid:['dfValid'], expiry:['pfExpiry'],
  amount:['efAmt', 'payAmt', 'spAmt', 'siAmt', 'tsFloat', 'tcCounted', 'invReceived', 'stBal'], sell:['pfSell'], cost:['pfCost', 'poCost'],
  qty:['wQty', 'poQty'], phone:['cfPhone', 'supPhone', 'sfContact'], email:['cfEmail', 'supEmail', 'sfContact', 'sfEmail'],
  name:['cfName', 'supName', 'sfName', 'pfName', 'dfName', 'invBillName', 'brName'], address:['cfAddress', 'brAddr'],
  note:['efNote', 'payNote', 'cfNotes', 'supNotes', 'wNotes', 'dfNotes', 'invNotes', 'siNote', 'lfWhy', 'stNote'], reason:['wReason', 'lfWhy'],
  limit:['cfLimit'], category:['efCat', 'pfCat'], paid:['efPaid', 'spMethod'], ref:['efRef', 'spRef', 'siNum'], job:['sfJob'], low:['pfLow'],
  unit:['pfUnit'], barcode:['pfBarcode'], contact:['supContact', 'invBillContact', 'dfContact'], vat:['efVat', 'siVat'], stock:['pfStock'],
  tin:['invBillTin'], received:['invReceived']
};
var PE_WORD = { due:'due date', valid:'valid until date', expiry:'expiry date', date:'date', qty:'quantity', sell:'selling price', cost:'cost price',
  limit:'credit limit', low:'low stock level', stock:'stock on hand', vat:'VAT', amount:'amount', email:'email', phone:'phone', job:'job title',
  address:'address', reason:'reason', category:'category', paid:'paid from', ref:'reference', contact:'contact', unit:'unit', barcode:'barcode',
  tin:'TIN', received:'amount received', note:'note', name:'name' };
var PE_MONEY = { amount:1, sell:1, cost:1, limit:1, vat:1, received:1 };
var PE_DATES = { date:1, due:1, valid:1, expiry:1 };
var PE_EXP_WORDS = [[/\b(?:fuel|petrol|diesel|taxi|transport|travel)\b/, 'Transport'], [/\b(?:electricity|power|nampower|prepaid electricity)\b/, 'Electricity'],
  [/\bwater\b/, 'Water'], [/\brent\b/, 'Rent'], [/\b(?:wages?|salary|salaries)\b/, 'Wages'], [/\b(?:airtime|data|internet)\b/, 'Airtime/Data'],
  [/\b(?:stock purchase|stock bought|buying stock)\b/, 'Stock purchase'], [/\b(?:maintenance|repairs?|fixing)\b/, 'Maintenance']];

/* ---- reading what the owner said ---- */
function peDate(s){
  var t = paLow(s).replace(/^(?:the|on|to|for|it is|its|it's)\s+/g, '').replace(/^(?:the|on)\s+/, '').replace(/(\d)(?:st|nd|rd|th)\b/g, '$1').replace(/,/g, ' ').replace(/\s+/g, ' ').trim(), m, d = null, now = new Date();
  if(/^(?:today|vandag)$/.test(t)) d = now;
  else if(/^(?:yesterday|gister)$/.test(t)) d = new Date(Date.now() - 86400000);
  else if(/^(?:tomorrow|more|môre)$/.test(t)) d = new Date(Date.now() + 86400000);
  else if((m = t.match(/^(\d{1,3})\s*days?\s+ago$/))) d = new Date(Date.now() - m[1] * 86400000);
  else if((m = t.match(/^in\s+(\d{1,3})\s*days?$/))) d = new Date(Date.now() + m[1] * 86400000);
  else if((m = t.match(/^(?:(last|next|this)\s+)?(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/))){
    var want = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[2]), diff = want - now.getDay();
    if(m[1] === 'next'){ if(diff <= 0) diff += 7; } else if(m[1] === 'this'){ if(diff < 0) diff += 7; } else if(diff > 0) diff -= 7;
    d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  }
  else if((m = t.match(/^([a-z]{3,})\s+(\d{1,2})(?:\s+(\d{4}))?$/))){ var mo = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[1].slice(0, 3)); if(mo > -1){ var x = new Date(m[3] ? +m[3] : now.getFullYear(), mo, +m[2]); if(x.getDate() === +m[2]) d = x; } }
  else if((m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})$/))){ var y = new Date(now.getFullYear(), m[2] - 1, +m[1]); if(y.getDate() === +m[1]) d = y; }
  if(d) return todayKey(d);
  try{ return agDate(t.replace(/\b(januarie|februarie|maart|mei|junie|julie|augustus|oktober|desember)\b/g, function(w){ return { januarie:'january', februarie:'february', maart:'march', mei:'may', junie:'june', julie:'july', augustus:'august', oktober:'october', desember:'december' }[w]; })) || ''; }catch(e){ return ''; }
}
function peDateWords(low){
  var m, d;
  if(/\btoday'?s?\b|\bvandag\b/.test(low)) return todayKey(new Date());
  if(/\byesterday'?s?\b|\bgister\b/.test(low)) return todayKey(new Date(Date.now() - 86400000));
  if((m = low.match(/\b(?:on|from|of|dated)\s+(?:the\s+)?(\d{1,2}(?:st|nd|rd|th)?\s+[a-z]{3,}(?:\s+\d{4})?|[a-z]{3,}\s+\d{1,2}|\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{4})?|(?:last\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/)) && (d = peDate(m[1]))) return d;
  return '';
}
function peField(s){ var l = paLow(s); for(var i = 0; i < PE_FIELDS.length; i++) if(PE_FIELDS[i][1].test(l)) return PE_FIELDS[i][0]; return ''; }
function peStripField(s){ var l = ' ' + paLow(s) + ' '; PE_FIELDS.forEach(function(f){ l = l.replace(new RegExp(f[1].source, 'g'), ' '); }); return l.replace(/\s+/g, ' ').trim(); }
function peIsMoney(v){ return /^(?:n\$|nad|\$|r)\s*\d|\d\s*(?:n\$|nad|dollars?|rand)$/i.test(String(v).trim()); }
function peIsNum(v){ return /^(?:n\$|nad|\$|r)?\s*-?\d[\d\s,]*(?:[.,]\d+)?\s*(?:n\$|nad|dollars?|rand|units?|items?|pieces?|pcs)?$/i.test(String(v).trim()); }
function peValueKind(v){
  var s = String(v || '').trim();
  if(paEmailIn(s) === s) return 'email';
  if(paPhoneIn(s) && paPhoneIn(s).length >= 9 && s.replace(/[\s-]/g, '').length <= 14) return 'phone';
  if(peIsMoney(s)) return 'money';
  if(peIsNum(s)) return 'num';
  if(peDate(s)) return 'date';
  return 'text';
}
/* the command, split into what changes, the new value and (sometimes) the old one */
function peParse(text){
  var t = String(text || '').trim().replace(/[?!]+$/, '').replace(/\.$/, ''), back = false, m, core;
  core = t.replace(PE_LEAD, '');
  if(PE_BACK.test(core)){ back = true; core = core.replace(PE_BACK, ''); }
  core = core.replace(PE_LEAD, '');
  var low = paLow(core), out = null;
  // "make it 3 not 2", "3 not 2", "it should be 15 December, not 16"
  if((m = core.match(/^(?:(?:make|change|put|set|correct|fix)\s+)?(?:it|that|this|the\s+(.+?))?\s*(?:to\s+|should be\s+|must be\s+|is\s+)?(.+?)\s*,?\s+(?:not|instead of|in stead of|and not|nie)\s+(.+)$/i)) && (PE_VERB.test(core) || /^(?:it|that|this|the)\b/i.test(core) || peValueKind(m[2]) !== 'text')){
    out = { what:m[1] || '', val:m[2], old:m[3] };
  }
  else if((m = core.match(/^(?:it|that|this)?\s*(?:should|must)\s+be\s+(.+)$/i))) out = { what:'', val:m[1] };
  else if((m = core.match(/^(?:the\s+)?(.+?)\s+(?:should be|must be|is actually|is meant to be|moet wees)\s+(.+)$/i)) && peField(m[1])) out = { what:m[1], val:m[2] };
  else if(PE_VERB.test(core)){
    var rest = core.replace(PE_VERB, '').trim();
    if((m = rest.match(/^(.+?)\s+(?:to|into|as|=|na)\s+(.+)$/i))) out = { what:m[1], val:m[2] };
    else if((m = rest.match(/^(.*?)\s*((?:n\$|nad|\$)\s*\d[\d.,]*|\d[\d.,]*\s*(?:n\$|nad)?|today|tomorrow|yesterday|\d{1,2}(?:st|nd|rd|th)?\s+[a-z]{3,}(?:\s+\d{4})?)$/i)) && m[1] && /^(?:it|that|the|this|my|his|her)\b/i.test(m[1])) out = { what:m[1], val:m[2] };
    else if(rest) out = { what:rest, val:'' };
  }
  if(!out) return null;
  out.what = String(out.what || '').replace(/^(?:the|it|that|this)\s+/i, '').trim();
  out.val = String(out.val || '').replace(/\s+(?:please|asb|thanks)$/i, '').replace(/^["\u201c']|["\u201d']$/g, '').trim();
  out.old = out.old ? String(out.old).replace(/^(?:the\s+)/i, '').trim() : '';
  out.back = back || /\b(?:it|that|that one|this one|the last one|what you just did|you just made)\b/i.test(t);
  out.field = peField(out.what) || peField(out.old ? '' : '') || '';
  if(!out.field && out.val){
    var k = peValueKind(out.val);
    if(k === 'email') out.field = 'email'; else if(k === 'phone') out.field = 'phone'; else if(k === 'date') out.field = 'date'; else if(k === 'money') out.field = 'amount';
  }
  out.raw = t; out.low = paLow(t);
  return out;
}
function peLooksEdit(text){
  var t = String(text || '').trim().replace(PE_LEAD, '');
  if(PE_BACK.test(t)) return true;
  if(/^(?:change|chnage|chage|cahnge|edit|fix|correct|amend|alter|verander)\b/i.test(t)) return true;
  if(/^(?:make|set|put|update|adjust)\b/i.test(t)){ var p = peParse(text); return !!(p && (/\b(?:to|not|instead)\b/i.test(t) && p.val || p.field && p.val && /^(?:make|set|put|update|adjust)\s+(?:the|it|its|that|this|his|her)\b/i.test(t))); }
  if(/^(?:the\s+)?[a-z ]{2,30}\s+(?:should be|must be|is actually|is meant to be)\s+/i.test(t)){ var p2 = peParse(text); return !!(p2 && p2.field && p2.val); }
  return /\b(?:not|instead of)\b/i.test(t) && !!peParse(text) && /^(?:it|that|make|n?\$?\d)/i.test(t);
}

/* ---- the open form ---- */
function peSheet(){ var ov = paTopSheet(); if(!ov) return null; var box = ov.querySelectorAll('input:not([type=hidden]):not([type=password]):not([type=checkbox]):not([type=file]), select, textarea'); return box.length ? ov : null; }
/* the item lines of an invoice or quote form: description, quantity and price boxes */
function peRows(ov){
  return Array.prototype.slice.call(ov.querySelectorAll('[data-ie="d"], [data-if="desc"]')).map(function(d){
    var row = d.closest('[data-invrow]') || d.closest('.row') || d.parentNode;
    return { desc:d, row:row, qty:row.querySelector('[data-ie="q"], [data-if="qty"]'), price:row.querySelector('[data-ie="p"], [data-if="unitPrice"]') };
  }).filter(function(r){ return r.qty || r.price; });
}
function peRowFor(ov, key, word){
  if(key !== 'qty' && key !== 'sell') return null;
  var rows = peRows(ov); if(!rows.length) return null;
  var w = paLow(word).replace(/\b(?:qty|quantity|quantities|units|price|selling|sell|of|the|for|on|line|item)\b/g, ' ').replace(/\s+/g, ' ').trim(), hit = null;
  if(w) hit = rows.find(function(r){ var d = paLow(r.desc.value); return d && (d.indexOf(w) > -1 || w.indexOf(d) > -1 || w.split(' ').some(function(x){ return x.length > 2 && d.indexOf(x) > -1; })); });
  if(!hit && rows.length === 1) hit = rows[0];
  if(!hit && /\blast\b/.test(paLow(word))) hit = rows[rows.length - 1];
  return hit ? (key === 'qty' ? hit.qty : hit.price) : null;
}
function peFieldEl(ov, key, word){
  var rowEl = peRowFor(ov, key, word); if(rowEl) return rowEl;
  var ids = PE_IDS[key] || [];
  for(var i = 0; i < ids.length; i++){ var el = ov.querySelector('#' + ids[i]); if(el && !el.disabled && el.type !== 'password') return el; }
  try{ var f = paFieldIn(ov, PE_WORD[key] || word || key); if(f) return f; }catch(e){}
  if(PE_DATES[key]){ var ds = ov.querySelectorAll('input[type=date]'); if(ds.length === 1) return ds[0]; }
  return null;
}
function peShown(el, v){
  if(v == null || v === '') return tr('empty');
  if(el && el.tagName === 'SELECT'){ var o = Array.prototype.find.call(el.options, function(x){ return x.value === v; }); return o ? o.textContent.trim() : v; }
  if(el && el.type === 'date'){ try{ return fmtDateNice(v); }catch(e){ return v; } }
  return v;
}
function peLabel(el){ try{ var dg = el.getAttribute('data-ie') || el.getAttribute('data-if'); if(dg && dg !== 'd' && dg !== 'desc'){ var rw = el.closest('[data-invrow]') || el.closest('.row') || el.parentNode.parentNode, dd = rw && rw.querySelector('[data-ie="d"], [data-if="desc"]'); return (/^(q|qty)$/.test(dg) ? tr('Quantity') : tr('Price')) + (dd && dd.value ? ' (' + dd.value + ')' : ''); }
  var f = el.closest('.field, .ae-row'), l = f && f.querySelector('label'); return (l ? l.textContent : el.placeholder || el.id).replace(/\s*\((?:N\$, )?optional\)/i, '').trim(); }catch(e){ return el.id; } }
/* turns the spoken value into what the box takes; '' when it does not fit */
function peValueFor(el, key, val){
  var v = String(val || '').trim();
  if(!v) return '';
  if(el.type === 'date' || PE_DATES[key]) return peDate(v);
  if(el.type === 'number' || PE_MONEY[key] || key === 'qty' || key === 'stock' || key === 'low'){ var n = paNum(v.replace(/\s(?=\d{3}\b)/g, '')); return isFinite(n) ? String(n) : ''; }
  if(el.tagName === 'SELECT'){ var lv = paLow(v), ops = Array.prototype.slice.call(el.options); var o = ops.find(function(x){ return paLow(x.textContent) === lv || paLow(x.value) === lv; }) || ops.find(function(x){ return lv.length > 2 && paLow(x.textContent).indexOf(lv) > -1; }); return o ? o.value : ''; }
  if(key === 'email'){ return paEmailIn(v) || ''; }
  if(key === 'phone'){ return (paPhoneIn(v) || v).replace(/[^\d+]/g, ''); }
  if(key === 'name') return paNice(v);
  return v.charAt(0).toUpperCase() + v.slice(1);
}
/* "3 not 2": the one box on the form that holds 2 */
function peByOld(ov, old){
  var n = paNum(old), d = peDate(old), list = Array.prototype.slice.call(ov.querySelectorAll('input:not([type=hidden]):not([type=password]):not([type=checkbox]), textarea')).filter(function(el){ return paVisible(el) || el.isConnected; });
  var hits = list.filter(function(el){
    var v = String(el.value || '').trim(); if(!v) return false;
    if(d && el.type === 'date') return v === d;
    if(isFinite(n) && /^-?\d+(?:\.\d+)?$/.test(v)) return Math.abs(parseFloat(v) - n) < 0.0001;
    return paLow(v) === paLow(old);
  });
  if(hits.length > 1){ var q = hits.filter(function(el){ return /qty|quantity/i.test(el.id + ' ' + el.className + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.placeholder || '')); }); if(q.length === 1) return q[0]; }
  return hits.length === 1 ? hits[0] : null;
}
function peSaveBtn(ov){
  var bs = paButtons(ov);
  return bs.find(function(x){ return /^(?:ef|cf|sup|pf|si|sp|sf|df|w|br|lf)Save(?:Btn)?$/.test(x.id); }) ||
    bs.find(function(x){ return /btn-primary/.test(x.className) && !PA_STOP.test(x.textContent); }) ||
    bs.find(function(x){ return /^(save|update|record|add|done|open till|generate)/i.test(String(x.textContent).trim()); }) || null;
}
/* Blaze is building an invoice or quote with the owner: keep its own notes in step, so the change is not undone */
function peJobKeep(el, value, old, newv){
  try{
    if(typeof _bzJob === 'undefined' || !_bzJob || _bzJob.mail || !_bzJob.kind) return false;
    var j = _bzJob, hit = false;
    agJobFields(j.kind).forEach(function(f){ if(f[2] === el.id){ j.more[f[0]] = value; hit = true; } });
    if(!hit && old && j.list && j.list.length){
      var re = new RegExp('(^|\\D)' + String(old).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\d)');
      for(var i = 0; i < j.list.length; i++){ if(re.test(j.list[i])){ j.list[i] = j.list[i].replace(re, '$1' + newv); hit = true; break; } }
    }
    return hit;
  }catch(e){ return false; }
}
function peFormEdit(p, strict){
  var ov = peSheet(); if(!ov) return null;
  var h = paHere(), a = h.agent, title = paSheetTitle(ov) || a.page, el = null, key = p.field;
  if(p.old && !key){ el = peByOld(ov, p.old); }
  if(!el && key) el = peFieldEl(ov, key, p.what);
  if(!el && p.old) el = peByOld(ov, p.old);
  if(!el && p.what){ try{ el = paFieldIn(ov, peStripField(p.what) || p.what); }catch(e){} }
  if(!el){
    if(strict || (!key && !p.old)) return null;
    return { agent:a, text:a.name + ': ' + tr('I cannot see a') + ' ' + tr(PE_WORD[key] || p.what || 'box like that') + ' ' + tr('box on') + ' ' + title + '. ' + tr('Say the name of the box, for example: change the date to 15 December.') };
  }
  if(!key){ key = el.type === 'date' ? 'date' : (el.type === 'number' ? 'qty' : ''); }
  if(!p.val){ _pePending = { mode:'form', key:key, elId:el.id, at:Date.now() }; return { agent:a, text:a.name + ': ' + tr('what should') + ' ' + peLabel(el) + ' ' + tr('be? It is') + ' ' + peShown(el, el.value) + ' ' + tr('now.') }; }
  var nv = peValueFor(el, key, p.val);
  if(nv === ''){ return { agent:a, text:a.name + ': ' + tr('I could not read') + ' "' + p.val + '" ' + tr('as a') + ' ' + peLabel(el) + '. ' + (el.type === 'date' ? tr('Say a date like 15 December or yesterday.') : tr('Say it again in other words.')) }; }
  var ov0 = el.value, label = peLabel(el);
  if(String(ov0) === String(nv)) return { agent:a, text:a.name + ': ' + label + ' ' + tr('is already') + ' ' + peShown(el, nv) + '.' };
  var line = label + ': ' + peShown(el, ov0) + ' \u2192 ' + peShown(el, nv);
  return paLive(a, tr('changing') + ' ' + label + ' ' + tr('from') + ' ' + peShown(el, ov0) + ' ' + tr('to') + ' ' + peShown(el, nv) + '.', [line], function(){
    if(!el.isConnected){ agDock(a.name + ': ' + tr('the form was closed, so nothing was changed.')); return; }
    paSetField(el, nv);
    if(peJobKeep(el, nv, p.old || ov0, p.val && paNum(p.val))){ agDock(a.name + ': ' + tr('changed') + ' ' + line + '. ' + tr('Nothing is saved yet. Say yes to save it, or tell me another change.'), [line]); return; }
    var b = peSaveBtn(ov);
    if(!b){ agDock(a.name + ': ' + tr('changed') + ' ' + line + '. ' + tr('Nothing is saved yet: finish the form yourself.'), [line]); return; }
    var bl = String(b.textContent || 'Save').trim() || 'Save';
    agDock(a.name + ': ' + tr('changed on the form, nothing is saved yet. Tap') + ' ' + bl + ' ' + tr('and I press it for you.'), [line], bl, function(){ paPress(a, b, bl, tr('Saved:') + ' ' + line + '.'); });
  });
}

/* ---- saved records ---- */
function peMonthFiled(key){ try{ return (State.accountingPeriods || []).some(function(p){ return String(p.periodKey || p.id || '').slice(0, 7) === key; }); }catch(e){ return false; } }
function peMonthName(key){ try{ var p = key.split('-'); return new Date(+p[0], p[1] - 1, 1).toLocaleDateString('en-GB', { month:'long', year:'numeric' }); }catch(e){ return key; } }
function peRecDate(r){ return String(r.date || r.createdAt || r.updatedAt || '').slice(0, 10); }
var PE_REC = {
  expenses:{ word:'expense', agent:'expenses', save:'efSave', money:true, open:function(r){ openExpenseSheet(r); },
    fields:{ amount:'efAmt', note:'efNote', category:'efCat', paid:'efPaid', ref:'efRef', vat:'efVat' }, directDate:true,
    desc:function(r){ return (r.category || tr('Expense')) + ' ' + fmtMoney(r.amount || 0) + ' ' + tr('on') + ' ' + fmtDateNice(peRecDate(r)) + (r.note ? ' (' + r.note + ')' : ''); } },
  customers:{ word:'customer', agent:'credit', save:'cfSave', open:function(r){ openCustomerSheet(r); },
    fields:{ name:'cfName', phone:'cfPhone', email:'cfEmail', address:'cfAddress', note:'cfNotes', limit:'cfLimit' }, desc:function(r){ return r.name; } },
  suppliers:{ word:'supplier', agent:'suppliers', save:'supSave', open:function(r){ openSupplierFormSheet(r); },
    fields:{ name:'supName', contact:'supContact', phone:'supPhone', email:'supEmail', note:'supNotes' }, desc:function(r){ return r.name; } },
  products:{ word:'product', agent:'stock', save:'pfSave', open:function(r){ openProductSheet(r); },
    fields:{ name:'pfName', category:'pfCat', unit:'pfUnit', cost:'pfCost', sell:'pfSell', stock:'pfStock', low:'pfLow', expiry:'pfExpiry', date:'pfExpiry', barcode:'pfBarcode' }, desc:function(r){ return r.name; } },
  quotes:{ word:'quote', agent:'invoices', save:'dfSave', open:function(r){ openDocForm('quote', r); },
    fields:{ name:'dfName', contact:'dfContact', valid:'dfValid', date:'dfValid', due:'dfValid', note:'dfNotes' }, desc:function(r){ return tr('Quote') + ' ' + (r.number || '') + (r.billToName ? ' ' + tr('for') + ' ' + r.billToName : ''); },
    block:function(r){ return r.status === 'invoiced' ? tr('quote') + ' ' + (r.number || '') + ' ' + tr('is already turned into an invoice, so Pesa keeps it as it is.') : ''; } },
  users:{ word:'staff member', agent:'team', save:'sfSave', open:function(r){ openStaffSheet(r); },
    fields:{ name:'sfName', job:'sfJob', phone:'sfContact', email:'sfContact' }, desc:function(r){ return r.name; } },
  supplierInvoices:{ word:'supplier invoice', agent:'suppliers', save:'siSave', money:true, open:function(r){ openSupplierInvoiceSheet(r.supplierId, r); },
    fields:{ date:'siDate', amount:'siAmt', ref:'siNum', note:'siNote', vat:'siVat' }, desc:function(r){ return tr('Supplier invoice') + ' ' + (r.number || '') + ' ' + fmtMoney(r.amount || 0) + ' ' + tr('on') + ' ' + fmtDateNice(peRecDate(r)); } },
  supplierPayments:{ word:'supplier payment', agent:'suppliers', save:'spSave', money:true, open:function(r){ openSupplierPaymentSheet(r.supplierId, r); },
    fields:{ date:'spDate', amount:'spAmt', ref:'spRef', paid:'spMethod' }, desc:function(r){ return tr('Payment') + ' ' + fmtMoney(r.amount || 0) + ' ' + tr('on') + ' ' + fmtDateNice(peRecDate(r)); } }
};
/* what Pesa never lets anyone change after saving, and why */
function peNever(coll, r){
  if(coll === 'invoices') return tr('An issued') + ' ' + (r && r.type === 'receipt' ? tr('receipt') : tr('invoice')) + (r && r.number ? ' (' + r.number + ')' : '') + ' ' + tr('stays exactly as it was issued in Pesa, so its numbers and dates are kept for your records. I can draft a corrected one: say make an invoice for, then the customer and the items.');
  if(coll === 'sales') return tr('A completed sale is never changed in Pesa. To correct it, refund it in Records and ring it up again.');
  if(coll === 'wastage') return tr('Recorded wastage is never changed in Pesa, because it already moved the stock. To correct it, remove it in Wastage (a manager or owner password and a reason are needed), then record it again. Removing stays your step.');
  if(coll === 'tillSessions') return tr('A closed till is never changed in Pesa.');
  if(coll === 'hrLeave') return tr('Pesa has no way to change saved leave. Decline it in HR, then record the leave again with the right dates.');
  return '';
}
function peAll(coll){ try{ return (State[coll] || []).slice(); }catch(e){ return []; } }
function peTime(r){ return new Date(r.updatedAt || r.createdAt || r.date || 0).getTime() || 0; }
/* the record "it", "that one" or "go back" means: the one Blaze worked on, or the newest one saved in the last half hour */
function peRecent(){
  var best = null, since = Date.now() - 30 * 60000;
  if(_peLast && _peLast.at > since){ var r0 = peAll(_peLast.coll).find(function(x){ return x.id === _peLast.id; }); if(r0) best = { coll:_peLast.coll, rec:r0, t:_peLast.at }; }
  Object.keys(PE_REC).concat(['invoices', 'wastage', 'hrLeave']).forEach(function(c){
    peAll(c).forEach(function(r){ var t = new Date(r.createdAt || 0).getTime() || 0; if(t > since && (!best || t > best.t)) best = { coll:c, rec:r, t:t }; });
  });
  return best;
}
function peNameHit(list, low, key){
  var hits = list.filter(function(r){ var n = paLow(r[key || 'name']); return n.length > 1 && (low.indexOf(n) > -1 || (n.split(' ')[0].length > 2 && new RegExp('\\b' + n.split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "(?:'s)?\\b").test(low))); });
  hits.sort(function(a, b){ return paLow(b[key || 'name']).length - paLow(a[key || 'name']).length; });
  var full = hits.filter(function(r){ return low.indexOf(paLow(r[key || 'name'])) > -1; });
  return (full.length ? full : hits)[0] || null;
}
/* finds the saved record the owner describes; returns { coll, rec, many } or null */
function peFind(p){
  var low = paLow(p.what + ' ' + (p.old || '')), all = p.low, m, list, day = peDateWords(low) || peDateWords(all), amt = NaN;
  var am = low.match(/(?:n\$|nad|\$)\s*(\d[\d.,]*)|\b(\d[\d.,]*)\s*(?:n\$|dollars?)|\bthe\s+(\d[\d.,]*)\s+(?:\w+\s+)?(?:expense|payment|invoice)/);
  if(am) amt = paNum(am[1] || am[2] || am[3]);
  function pick(coll, rows, how){
    if(day) rows = rows.filter(function(r){ return peRecDate(r) === day; });
    if(isFinite(amt)) { var ra = rows.filter(function(r){ return Math.abs((Number(r.amount) || 0) - amt) < 0.01; }); if(ra.length) rows = ra; }
    rows.sort(function(a, b){ return peTime(b) - peTime(a); });
    return rows.length ? { coll:coll, rec:rows[0], many:rows.length, how:how } : { coll:coll, rec:null, how:how };
  }
  if((m = low.match(/\b((?:inv|rec)[\w\/-]*\d+)\b/))){ var iv = peAll('invoices').find(function(r){ return paLow(r.number) === m[1]; }); if(iv) return { coll:'invoices', rec:iv }; }
  if(/\b(?:invoice|invoices|receipt|faktuur)\b/.test(low) && !/\bsupplier invoice\b|\bbill from\b/.test(low)) return { coll:'invoices', rec:null };
  if((m = low.match(/\b(quo[\w\/-]*\d+)\b/))){ var qv = peAll('quotes').find(function(r){ return paLow(r.number) === m[1]; }); if(qv) return { coll:'quotes', rec:qv }; }
  if(/\b(?:quote|quotes|quotation|kwotasie)\b/.test(low)){
    var cq = paCustomerIn(low), rows = peAll('quotes');
    if(cq) rows = rows.filter(function(r){ return r.customerId === cq.id || paLow(r.billToName) === paLow(cq.name); });
    else { var bq = rows.filter(function(r){ var b = paLow(r.billToName); return b.length > 2 && low.indexOf(b) > -1; }); if(bq.length) rows = bq; }
    return pick('quotes', rows, 'quote');
  }
  if(/\b(?:wastage|waste|wasted)\b/.test(low)) return { coll:'wastage', rec:null };
  if(/\bsales?\b/.test(low) && !/\bsale price\b/.test(low)) return { coll:'sales', rec:null };
  if(/\bleave\b/.test(low)) return { coll:'hrLeave', rec:null };
  if(/\b(?:supplier invoice|bill from)\b/.test(low)){ var s1 = paSupplierIn(low), r1 = peAll('supplierInvoices'); if(s1) r1 = r1.filter(function(r){ return r.supplierId === s1.id; }); return pick('supplierInvoices', r1, 'supplier invoice'); }
  if(/\b(?:payment to|paid to|supplier payment)\b/.test(low)){ var s2 = paSupplierIn(low), r2 = peAll('supplierPayments'); if(s2) r2 = r2.filter(function(r){ return r.supplierId === s2.id; }); return pick('supplierPayments', r2, 'supplier payment'); }
  var cat = null; PE_EXP_WORDS.forEach(function(w){ if(!cat && w[0].test(low)) cat = w[1]; });
  if(/\b(?:expenses?|uitgawes?|spent)\b/.test(low) || cat){
    var ex = peAll('expenses');
    if(cat){ var byCat = ex.filter(function(r){ return r.category === cat || PE_EXP_WORDS.some(function(w){ return w[1] === cat && w[0].test(paLow(r.note)); }); }); ex = byCat; }
    return pick('expenses', ex, 'expense');
  }
  var c = null, s = null, u = null, pr = null;
  try{ c = /\bsupplier\b/.test(low) ? null : paCustomerIn(low); }catch(e){}
  try{ s = paSupplierIn(low); }catch(e){}
  u = peNameHit(peAll('users').filter(function(x){ return x.active !== false; }), low);
  if(/\b(?:staff|employee|cashier|worker)\b/.test(low) && u) return { coll:'users', rec:u };
  if(s && (/\bsupplier\b/.test(low) || !c)) return { coll:'suppliers', rec:s };
  if(c) return { coll:'customers', rec:c };
  if(u) return { coll:'users', rec:u };
  try{ pr = peNameHit(peAll('products'), low); }catch(e){}
  if(pr) return { coll:'products', rec:pr };
  return null;
}
function peRecordEdit(coll, rec, p, extra){
  var never = peNever(coll, rec), spec = PE_REC[coll], a = paAgent(spec ? spec.agent : 'records') || paHere().agent;
  if(never) return { agent:a, text:a.name + ': ' + never };
  if(!spec) return null;
  if(!rec) return { agent:a, text:a.name + ': ' + tr('I could not find that') + ' ' + tr(spec.word) + '. ' + tr('Say it with its date, amount, number or name, for example: change yesterday\u2019s fuel expense to N$250.') };
  var blocked = spec.block ? spec.block(rec) : '';
  if(blocked) return { agent:a, text:a.name + ': ' + blocked };
  var key = p.field;
  if(!key && p.val && spec.money && /^(?:num|money)$/.test(peValueKind(p.val))) key = 'amount';
  if(!key && p.val && peValueKind(p.val) === 'date' && spec.directDate) key = 'date';
  if(coll === 'products' && key === 'amount') key = 'sell';
  if(!key || (!spec.fields[key] && !(key === 'date' && spec.directDate))){
    var can = Object.keys(spec.fields).map(function(k){ return tr(PE_WORD[k]); }).filter(function(v, i, l){ return l.indexOf(v) === i; });
    if(spec.directDate) can.push(tr('date'));
    return { agent:a, text:a.name + ': ' + (key ? tr('a') + ' ' + tr(spec.word) + '\u2019s ' + tr(PE_WORD[key] || key) + ' ' + tr('cannot be changed in Pesa.') : tr('what should I change on it?')) + ' ' + tr('I can change its') + ' ' + can.join(', ') + '.', lines:[spec.desc(rec)] };
  }
  if(key === 'name' && coll === 'users' && /\b(role|password|pin)\b/.test(p.low)) return { agent:a, text:a.name + ': ' + tr('roles, passwords and PINs stay your step on the staff page.') };
  if(!p.val){ _pePending = { mode:'rec', coll:coll, id:rec.id, key:key, at:Date.now() }; return { agent:a, text:a.name + ': ' + tr('what should the') + ' ' + tr(PE_WORD[key]) + ' ' + tr('of') + ' ' + spec.desc(rec) + ' ' + tr('be?') }; }
  var lines = [spec.desc(rec)], notes = [];
  if(extra) lines.push(extra);
  var oldKey = spec.money ? peRecDate(rec).slice(0, 7) : '';
  if(oldKey && peMonthFiled(oldKey)) notes.push(peMonthName(oldKey) + ' ' + tr('is filed in Accountant. The filed pack keeps its figures; reports built from now on show the change.'));
  if(key === 'date' && spec.directDate && !spec.fields.date){
    var nd = peDate(p.val); if(!nd) return { agent:a, text:a.name + ': ' + tr('I could not read') + ' "' + p.val + '" ' + tr('as a date. Say a date like 15 December or yesterday.') };
    var od = peRecDate(rec);
    if(od === nd) return { agent:a, text:a.name + ': ' + tr('it is already on') + ' ' + fmtDateNice(nd) + '.' };
    if(peMonthFiled(od.slice(0, 7)) || peMonthFiled(nd.slice(0, 7))) return { agent:a, text:a.name + ': ' + tr('that would move it into or out of a month that is filed in Accountant') + ' (' + peMonthName(peMonthFiled(od.slice(0, 7)) ? od.slice(0, 7) : nd.slice(0, 7)) + '). ' + tr('Pesa keeps filed months as they are, so I left it. You can add a new expense on the right day and remove this one yourself.'), lines:lines };
    var dl = tr('Date') + ': ' + fmtDateNice(od) + ' \u2192 ' + fmtDateNice(nd);
    return { agent:a, text:a.name + ': ' + tr('move this') + ' ' + tr(spec.word) + ' ' + tr('to') + ' ' + fmtDateNice(nd) + '? ' + tr('It changes only when you tap Change it.'), lines:lines.concat([dl]), confirmLabel:'Change it', confirm:function(){
      try{
        var keep = new Date(rec.createdAt || Date.now()), p2 = nd.split('-'), at = new Date(+p2[0], p2[1] - 1, +p2[2], keep.getHours() || 12, keep.getMinutes(), keep.getSeconds());
        refs[coll].doc(rec.id).update({ createdAt:at.toISOString() });
        logAudit('update', spec.word, rec.id, 'Blaze moved ' + spec.word + ' ' + fmtMoney(rec.amount || 0) + ' from ' + od + ' to ' + nd + ' at the owner request');
        _peLast = { coll:coll, id:rec.id, at:Date.now() }; paMark(a);
        return tr('Changed.') + ' ' + dl + '.';
      }catch(e){ return tr('Pesa did not take the change:') + ' ' + String(e && e.message || e).slice(0, 100) + '. ' + tr('Nothing was changed.'); }
    } };
  }
  var id = spec.fields[key];
  var run = function(){
    paMark(a);
    try{ closeModal(); spec.open(rec); }catch(e){ agDock(a.name + ': ' + tr('that record did not open, so nothing was changed.')); return; }
    setTimeout(function(){
      var el = document.getElementById(id), ov = el && el.closest('.overlay');
      if(!el){ agDock(a.name + ': ' + tr('I cannot see the') + ' ' + tr(PE_WORD[key]) + ' ' + tr('box on that form, so nothing was changed.')); return; }
      var nv = peValueFor(el, key, p.val);
      if(nv === ''){ agDock(a.name + ': ' + tr('I could not read') + ' "' + p.val + '" ' + tr('as a') + ' ' + peLabel(el) + '. ' + tr('Nothing was changed.')); return; }
      var ov0 = el.value, line = peLabel(el) + ': ' + peShown(el, ov0) + ' \u2192 ' + peShown(el, nv);
      if(String(ov0) === String(nv)){ agDock(a.name + ': ' + peLabel(el) + ' ' + tr('is already') + ' ' + peShown(el, nv) + '. ' + tr('Nothing to change.')); return; }
      if(PE_DATES[key] && spec.money && peMonthFiled(nv.slice(0, 7)) && !peMonthFiled(oldKey)) notes.push(peMonthName(nv.slice(0, 7)) + ' ' + tr('is filed in Accountant. The filed pack keeps its figures; reports built from now on show the change.'));
      paSetField(el, nv);
      var b = document.getElementById(spec.save) || (ov ? peSaveBtn(ov) : null), bl = b ? (String(b.textContent || 'Save').trim() || 'Save') : 'Save';
      if(!b){ agDock(a.name + ': ' + tr('changed on the form. I cannot see its Save button, so tap it yourself.'), lines.concat([line], notes)); return; }
      agDock(a.name + ': ' + tr('changed on the form, nothing is saved yet. Tap') + ' ' + bl + ' ' + tr('and I press it for you.'), lines.concat([line], notes), bl, function(){
        _peLast = { coll:coll, id:rec.id, at:Date.now() };
        paPress(a, b, bl, tr('Saved:') + ' ' + line + '.');
      });
    }, 420);
  };
  run._paSelf = true;
  return { agent:a, text:a.name + ': ' + tr('opening') + ' ' + spec.desc(rec) + ' ' + tr('to change its') + ' ' + tr(PE_WORD[key]) + ' ' + tr('to') + ' ' + p.val + '.', lines:lines.concat(notes), run:run };
}

/* ---- the edit job Blaze hands to the agents ---- */
function pePendingOn(){ return !!(_pePending && Date.now() - _pePending.at < 5 * 60000); }
/* Blaze asks the agents more than once for the same message (to see who takes it, then to act): answer the same each time */
var _peMemo = null;
function peAct(text, q){
  if(_peMemo && _peMemo.t === text && Date.now() - _peMemo.at < 4000) return _peMemo.r;
  var r = peAct0(text, q);
  _peMemo = { t:text, at:Date.now(), r:r };
  return r;
}
function peAct0(text, q){
  var pend = _pePending; _pePending = null;
  if(pend && Date.now() - pend.at < 5 * 60000 && !PE_VERB.test(String(text).trim().replace(PE_LEAD, '')) && !/^(open|go to|show|add|record|sell|press|what|how|who|why|where|when)\b/.test(q)){
    if(/^(cancel|stop|never ?mind|forget it|leave it)\b/.test(q)) return { text:tr('Cancelled. Nothing was changed.') };
    var val = String(text).trim().replace(/^(?:to|it is|it's|make it|change it to)\s+/i, '');
    if(pend.mode === 'form'){ var ov = peSheet(), el = ov && ov.querySelector('#' + pend.elId); if(el) return peFormEdit({ field:pend.key, what:'', val:val, old:'', low:paLow(text), raw:text }); }
    if(pend.mode === 'rec'){ var rec = peAll(pend.coll).find(function(x){ return x.id === pend.id; }); if(rec) return peRecordEdit(pend.coll, rec, { field:pend.key, what:'', val:val, low:paLow(text), raw:text }); }
  }
  var t = String(text || '').trim();
  if(!peLooksEdit(t)) return null;
  var p = peParse(t); if(!p) return null;
  // "change the price of bread to 12": Blaze's own price change already does this
  try{ if(p.field === 'sell' || (/\bprice\b/.test(p.low) && !peSheet())){ var pp = peAll('products').length ? peNameHit(peAll('products'), paLow(p.what)) : null; if(pp && !peSheet()) return null; } }catch(e){}
  var desc = peStripField(p.what).replace(/\b(?:of|on|for|from|in|the|my|its|it|that|this|one|go back|back)\b/g, ' ').replace(/\s+/g, ' ').trim();
  var found = desc ? peFind(p) : null, sheet = peSheet();
  if(sheet && !(found && found.rec && /^(?:expenses|supplierInvoices|supplierPayments)$/.test(found.coll))){ var f0 = peFormEdit(p, true); if(f0) return f0; }
  if(found && (found.rec || peNever(found.coll, null) || PE_REC[found.coll])){
    if(!found.rec && peNever(found.coll, null)){
      if(peSheet() && /^(?:invoice|invoices|quote)$/.test(desc)) return peFormEdit(p);
      return peRecordEdit(found.coll, null, p);
    }
    var ex = found.many > 1 ? tr('I picked the newest of') + ' ' + found.many + '. ' + tr('Say its date or amount if you meant another one.') : '';
    return peRecordEdit(found.coll, found.rec, p, ex);
  }
  if(peSheet()){ var fr = peFormEdit(p); if(fr) return fr; }
  if(p.back || !desc){
    var last = peRecent();
    if(last) return peRecordEdit(last.coll, last.rec, p);
    return { text:tr('I am not sure which one you mean. Open it first, or say which one, for example: change yesterday\u2019s fuel expense to N$250.') };
  }
  return null;
}
(function(){
  if(typeof paPre !== 'function') return;
  var pre = paPre;
  paPre = function(text, q){
    var r = null; try{ r = peAct(text, q); }catch(e){ r = null; }
    return r || pre(text, q);
  };
  /* in the Blaze bar an edit goes to the agents even while an invoice or quote is being built */
  if(typeof agDockSay === 'function'){
    var ds = agDockSay;
    agDockSay = function(text){
      try{
        if(State.session && typeof _bzJob !== 'undefined' && _bzJob && !_bzJob.mail && (pePendingOn() || !_bzJob.field && peLooksEdit(text))){
          var r = agentParse(text);
          if(r && !/^(I did not understand|I am not sure)/.test(r.text || '')){ paExec(r, null); return; }
        }
      }catch(e){}
      return ds.apply(this, arguments);
    };
  }
  if(typeof agJobMatch === 'function'){ var jm = agJobMatch; agJobMatch = function(t){ try{ if(pePendingOn() || peLooksEdit(t) && /\b(?:to|not|instead)\b/i.test(t)) return null; }catch(e){} return jm(t); }; }
  if(typeof agFormMatch === 'function'){ var fm = agFormMatch; agFormMatch = function(t){ try{ if(pePendingOn() || peLooksEdit(t)) return null; }catch(e){} return fm(t); }; }
})();
