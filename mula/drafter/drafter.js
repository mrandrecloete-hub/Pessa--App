/* Mula Pride Documents: drafts letters, quotations, invoices, proposals, members' resolutions, memos, notices and blank pages
   on the Mula Pride Technologies CC letterhead, as PDF (jsPDF) and Word (template.docx filled with JSZip).
   Everything runs on this device. Documents, settings, the stamp and the Blaze key are kept in this browser only.
   The stamp picture is not part of the website: the owner loads it once in Settings. */
'use strict';
(function(){
var VER = '2026.12.27a';
var K_DOCS = 'mpd_docs_v1', K_SET = 'mpd_settings_v1', K_STAMP = 'mpd_stamp_v1', K_BZ = 'mpd_blaze_v1', K_CUR = 'mpd_current_v1';
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); }
function load(k, d){ try{ var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }catch(e){ return d; } }
function store(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ toast('This device has no room left to save. Remove old documents and try again.'); return false; } }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
var _tt;
function toast(t){ var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(_tt); _tt = setTimeout(function(){ e.classList.remove('on'); }, 3200); }

/* ---------------- dates and money (no time zones: a date is only year, month, day) ---------------- */
var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function parseD(s){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? { y:+m[1], m:+m[2], d:+m[3] } : null; }
function addDays(s, n){ var p = parseD(s); if(!p) return ''; var d = new Date(Date.UTC(p.y, p.m - 1, p.d + Number(n || 0))); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
function longD(s){ var p = parseD(s); return p ? p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y : ''; }
function stampD(s){ var p = parseD(s); return p ? ('0' + p.d).slice(-2) + ' ' + MONTHS[p.m - 1].slice(0, 3).toUpperCase() + ' ' + p.y : ''; }
function num(v){ var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
function cents(n){ return Math.round(n * 100); }
function money(c){ var neg = c < 0; c = Math.abs(Math.round(c)); var s = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (neg ? '-' : '') + s + '.' + ('0' + (c % 100)).slice(-2); }
function qtyS(q){ return (Math.round(q * 1000) / 1000).toString(); }

/* ---------------- settings ---------------- */
var DEF = {
  company:'Mula Pride Technologies CC', regNo:'CC/2026/14761', addr1:'Unit 30, La Rene Complex', addr2:'Kleine Kuppe, Windhoek, Namibia',
  postal:'P O Box 3428, Rehoboth, Namibia', phone:'+264 83 676 8512 (WhatsApp)', email:['mulapride', 'pesanamibia.com'].join('@'), tagline:'Software  \u2022  Systems  \u2022  Proudly Namibian',
  signName:'Bjorn Van Rensburg', signTitle:'Founder and CEO', members:'Bjorn Andre Van Rensburg (100% members\u2019 interest)',
  vatNo:'', vatRate:'15', bank:'', dueDays:'14', validDays:'30',
  quoteTerms:'This quotation is valid until the date shown. Prices are in Namibian dollars (N$). Work starts once you accept the quotation in writing.',
  invoiceTerms:'Payment is due by the due date shown. Please use the invoice number as your payment reference.'
};
var S = Object.assign({}, DEF, load(K_SET, {}));
function saveSet(){ store(K_SET, S); }
var BZ = Object.assign({ url:'https://laptop-rr3qb1vb.taildfcea3.ts.net', key:'' }, load(K_BZ, {}));

/* ---------------- document types ---------------- */
var TYPES = [
  { k:'letter', label:'Letter', pre:'LET' }, { k:'quote', label:'Quotation', pre:'QUO' }, { k:'invoice', label:'Invoice', pre:'INV' },
  { k:'proposal', label:'Proposal', pre:'PRO' }, { k:'resolution', label:'Resolution', pre:'RES' }, { k:'memo', label:'Memo or notice', pre:'MEM' },
  { k:'blank', label:'Blank page', pre:'DOC' }
];
function T(k){ return TYPES.filter(function(t){ return t.k === k; })[0] || TYPES[0]; }

/* starter texts: facts we do not know are left in [square brackets] */
var TPL = {
  letter:[
    ['Introduce Mula Pride', 'Introduction of Mula Pride Technologies', 'I would like to introduce Mula Pride Technologies CC, a Namibian software company based in Windhoek. We build practical software for Namibian businesses, including Pesa, our shop management and point of sale system, and RoyalStay, our hospitality system for lodges and guesthouses.\n\nWe also design custom systems, websites and business tools, and we help teams set them up and use them well.\n\nI believe we could help [company name] with [what they need]. I would welcome the chance to visit you, understand how you work today, and show you a short demonstration with no obligation.\n\nPlease feel free to contact me on the number or email address above.'],
    ['Follow up after a meeting', 'Follow up on our meeting of [date]', 'Thank you for taking the time to meet with me on [date]. I enjoyed learning more about [company name] and how you [what they do].\n\nAs discussed, the next steps are:\n\n- [first step]\n- [second step]\n- [third step]\n\nI will [what you will do] by [date]. Please let me know if anything has changed on your side.'],
    ['Payment reminder', 'Reminder: invoice [invoice number]', 'Our records show that invoice [invoice number] dated [invoice date] for N$ [amount] is still open. The due date was [due date].\n\nIf you have already paid, thank you, and please send us the proof of payment so we can update our records. If not, we kindly ask that you settle the amount by [new date].\n\nPlease contact me if you have any questions about the invoice.'],
    ['Thank you', 'Thank you', 'Thank you for [reason]. We truly appreciate your support of Mula Pride Technologies.\n\n[One or two sentences about what it meant or what comes next.]\n\nWe look forward to working with you again.'],
    ['Confirm an appointment', 'Confirmation of our appointment on [date]', 'This letter confirms our appointment on [date] at [time] at [place].\n\nThe purpose of the meeting is [purpose]. [Name] will attend on behalf of Mula Pride Technologies.\n\nPlease let me know if you need to change the date or time.'],
    ['Confirm we will do the work', 'Confirmation of appointment: [project name]', 'Thank you for choosing Mula Pride Technologies CC for [project name]. This letter confirms that we will [scope of work in one sentence].\n\nThe work starts on [start date] and we plan to finish by [end date]. The agreed price is N$ [amount], as set out in quotation [quotation number].\n\nPlease sign a copy of this letter and return it to us to confirm.']
  ],
  quote:[
    ['Software or system', '', 'Thank you for your enquiry. Here is our quotation for [what you will build or supply].'],
    ['Website', '', 'Thank you for your enquiry. Here is our quotation for a website for [company name], including design, setup and [extras].']
  ],
  invoice:[
    ['Thank you note', '', 'Thank you for your business.'],
    ['Deposit invoice', '', 'This invoice is for the [50%] deposit on [project name], as agreed in quotation [quotation number].']
  ],
  proposal:[
    ['System build proposal', 'Proposal: [system name] for [company name]', '## Introduction\n\nMula Pride Technologies CC is a Namibian software company in Windhoek. This proposal sets out how we would build [system name] for [company name].\n\n## What you told us\n\n- [need or problem one]\n- [need or problem two]\n- [need or problem three]\n\n## What we will build\n\n[Describe the system in plain words.]\n\n## How it will work\n\n1. [step one]\n2. [step two]\n3. [step three]\n\n## Timeline\n\n[Number] weeks from the date you accept, in these stages: [stages].\n\n## Support and aftercare\n\n[What support you give after delivery and for how long.]\n\n## Next steps\n\nIf you are happy with this proposal, please confirm in writing and we will send the quotation and the start date.']
  ],
  resolution:[
    ['Open a bank account', 'Opening of a bank account', 'The corporation opens a business bank account with [bank name] in the name of Mula Pride Technologies CC.\n\n[Bjorn Andre Van Rensburg] is authorised to sign all documents needed to open and run the account, and to act alone on the account.'],
    ['Appoint an accounting officer', 'Appointment of an accounting officer', 'The corporation appoints [name of accounting officer or firm], [membership or practice number], as the accounting officer of the corporation with effect from [date].'],
    ['Change the address', 'Change of the registered address', 'The registered address of the corporation changes to [new address] with effect from [date].\n\nThe member is authorised to sign and file the documents needed to record the change.'],
    ['Authorise someone to sign', 'Authority to sign', '[Name], [ID number or position], is authorised to sign [type of documents] on behalf of the corporation, from [date] until [date or until withdrawn in writing].']
  ],
  memo:[
    ['Memo to the team', 'Subject of the memo', '[Write the message here.]\n\nPlease contact me if you have any questions.'],
    ['Office closed notice', 'Office closed', 'Please note that the offices of Mula Pride Technologies CC will be closed from [date] and will open again on [date].\n\nFor anything urgent during this time, please send a WhatsApp message to the number above.']
  ],
  blank:[]
};

/* ---------------- current document ---------------- */
function blankDoc(type){
  var d = { id:uid(), type:type, date:today(), number:'', yourRef:'', toName:'', toTitle:'', toCompany:'', toAddress:'', toEmail:'', toPhone:'',
    salutation:'', subject:'', body:'', items:[{ desc:'', qty:'1', price:'' }], discount:'', terms:'', closing:'Yours faithfully,', validUntil:'', dueDate:'',
    signName:S.signName, signTitle:S.signTitle, optSign:true, optStamp:true, optAccept:true, optBank:true,
    memoKind:'Memo', memoTo:'', memoFrom:S.signName + ', ' + S.signTitle, memoCc:'', resKind:'written', resPlace:'Windhoek', members:S.members, created:Date.now(), updated:Date.now() };
  if(type === 'quote'){ d.validUntil = addDays(d.date, S.validDays); d.terms = S.quoteTerms; }
  if(type === 'invoice'){ d.dueDate = addDays(d.date, S.dueDays); d.terms = S.invoiceTerms; d.optSign = false; }
  if(type === 'memo'){ d.optSign = false; d.optStamp = false; }
  if(type === 'blank'){ d.optSign = false; d.optStamp = false; d.closing = ''; }
  if(type === 'proposal') d.items = [];
  d.number = nextNumber(type, d.date, d.id);
  return d;
}
function nextNumber(type, date, selfId){
  var p = parseD(date) || parseD(today()), pre = 'MPT-' + T(type).pre + '-' + p.y + '-', max = 0;
  load(K_DOCS, []).forEach(function(x){ if(x.id === selfId) return; var n = String(x.number || ''); if(n.indexOf(pre) === 0){ var v = parseInt(n.slice(pre.length), 10); if(v > max) max = v; } });
  return pre + ('00' + (max + 1)).slice(-3);
}
var D = load(K_CUR, null) || blankDoc('letter');
if(!D.items) D.items = [];
function keepCur(){ D.updated = Date.now(); store(K_CUR, D); }

/* ---------------- the form ---------------- */
function fld(k, label, o){ o = o || {}; return Object.assign({ k:k, label:label }, o); }
function spec(t){
  var s = [], doc = [fld('number', t === 'invoice' ? 'Invoice number' : t === 'quote' ? 'Quotation number' : 'Our reference'), fld('date', 'Date', { kind:'date' })];
  if(t === 'quote') doc.push(fld('validUntil', 'Valid until', { kind:'date' }));
  if(t === 'invoice') doc.push(fld('dueDate', 'Due date', { kind:'date' }));
  if(t === 'letter' || t === 'quote' || t === 'invoice' || t === 'proposal') doc.push(fld('yourRef', t === 'invoice' ? 'Your order or reference (optional)' : 'Your reference (optional)'));
  if(t === 'memo') doc.unshift(fld('memoKind', 'Kind', { kind:'select', opts:['Memo', 'Notice'] }));
  if(t === 'resolution'){ doc.push(fld('resKind', 'How it is passed', { kind:'select', opts:[['written', 'Written resolution, signed by the members'], ['meeting', 'At a meeting of the members']] })); doc.push(fld('resPlace', 'Place')); }
  s.push({ h:'Document', f:doc });
  if(t === 'letter' || t === 'quote' || t === 'invoice' || t === 'proposal'){
    var to = [fld('toName', 'Name of the person'), fld('toTitle', 'Their title or position'), fld('toCompany', 'Company'), fld('toAddress', 'Address (one line each)', { kind:'area', rows:3 })];
    if(t !== 'letter'){ to.push(fld('toEmail', 'Email')); to.push(fld('toPhone', 'Phone')); }
    s.push({ h:t === 'invoice' ? 'Bill to' : t === 'quote' ? 'Quotation for' : t === 'proposal' ? 'Prepared for' : 'To', f:to });
  }
  if(t === 'memo') s.push({ h:'Who', f:[fld('memoTo', 'To'), fld('memoFrom', 'From'), fld('memoCc', 'Copy to (optional)', { wide:true })] });
  if(t === 'resolution') s.push({ h:'Members', f:[fld('members', 'Members (one per line)', { kind:'area', rows:3, wide:true, hint:'Your founding statement (CC1) lists one member with 100% interest. Add a line for each member if that changes.' })] });
  var main = [];
  if(t === 'letter'){ main.push(fld('salutation', 'Greeting', { ph:'Dear Mr Shikongo,', hint:'Left empty, it uses "Dear" and the name above.' })); }
  if(t !== 'quote' && t !== 'invoice') main.push(fld('subject', t === 'proposal' ? 'Proposal title' : t === 'resolution' ? 'What the resolution is about' : t === 'blank' ? 'Heading (optional)' : 'Subject', { wide:true }));
  var bl = { letter:'Letter text', quote:'Note above the items (optional)', invoice:'Note (optional)', proposal:'Proposal text', resolution:'What is resolved (one point per paragraph)', memo:'Message', blank:'Text' }[t];
  main.push(fld('body', bl, { kind:'area', rows:t === 'quote' || t === 'invoice' ? 3 : 12, wide:true, body:true,
    hint:'Leave an empty line between paragraphs. Start a line with "- " for a bullet, "1. " for a numbered point' + (t === 'proposal' || t === 'blank' || t === 'letter' ? ', or "## " for a heading' : '') + '.' }));
  s.push({ h:t === 'quote' || t === 'invoice' ? 'Note' : 'Content', f:main, tools:true });
  if(t === 'quote' || t === 'invoice' || t === 'proposal') s.push({ h:t === 'proposal' ? 'Price table (optional)' : 'Items', items:true });
  if(t === 'quote' || t === 'invoice' || t === 'proposal') s.push({ h:'Terms', f:[fld('terms', t === 'invoice' ? 'Payment terms' : 'Terms', { kind:'area', rows:3, wide:true })] });
  var end = [];
  if(t === 'letter' || t === 'proposal' || t === 'blank' || (t === 'memo' && D.memoKind === 'Notice')) end.push(fld('closing', 'Closing line', { ph:'Yours faithfully,' }));
  end.push(fld('signName', 'Signed by')); end.push(fld('signTitle', 'Title'));
  var ops = [];
  if(t !== 'resolution') ops.push(fld('optSign', 'Signature line (you sign it yourself)', { kind:'check' }));
  ops.push(fld('optStamp', 'Company stamp', { kind:'check' }));
  if(t === 'quote') ops.push(fld('optAccept', 'Space for the client to accept', { kind:'check' }));
  if(t === 'invoice') ops.push(fld('optBank', 'Banking details', { kind:'check' }));
  s.push({ h:'Sign off', f:end.concat(ops) });
  return s;
}
function fieldHtml(f){
  var v = D[f.k], id = 'f_' + f.k, w = f.wide || f.kind === 'area' ? ' wide' : '';
  if(f.kind === 'check') return '<label class="chk wide"><input type="checkbox" id="' + id + '" data-k="' + f.k + '"' + (v ? ' checked' : '') + '> ' + esc(f.label) + '</label>';
  var lab = '<span>' + esc(f.label) + '</span>', inp;
  if(f.kind === 'area') inp = '<textarea id="' + id + '" data-k="' + f.k + '" rows="' + (f.rows || 3) + '"' + (f.body && (f.rows || 3) > 6 ? ' class="body"' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>' + esc(v) + '</textarea>';
  else if(f.kind === 'select') inp = '<select id="' + id + '" data-k="' + f.k + '">' + f.opts.map(function(o){ var a = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(a[0]) + '"' + (a[0] === v ? ' selected' : '') + '>' + esc(a[1]) + '</option>'; }).join('') + '</select>';
  else inp = '<input id="' + id + '" data-k="' + f.k + '" type="' + (f.kind === 'date' ? 'date' : 'text') + '" value="' + esc(v) + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>';
  return '<label class="f' + w + '">' + lab + inp + (f.hint ? '<small class="hint">' + esc(f.hint) + '</small>' : '') + '</label>';
}
function renderTypes(){
  $('#types').innerHTML = TYPES.map(function(t){ return '<button type="button" role="radio" aria-checked="' + (t.k === D.type) + '" data-type="' + t.k + '" class="' + (t.k === D.type ? 'on' : '') + '">' + esc(t.label) + '</button>'; }).join('');
}
function renderForm(){
  renderTypes();
  var h = spec(D.type).map(function(sec){
    var inner = '';
    if(sec.items) inner = itemsHtml();
    else inner = '<div class="grid">' + sec.f.map(fieldHtml).join('') + '</div>';
    var tools = '';
    if(sec.tools){
      var tp = TPL[D.type] || [];
      tools = '<div class="tools">' + (tp.length ? '<select id="tplSel" aria-label="Start from a template"><option value="">Start from a template</option>' + tp.map(function(x, i){ return '<option value="' + i + '">' + esc(x[0]) + '</option>'; }).join('') + '</select>' : '') +
        '<button type="button" class="btn ghost sm" id="bBlaze">Draft with Blaze</button></div>';
    }
    return '<div class="card"><div class="row" style="justify-content:space-between;margin:0 0 8px"><h3 style="margin:0">' + esc(sec.h) + '</h3>' + tools + '</div>' + inner + '</div>';
  }).join('');
  $('#form').innerHTML = h;
  updTotals(); stampWarn();
}
function itemsHtml(){
  var rows = D.items.map(function(it, i){
    var a = cents(num(it.qty) * num(it.price));
    return '<tr data-i="' + i + '"><td><input data-it="desc" value="' + esc(it.desc) + '" placeholder="What you supply" aria-label="Description"></td>' +
      '<td class="n"><input data-it="qty" inputmode="decimal" value="' + esc(it.qty) + '" aria-label="Quantity"></td>' +
      '<td class="p"><input data-it="price" inputmode="decimal" value="' + esc(it.price) + '" placeholder="0.00" aria-label="Unit price in N$"></td>' +
      '<td class="a" data-amt>' + (it.desc || it.price ? 'N$ ' + money(a) : '') + '</td><td class="d"><button type="button" data-del="' + i + '" aria-label="Remove this line">\u2715</button></td></tr>';
  }).join('');
  var disc = D.type === 'proposal' ? '' : '<label class="f" style="max-width:220px;margin-left:auto"><span>Discount in N$ (optional)</span><input data-k="discount" id="f_discount" inputmode="decimal" value="' + esc(D.discount) + '"></label>';
  return '<table class="items"><thead><tr><th>Description</th><th>Qty</th><th>Unit price (N$)</th><th style="text-align:right">Amount</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="row"><button type="button" class="btn ghost sm" id="addItem">Add a line</button></div>' + disc + '<div class="totals" id="totals"></div>' +
    (D.type !== 'proposal' && !S.vatNo ? '<p class="hint">No VAT is added, because no VAT number is saved in Settings.</p>' : '');
}
function calc(d){
  var sub = 0; (d.items || []).forEach(function(it){ if(String(it.desc || '').trim() || num(it.price)) sub += cents(num(it.qty) * num(it.price)); });
  var disc = d.type === 'proposal' ? 0 : Math.min(cents(num(d.discount)), sub), net = sub - disc, vatOn = !!String(S.vatNo || '').trim() && d.type !== 'proposal';
  var vat = vatOn ? Math.round(net * num(S.vatRate) / 100) : 0;
  return { sub:sub, disc:disc, net:net, vatOn:vatOn, vat:vat, total:net + vat };
}
function updTotals(){
  var e = $('#totals'); if(!e) return; var c = calc(D);
  e.innerHTML = 'Subtotal N$ ' + money(c.sub) + (c.disc ? '<br>Discount N$ -' + money(c.disc) : '') + (c.vatOn ? '<br>VAT ' + esc(S.vatRate) + '% N$ ' + money(c.vat) : '') + '<br><b>Total N$ ' + money(c.total) + '</b>';
  $$('#form tr[data-i]').forEach(function(tr){ var it = D.items[+tr.dataset.i]; if(!it) return; tr.querySelector('[data-amt]').textContent = (it.desc || it.price) ? 'N$ ' + money(cents(num(it.qty) * num(it.price))) : ''; });
}
function stampWarn(){ var w = $('#stampWarn'); w.hidden = !(D.optStamp && !load(K_STAMP, null)); }

function onInput(e){
  var t = e.target;
  if(t.dataset.it){ var i = +t.closest('tr').dataset.i; D.items[i][t.dataset.it] = t.value; updTotals(); keepCur(); return; }
  var k = t.dataset.k; if(!k) return;
  D[k] = t.type === 'checkbox' ? t.checked : t.value;
  if(k === 'date'){ var dd = $('#f_dueDate'), vu = $('#f_validUntil');
    if(dd && D.type === 'invoice'){ D.dueDate = addDays(D.date, S.dueDays); dd.value = D.dueDate; }
    if(vu && D.type === 'quote'){ D.validUntil = addDays(D.date, S.validDays); vu.value = D.validUntil; } }
  if(k === 'discount') updTotals();
  if(k === 'optStamp') stampWarn();
  keepCur();
  if(k === 'memoKind'){ if(D.memoKind === 'Notice'){ D.optSign = true; D.optStamp = true; if(!D.closing) D.closing = ''; } renderForm(); }
}
function onClick(e){
  var t = e.target;
  if(t.dataset.type){ switchType(t.dataset.type); return; }
  if(t.id === 'addItem'){ D.items.push({ desc:'', qty:'1', price:'' }); keepCur(); renderForm(); var ins = $$('#form tr[data-i] input[data-it=desc]'); if(ins.length) ins[ins.length - 1].focus(); return; }
  if(t.dataset.del != null){ D.items.splice(+t.dataset.del, 1); keepCur(); renderForm(); return; }
  if(t.id === 'bBlaze'){ openBlaze(); return; }
  if(t.dataset.go){ showTab(t.dataset.go); }
}
function switchType(k){
  if(k === D.type) return;
  var keep = ['toName', 'toTitle', 'toCompany', 'toAddress', 'toEmail', 'toPhone', 'yourRef', 'subject', 'body', 'date'];
  var empty = !D.body.trim() && !D.subject.trim() && !D.toName.trim();
  var n = blankDoc(k);
  var longText = function(k){ return k !== 'quote' && k !== 'invoice'; };
  if(!empty) keep.forEach(function(x){ if((x === 'body' || x === 'subject') && longText(k) !== longText(D.type)) return; n[x] = D[x]; });
  if(k === 'quote' || k === 'invoice' || k === 'proposal'){ var its = (D.items || []).filter(function(i){ return String(i.desc || '').trim(); }); if(its.length) n.items = its; }
  n.number = nextNumber(k, n.date, n.id);
  if(k === 'invoice') n.dueDate = addDays(n.date, S.dueDays);
  if(k === 'quote') n.validUntil = addDays(n.date, S.validDays);
  D = n; keepCur(); renderForm();
}
function onChange(e){
  if(e.target.id === 'tplSel'){
    var i = e.target.value; if(i === '') return; var x = TPL[D.type][+i];
    if(D.body.trim() && !confirm('Replace the text you have with this template?')){ e.target.value = ''; return; }
    if(x[1]) D.subject = x[1]; D.body = x[2]; keepCur(); renderForm(); toast('Template added. Fill in the parts in [square brackets].');
  }
}

/* ---------------- saved documents ---------------- */
function saveDoc(quiet){
  var all = load(K_DOCS, []), i = -1;
  all.forEach(function(x, j){ if(x.id === D.id) i = j; });
  D.updated = Date.now();
  var copy = JSON.parse(JSON.stringify(D));
  if(i >= 0) all[i] = copy; else all.unshift(copy);
  if(store(K_DOCS, all) && !quiet) toast('Saved on this device.');
  keepCur();
}
function docTitle(x){ return (x.subject || x.toCompany || x.toName || x.memoTo || 'Untitled').trim(); }
function renderList(){
  var q = ($('#q').value || '').toLowerCase(), all = load(K_DOCS, []).sort(function(a, b){ return b.updated - a.updated; });
  var rows = all.filter(function(x){ return !q || [x.number, x.subject, x.toName, x.toCompany, T(x.type).label].join(' ').toLowerCase().indexOf(q) >= 0; });
  $('#docList').innerHTML = rows.length ? rows.map(function(x){
    var c = (x.type === 'quote' || x.type === 'invoice') ? ' \u2022 N$ ' + money(calc(x).total) : '';
    return '<div class="doc"><div class="m"><span class="tag">' + esc(T(x.type).label) + '</span><b>' + esc(docTitle(x)) + '</b><small>' + esc(x.number) + ' \u2022 ' + esc(longD(x.date)) + c + '</small></div>' +
      '<button class="btn ghost sm" data-open="' + x.id + '">Open</button><button class="btn ghost sm" data-copy="' + x.id + '">Copy</button><button class="btn ghost sm" data-rm="' + x.id + '" aria-label="Delete">\u2715</button></div>';
  }).join('') : '<p class="muted">' + (all.length ? 'Nothing matches that search.' : 'No saved documents yet. Make one under New and tap Save draft or Download.') + '</p>';
}
function listClick(e){
  var t = e.target, all = load(K_DOCS, []), id = t.dataset.open || t.dataset.copy || t.dataset.rm; if(!id) return;
  var x = all.filter(function(d){ return d.id === id; })[0]; if(!x) return;
  if(t.dataset.open){ D = JSON.parse(JSON.stringify(x)); if(!D.items) D.items = []; keepCur(); showTab('edit'); renderForm(); }
  else if(t.dataset.copy){ var n = JSON.parse(JSON.stringify(x)); n.id = uid(); n.date = today(); n.number = nextNumber(n.type, n.date, n.id); n.created = n.updated = Date.now();
    if(n.type === 'invoice') n.dueDate = addDays(n.date, S.dueDays); if(n.type === 'quote') n.validUntil = addDays(n.date, S.validDays);
    D = n; keepCur(); showTab('edit'); renderForm(); toast('Copy made with a new number and today\u2019s date. It is saved when you tap Save draft.'); }
  else if(t.dataset.rm){ if(!confirm('Delete "' + docTitle(x) + '" (' + x.number + ') from this device? This cannot be undone.')) return; store(K_DOCS, all.filter(function(d){ return d.id !== id; })); renderList(); toast('Deleted.'); }
}

/* ---------------- settings tab ---------------- */
var SET_UI = {
  setCompany:[['company', 'Company name'], ['regNo', 'Registration number'], ['addr1', 'Street address, line 1'], ['addr2', 'Street address, line 2'], ['postal', 'Postal address'], ['phone', 'Phone'], ['email', 'Email'], ['tagline', 'Line under the name']],
  setSigner:[['signName', 'Name'], ['signTitle', 'Title'], ['members', 'Members for resolutions (one per line)', 'area']],
  setMoney:[['vatNo', 'VAT number (leave empty if not registered for VAT)'], ['vatRate', 'VAT rate in %'], ['dueDays', 'Invoices due after (days)'], ['validDays', 'Quotations valid for (days)'], ['bank', 'Banking details for invoices (one per line)', 'area'], ['invoiceTerms', 'Usual payment terms', 'area'], ['quoteTerms', 'Usual quotation terms', 'area']],
  setBlaze:[['url', 'Blaze computer address', 'bz'], ['key', 'Blaze key', 'bzkey']]
};
function renderSettings(){
  Object.keys(SET_UI).forEach(function(box){
    $('#' + box).innerHTML = SET_UI[box].map(function(r){
      var k = r[0], kind = r[2], v = kind === 'bz' || kind === 'bzkey' ? BZ[k] : S[k];
      var inp = kind === 'area' ? '<textarea data-s="' + k + '" rows="3">' + esc(v) + '</textarea>' :
        '<input data-s="' + k + '"' + (kind ? ' data-bz="1"' : '') + ' type="' + (kind === 'bzkey' ? 'password' : 'text') + '" value="' + esc(v) + '"' + (kind === 'bzkey' ? ' autocomplete="off" placeholder="Paste the key, or the Blaze key link from Pesa"' : '') + '>';
      return '<label class="f' + (kind === 'area' ? ' wide' : '') + '"><span>' + esc(r[1]) + '</span>' + inp + '</label>';
    }).join('');
  });
  $('#stampDate').checked = load(K_STAMP, {}) ? (load(K_STAMP, {}) || {}).dated !== false : true;
  drawStampPreview();
}
function setInput(e){
  var t = e.target, k = t.dataset.s; if(!k) return;
  if(t.dataset.bz){
    var v = t.value.trim(), m = /#pesaai=([A-Za-z0-9_\-]+)/.exec(v);
    if(m){ try{ var o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((m[1].length + 3) % 4))))); if(o.s) BZ.url = o.s; if(o.sk) BZ.key = o.sk; store(K_BZ, BZ); renderSettings(); toast('Blaze address and key taken from the link.'); return; }catch(x){} }
    BZ[k] = v; store(K_BZ, BZ); return;
  }
  S[k] = t.value; saveSet();
}

/* ---------------- stamp ---------------- */
/* the box that holds the date, as parts of the picture (measured on the owner's own stamp, 682 x 390 pixels) */
var SB = { x0:75 / 682, x1:611 / 682, y0:175 / 390, y1:293 / 390, cx:343 / 682, cy:234 / 390, cap:79 / 390, w:441 / 682 };
var _stampImg = null, _stampSrc = '';
function stampRec(){ return load(K_STAMP, null); }
function getStampImg(){
  var r = stampRec(); if(!r || !r.src) return Promise.resolve(null);
  if(_stampImg && _stampSrc === r.src) return Promise.resolve(_stampImg);
  return new Promise(function(res){ var im = new Image(); im.onload = function(){ _stampImg = im; _stampSrc = r.src; res(im); }; im.onerror = function(){ res(null); }; im.src = r.src; });
}
var _dateFont = null;
function dateFont(){ if(!_dateFont){ var ff = new FontFace('MPStampDate', 'url(assets/stamp-date.ttf)'); _dateFont = ff.load().then(function(f){ document.fonts.add(f); return true; }, function(){ return false; }); } return _dateFont; }
/* the stamp as a PNG with this document's date written in the date box */
function stampPng(dateStr){
  return Promise.all([getStampImg(), dateFont()]).then(function(a){
    var im = a[0]; if(!im) return null;
    var r = stampRec() || {}, c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    var g = c.getContext('2d'); g.drawImage(im, 0, 0);
    if(r.dated !== false && dateStr){
      var W = c.width, H = c.height;
      g.clearRect(SB.x0 * W, SB.y0 * H, (SB.x1 - SB.x0) * W, (SB.y1 - SB.y0) * H);
      var px = SB.cap * H / 0.711; g.font = '700 ' + px + 'px MPStampDate, "Arial Narrow", sans-serif';
      var ref = g.measureText('22 DEC 2026').width, sx = (SB.w * W) / ref, tw = g.measureText(dateStr).width * sx;
      g.save(); g.fillStyle = '#111114'; g.translate(SB.cx * W - tw / 2, SB.cy * H + SB.cap * H / 2); g.scale(sx, 1); g.fillText(dateStr, 0, 0); g.restore();
    }
    return { url:c.toDataURL('image/png'), w:c.width, h:c.height };
  });
}
function drawStampPreview(){
  var cv = $('#stampPrev'), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  stampPng(stampD(today())).then(function(s){
    if(!s){ g.fillStyle = '#777'; g.font = '15px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('No stamp on this device yet', cv.width / 2, cv.height / 2); g.textAlign = 'left'; return; }
    var im = new Image(); im.onload = function(){ var k = Math.min(cv.width / im.width, cv.height / im.height); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, (cv.width - im.width * k) / 2, (cv.height - im.height * k) / 2, im.width * k, im.height * k); }; im.src = s.url;
  });
}
function stampFile(e){
  var f = e.target.files && e.target.files[0]; if(!f) return;
  if(f.size > 4 * 1024 * 1024){ toast('That picture is too big. Use the stamp PNG file.'); return; }
  var fr = new FileReader();
  fr.onload = function(){
    var im = new Image();
    im.onload = function(){
      var k = Math.min(1, 900 / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      var rat = c.width / c.height;
      if(!store(K_STAMP, { src:c.toDataURL('image/png'), dated:Math.abs(rat - 682 / 390) < 0.08 ? $('#stampDate').checked : false, at:Date.now() })) return;
      _stampImg = null; $('#stampDate').checked = stampRec().dated; drawStampPreview(); stampWarn();
      toast(stampRec().dated ? 'Stamp saved on this device. Each document gets its own date in the stamp.' : 'Stamp saved on this device. Its shape is not the plain dated stamp, so its own date is left as it is.');
    };
    im.src = fr.result;
  };
  fr.readAsDataURL(f); e.target.value = '';
}

/* ---------------- assets for the PDF ---------------- */
var _assets = null;
function b64(buf){ var s = '', b = new Uint8Array(buf), n = 0x8000; for(var i = 0; i < b.length; i += n) s += String.fromCharCode.apply(null, b.subarray(i, i + n)); return btoa(s); }
function getAssets(){
  if(_assets) return _assets;
  function bin(u){ return fetch(u).then(function(r){ if(!r.ok) throw new Error(u); return r.arrayBuffer(); }); }
  _assets = Promise.all([bin('../fonts/Inter-Regular.ttf'), bin('../fonts/Inter-Bold.ttf'), bin('../fonts/Montserrat-Bold.ttf'), bin('assets/eagle.jpg'),
    document.fonts.load('400 12px Inter'), document.fonts.load('700 12px Inter'), document.fonts.load('700 12px MontB')]).then(function(a){
    var eagle = new Image(), url = 'data:image/jpeg;base64,' + b64(a[3]);
    return new Promise(function(res){ eagle.onload = function(){ res({ R:b64(a[0]), B:b64(a[1]), M:b64(a[2]), eagleUrl:url, eagle:eagle }); }; eagle.src = url; });
  });
  _assets.catch(function(){ _assets = null; });
  return _assets;
}
function newPdf(A){
  var doc = new window.jspdf.jsPDF({ unit:'mm', format:'a4', compress:true });
  doc.addFileToVFS('Inter-Regular.ttf', A.R); doc.addFont('Inter-Regular.ttf', 'Inter', 'normal');
  doc.addFileToVFS('Inter-Bold.ttf', A.B); doc.addFont('Inter-Bold.ttf', 'Inter', 'bold');
  doc.addFileToVFS('Montserrat-Bold.ttf', A.M); doc.addFont('Montserrat-Bold.ttf', 'Mont', 'bold');
  return doc;
}
var FONTS = { R:['Inter', 'normal'], B:['Inter', 'bold'], M:['Mont', 'bold'] };

/* ---------------- layout: the document becomes pages of simple drawing steps, used by both the preview and the PDF ---------------- */
var PW = 210, PH = 297, LM = 20, RM = 190, CW = 170, TOP1 = 48, TOP2 = 30, BOT = 272;
var C = { ink:[29, 29, 34], grey:[95, 98, 112], red:[215, 28, 39], black:[11, 11, 14], silver:[196, 200, 211], tag:[255, 75, 85], line:[220, 221, 227], white:[255, 255, 255], soft:[246, 246, 248] };
var PT = 0.3528;
function Layout(mdoc, stamp){
  var L = this; L.m = mdoc; L.pages = []; L.stamp = stamp; L.newPage(true);
}
Layout.prototype = {
  tw:function(s, f, size){ var F = FONTS[f]; this.m.setFont(F[0], F[1]); this.m.setFontSize(size); return this.m.getTextWidth(String(s)); },
  op:function(o){ this.cur.push(o); },
  text:function(s, x, y, f, size, col, al){ if(s === '' || s == null) return; this.op({ t:'text', s:String(s), x:x, y:y, f:f, size:size, c:col || C.ink, al:al || 'left' }); },
  rect:function(x, y, w, h, col){ this.op({ t:'rect', x:x, y:y, w:w, h:h, c:col }); },
  line:function(x1, y1, x2, y2, col, w){ this.op({ t:'line', x1:x1, y1:y1, x2:x2, y2:y2, c:col || C.line, w:w || 0.25 }); },
  img:function(k, x, y, w, h){ this.op({ t:'img', k:k, x:x, y:y, w:w, h:h }); },
  newPage:function(first){
    this.cur = []; this.pages.push(this.cur); this.band(!!first); this.y = first ? TOP1 : TOP2;
  },
  need:function(h){ if(this.y + h > BOT){ this.newPage(false); return true; } return false; },
  band:function(full){
    var b = full ? 34 : 19; this.rect(0, 0, PW, b, C.black); this.rect(0, b, PW, 1.4, C.red);
    var lh = full ? 26 : 14, lw = lh * 1333 / 823, x = LM - 2 + lw + 4; this.img('eagle', LM - 2, (b - lh) / 2, lw, lh);
    if(full){
      this.text('MULA PRIDE', x, 15.5, 'M', 20, C.white); this.text('TECHNOLOGIES CC', x, 21.5, 'M', 9.5, C.silver); this.text(S.tagline, x, 27, 'R', 7.6, C.tag);
      var lines = ['Reg. No. ' + S.regNo, S.addr1, S.addr2, S.postal, S.phone, S.email].filter(function(v){ return String(v || '').trim(); });
      for(var i = 0; i < lines.length; i++) this.text(lines[i], RM, 8.5 + i * 3.9, 'R', 7.6, C.white, 'right');
    } else {
      this.text('MULA PRIDE', x, 10, 'M', 11, C.white); this.text('TECHNOLOGIES CC', x, 13.6, 'M', 6.5, C.silver);
      this.text(S.phone, RM, 10, 'R', 7.5, C.white, 'right'); this.text(S.email, RM, 13.8, 'R', 7.5, C.white, 'right');
    }
  },
  footers:function(){
    var n = this.pages.length, self = this;
    this.pages.forEach(function(p, i){ self.cur = p; self.line(LM, 283, RM, 283, C.line, 0.21);
      self.text([S.company, 'Reg. No. ' + S.regNo, S.addr1 + ', ' + S.addr2].join('  \u2022  '), LM, 287.5, 'R', 6.8, C.grey);
      if(n > 1) self.text('Page ' + (i + 1) + ' of ' + n, RM, 287.5, 'R', 6.8, C.grey, 'right'); });
  },
  /* breaks text into lines that fit the width; a word longer than the line is cut */
  wrap:function(text, f, size, width){
    var self = this, out = [];
    String(text).split('\n').forEach(function(seg){
      var words = seg.split(/ +/).filter(function(w){ return w !== ''; }), line = [], lw = 0, sp = self.tw(' ', f, size);
      if(!words.length){ out.push({ w:[], end:true }); return; }
      words.forEach(function(w){
        var ww = self.tw(w, f, size);
        while(ww > width){ var k = w.length - 1; while(k > 1 && self.tw(w.slice(0, k), f, size) > width) k--; if(line.length){ out.push({ w:line, end:false }); line = []; lw = 0; } out.push({ w:[w.slice(0, k)], end:false }); w = w.slice(k); ww = self.tw(w, f, size); }
        if(line.length && lw + sp + ww > width){ out.push({ w:line, end:false }); line = []; lw = 0; }
        lw += (line.length ? sp : 0) + ww; line.push(w);
      });
      out.push({ w:line, end:true });
    });
    return out;
  },
  para:function(text, o){
    o = o || {}; var f = o.f || 'R', size = o.size || 10, x = o.x != null ? o.x : LM, width = o.width || (RM - x), lh = o.lh || size * PT * 1.48, col = o.c || C.ink, al = o.al || 'left', self = this;
    if(o.before) this.y += o.before;
    var lines = this.wrap(text, f, size, width);
    if(o.keep) this.need(Math.min(lines.length, 3) * lh + (o.keep === true ? 0 : o.keep));
    lines.forEach(function(ln, i){
      if(self.need(lh) && o.onBreak) o.onBreak();
      var base = self.y + size * PT * 0.95;
      if(al === 'justify' && !ln.end && ln.w.length > 1){
        var tot = 0; ln.w.forEach(function(w){ tot += self.tw(w, f, size); });
        var gap = (width - tot) / (ln.w.length - 1), cx = x;
        ln.w.forEach(function(w){ self.text(w, cx, base, f, size, col); cx += self.tw(w, f, size) + gap; });
      } else {
        var s = ln.w.join(' ');
        if(al === 'right') self.text(s, x + width, base, f, size, col, 'right');
        else if(al === 'center') self.text(s, x + width / 2, base, f, size, col, 'center');
        else self.text(s, x, base, f, size, col);
      }
      self.y += lh;
    });
    this.y += o.after != null ? o.after : 0;
  },
  heading:function(text){
    this.need(16); this.y += 3;
    this.para(text, { f:'M', size:11.5, c:C.black, after:1, keep:12 });
    this.rect(LM, this.y, 14, 0.7, C.red); this.y += 4;
  },
  /* the body markup: empty line between blocks, "## " heading, "- " bullets, "1. " numbers */
  body:function(text, o){
    o = o || {}; var self = this, n = 0;
    String(text || '').replace(/\r/g, '').split(/\n[ \t]*\n/).forEach(function(blk){
      blk = blk.replace(/^\n+|\n+$/g, ''); if(!blk.trim()) return;
      var lines = blk.split('\n');
      if(/^##\s+/.test(lines[0]) && !o.numbered){ self.heading(lines[0].replace(/^##\s+/, '')); lines = lines.slice(1); if(!lines.length) return; blk = lines.join('\n'); }
      if(lines.every(function(l){ return /^\s*[-*\u2022]\s+/.test(l); })){
        lines.forEach(function(l){ self.need(6); var y0 = self.y; self.text('\u2022', LM + 1.5, y0 + 10 * PT * 0.95, 'B', 10, C.red); self.para(l.replace(/^\s*[-*\u2022]\s+/, ''), { x:LM + 6, al:'left', after:1.2 }); });
        self.y += 2; return;
      }
      if(lines.every(function(l){ return /^\s*\d+[.)]\s+/.test(l); })){
        lines.forEach(function(l){ var m = /^\s*(\d+[.)])\s+(.*)$/.exec(l); self.need(6); var y0 = self.y; self.text(m[1], LM, y0 + 10 * PT * 0.95, 'B', 10, C.black); self.para(m[2], { x:LM + 7, al:'left', after:1.2 }); });
        self.y += 2; return;
      }
      if(o.numbered){ n++; self.need(6); var y1 = self.y; self.text(n + '.', LM, y1 + 10 * PT * 0.95, 'B', 10, C.black); self.para(blk, { x:LM + 8, al:'justify', after:3.2 }); return; }
      self.para(blk, { al:o.al || 'justify', after:3.2 });
    });
  },
  signature:function(d, opts){
    opts = opts || {}; var stamp = d.optStamp && this.stamp, sign = opts.sign != null ? opts.sign : d.optSign;
    var sh = stamp ? 52 * this.stamp.h / this.stamp.w : 0, h = Math.max(sign ? 33 : 17, sh + 4);
    this.need(h + 2); var y0 = this.y;
    var ny = sign ? y0 + 17 : y0 + 2;
    if(sign){ this.line(LM, y0 + 14, LM + 62, y0 + 14, C.ink, 0.3); }
    this.text(d.signName, LM, ny + 3.6, 'B', 10, C.ink); this.text(d.signTitle, LM, ny + 8.3, 'R', 10, C.ink); this.text(S.company, LM, ny + 13, 'R', 10, C.ink);
    if(stamp) this.img('stamp', LM + 104, y0 + Math.max(0, (h - sh) / 2) - 1, 52, sh);
    this.y = y0 + h;
  },
  labelLine:function(label, x, w){ this.text(label, x, this.y + 3.5, 'R', 8.5, C.grey); this.line(x, this.y + 11, x + w, this.y + 11, C.ink, 0.25); }
};

function recipient(L, d, label){
  var y0 = L.y, lines = [d.toTitle, d.toCompany].concat(String(d.toAddress || '').split('\n')).concat([d.toEmail, d.toPhone]).map(function(s){ return String(s || '').trim(); }).filter(Boolean);
  if(label){ L.text(label, LM, L.y + 3, 'B', 7.5, C.red); L.y += 5; }
  if(String(d.toName || '').trim()) L.para(d.toName, { f:label ? 'B' : 'R', size:10 });
  lines.forEach(function(s){ L.para(s, { size:10, width:label ? 95 : CW }); });
  return L.y - y0;
}
function metaRows(L, rows, y){
  rows.forEach(function(r){ L.text(r[0], 128, y + 3.5, 'R', 8.5, C.grey); L.text(r[1], RM, y + 3.5, 'B', 9, C.ink, 'right'); y += 5.2; });
  return y;
}
function itemsTable(L, d, c, totalLabel){
  var cols = [LM + 2, LM + 116, LM + 143, RM - 2], dw = 104;
  function head(){ L.need(9); L.rect(LM, L.y, CW, 7.5, C.black); var b = L.y + 5;
    L.text('Description', cols[0], b, 'B', 8.5, C.white); L.text('Qty', cols[1], b, 'B', 8.5, C.white, 'right'); L.text('Unit price (N$)', cols[2], b, 'B', 8.5, C.white, 'right'); L.text('Amount (N$)', cols[3], b, 'B', 8.5, C.white, 'right'); L.y += 7.5; }
  head();
  (d.items || []).filter(function(it){ return String(it.desc || '').trim() || num(it.price); }).forEach(function(it, i){
    var lines = L.wrap(it.desc || '', 'R', 9.5, dw), rh = lines.length * 4.6 + 3;
    if(L.need(rh)) head();
    if(i % 2) L.rect(LM, L.y, CW, rh, C.soft);
    var y = L.y + 1.5;
    lines.forEach(function(ln, j){ L.text(ln.w.join(' '), cols[0], y + 3.4 + j * 4.6, 'R', 9.5, C.ink); });
    var q = num(it.qty), p = cents(num(it.price));
    L.text(qtyS(q), cols[1], y + 3.4, 'R', 9.5, C.ink, 'right'); L.text(money(p), cols[2], y + 3.4, 'R', 9.5, C.ink, 'right'); L.text(money(cents(q * num(it.price))), cols[3], y + 3.4, 'R', 9.5, C.ink, 'right');
    L.y += rh; L.line(LM, L.y, RM, L.y, C.line, 0.2);
  });
  var rows = [['Subtotal', money(c.sub)]];
  if(c.disc) rows.push(['Discount', '-' + money(c.disc)]);
  if(c.vatOn) rows.push(['VAT at ' + S.vatRate + '%', money(c.vat)]);
  L.need(rows.length * 5.5 + 12); L.y += 2;
  rows.forEach(function(r){ L.text(r[0], 124, L.y + 3.8, 'R', 9.5, C.grey); L.text(r[1], RM - 2, L.y + 3.8, 'R', 9.5, C.ink, 'right'); L.y += 5.5; });
  L.y += 1; L.rect(120, L.y, 70, 9, C.soft); L.rect(120, L.y, 70, 0.7, C.red);
  L.text(totalLabel, 124, L.y + 6, 'B', 10, C.black); L.text('N$ ' + money(c.total), RM - 2, L.y + 6, 'B', 11, C.black, 'right'); L.y += 15;
}

function build(d, mdoc, stamp){
  var L = new Layout(mdoc, stamp), t = d.type, c = calc(d);
  if(t === 'letter'){
    L.text('Our ref: ' + (d.number || ''), LM, L.y + 3, 'R', 9, C.grey); L.y += 4.6;
    if(String(d.yourRef || '').trim()){ L.text('Your ref: ' + d.yourRef, LM, L.y + 3, 'R', 9, C.grey); L.y += 4.6; }
    L.text('Date: ' + longD(d.date), LM, L.y + 3, 'R', 9, C.grey); L.y += 10;
    recipient(L, d); L.y += 6;
    var sal = String(d.salutation || '').trim() || ('Dear ' + (String(d.toName || '').trim() || 'Sir or Madam') + ',');
    L.para(sal, { after:3.5 });
    if(String(d.subject || '').trim()) L.para(String(d.subject).toUpperCase(), { f:'B', c:C.black, after:3.5 });
    L.body(d.body);
    if(String(d.closing || '').trim()) L.para(d.closing, { before:2, keep:30 });
    L.signature(d);
  }
  else if(t === 'quote' || t === 'invoice'){
    var title = t === 'quote' ? 'QUOTATION' : (c.vatOn ? 'TAX INVOICE' : 'INVOICE'), y0 = L.y;
    L.text(title, LM, y0 + 7, 'M', 20, C.black); L.rect(LM, y0 + 10, 22, 0.9, C.red);
    var rows = [[t === 'quote' ? 'Quotation no.' : 'Invoice no.', d.number], ['Date', longD(d.date)]];
    if(t === 'quote' && d.validUntil) rows.push(['Valid until', longD(d.validUntil)]);
    if(t === 'invoice' && d.dueDate) rows.push(['Due date', longD(d.dueDate)]);
    if(String(d.yourRef || '').trim()) rows.push(['Your ref', d.yourRef]);
    if(c.vatOn) rows.push(['Our VAT no.', S.vatNo]);
    var yr = metaRows(L, rows, y0);
    L.y = y0 + 16; recipient(L, d, t === 'quote' ? 'QUOTATION FOR' : 'BILL TO');
    L.y = Math.max(L.y, yr) + 6;
    if(String(d.body || '').trim()){ L.body(d.body, { al:'left' }); L.y += 1; }
    itemsTable(L, d, c, t === 'quote' ? 'Total' : 'Amount due');
    if(t === 'invoice' && d.optBank && String(S.bank || '').trim()){
      var bl = String(S.bank).split('\n').filter(function(s){ return s.trim(); }); bl.push('Payment reference: ' + d.number);
      var bh = 9 + bl.length * 4.8; L.need(bh + 4);
      L.op({ t:'box', x:LM, y:L.y, w:100, h:bh, c:C.line }); L.text('BANKING DETAILS', LM + 4, L.y + 5.5, 'B', 7.5, C.red);
      bl.forEach(function(s, i){ L.text(s, LM + 4, L.y + 10.5 + i * 4.8, i === bl.length - 1 ? 'B' : 'R', 9, C.ink); });
      L.y += bh + 6;
    }
    if(String(d.terms || '').trim()){ L.para(t === 'invoice' ? 'Payment terms' : 'Terms', { f:'B', size:9, c:C.black, keep:10, after:0.5 }); L.para(d.terms, { size:9, c:C.grey, after:4 }); }
    if(t === 'quote' && d.optAccept){
      L.need(32); L.y += 2; L.para('Acceptance', { f:'B', size:9, c:C.black, after:0.5 }); L.para('I accept this quotation and its terms on behalf of the client.', { size:9, c:C.grey, after:2 });
      L.labelLine('Name', LM, 52); L.labelLine('Signature', LM + 58, 52); L.labelLine('Date', LM + 116, 54); L.y += 18;
    }
    if(d.optSign || d.optStamp){ L.y += 2; L.signature(d); }
  }
  else if(t === 'proposal'){
    L.text('PROPOSAL', LM, L.y + 3, 'B', 8, C.red); L.y += 6;
    L.para(String(d.subject || '').trim() || 'Proposal', { f:'M', size:17, c:C.black, lh:7.4, after:2 });
    L.rect(LM, L.y, 22, 0.9, C.red); L.y += 5;
    var pf = [String(d.toName || '').trim(), String(d.toCompany || '').trim()].filter(Boolean).join(', ');
    if(pf){ L.text('Prepared for', LM, L.y + 3.5, 'R', 9, C.grey); L.text(pf, LM + 28, L.y + 3.5, 'B', 9.5, C.ink); L.y += 5.2; }
    L.text('Date', LM, L.y + 3.5, 'R', 9, C.grey); L.text(longD(d.date), LM + 28, L.y + 3.5, 'R', 9.5, C.ink); L.y += 5.2;
    L.text('Reference', LM, L.y + 3.5, 'R', 9, C.grey); L.text(d.number + (String(d.yourRef || '').trim() ? '   (your ref ' + d.yourRef + ')' : ''), LM + 28, L.y + 3.5, 'R', 9.5, C.ink); L.y += 9;
    L.body(d.body);
    if((d.items || []).some(function(it){ return String(it.desc || '').trim(); })){ L.heading('Investment'); itemsTable(L, d, c, 'Total'); }
    if(String(d.terms || '').trim()){ L.para('Terms', { f:'B', size:9, c:C.black, keep:10, after:0.5 }); L.para(d.terms, { size:9, c:C.grey, after:4 }); }
    if(String(d.closing || '').trim()) L.para(d.closing, { before:2, keep:30 });
    L.signature(d);
  }
  else if(t === 'resolution'){
    L.para('RESOLUTION OF THE MEMBERS', { f:'M', size:14, c:C.black, al:'center', after:1 });
    L.para(S.company.toUpperCase(), { f:'B', size:11, c:C.black, al:'center', after:0.5 });
    L.para('Registration number ' + S.regNo, { size:9, c:C.grey, al:'center', after:4 });
    L.rect(PW / 2 - 11, L.y, 22, 0.9, C.red); L.y += 6;
    L.text('Resolution no. ' + d.number, LM, L.y + 3.5, 'R', 9, C.grey); L.text('Date: ' + longD(d.date), RM, L.y + 3.5, 'R', 9, C.grey, 'right'); L.y += 9;
    if(String(d.subject || '').trim()) L.para(String(d.subject).toUpperCase(), { f:'B', c:C.black, after:3 });
    L.para(d.resKind === 'meeting' ? 'Resolution passed at a meeting of the members held at ' + (d.resPlace || '[place]') + ' on ' + longD(d.date) + '.' :
      'Written resolution of the members of ' + S.company + ', signed at ' + (d.resPlace || '[place]') + ' on the date shown above.', { al:'justify', after:3 });
    var mem = String(d.members || '').split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    L.para(mem.length > 1 ? 'Members:' : 'Member:', { f:'B', after:0.5 });
    mem.forEach(function(m){ L.para(m, { x:LM + 6, after:0.5 }); }); L.y += 3;
    L.para('IT IS RESOLVED THAT:', { f:'B', c:C.black, after:3, keep:12 });
    L.body(d.body, { numbered:true });
    L.y += 3; L.para('Signed by the member' + (mem.length > 1 ? 's' : '') + ':', { keep:30, after:2 });
    mem.forEach(function(m){ var nm = m.replace(/\s*\(.*\)\s*$/, '');
      L.need(26); L.line(LM, L.y + 14, LM + 72, L.y + 14, C.ink, 0.3); L.line(LM + 100, L.y + 14, LM + 150, L.y + 14, C.ink, 0.3);
      L.text(nm, LM, L.y + 18.5, 'B', 10); L.text('Member', LM, L.y + 23, 'R', 9, C.grey); L.text('Date', LM + 100, L.y + 18.5, 'R', 9, C.grey); L.y += 27; });
    if(d.optStamp && stamp){ var sh = 52 * stamp.h / stamp.w; L.need(sh + 2); L.img('stamp', LM + 104, L.y, 52, sh); L.y += sh + 2; }
  }
  else if(t === 'memo'){
    if(d.memoKind === 'Notice'){
      L.para('NOTICE', { f:'M', size:22, c:C.black, al:'center', after:1 }); L.rect(PW / 2 - 11, L.y, 22, 0.9, C.red); L.y += 6;
      if(String(d.subject || '').trim()) L.para(d.subject, { f:'B', size:12, c:C.black, al:'center', after:1 });
      L.para(longD(d.date) + (d.memoTo ? '   \u2022   To: ' + d.memoTo : ''), { size:9, c:C.grey, al:'center', after:7 });
      L.body(d.body);
      if(String(d.closing || '').trim()) L.para(d.closing, { before:2, keep:30 });
      if(d.optSign || d.optStamp) L.signature(d);
    } else {
      L.text('MEMORANDUM', LM, L.y + 7, 'M', 18, C.black); L.rect(LM, L.y + 10, 22, 0.9, C.red); L.y += 16;
      [['To', d.memoTo], ['From', d.memoFrom], ['Copy to', d.memoCc], ['Date', longD(d.date)], ['Ref', d.number], ['Subject', d.subject]].forEach(function(r){
        if(!String(r[1] || '').trim()) return; L.text(r[0], LM, L.y + 3.6, 'B', 9.5, C.grey); L.para(r[1], { x:LM + 24, f:r[0] === 'Subject' ? 'B' : 'R', after:0.6 }); });
      L.y += 1.5; L.line(LM, L.y, RM, L.y, C.line, 0.3); L.y += 6;
      L.body(d.body);
      if(d.optSign || d.optStamp){ L.y += 2; L.signature(d); }
    }
  }
  else {
    if(String(d.subject || '').trim()){ L.para(d.subject, { f:'M', size:14, c:C.black, after:1 }); L.rect(LM, L.y, 22, 0.9, C.red); L.y += 6; }
    L.body(d.body);
    if(String(d.closing || '').trim()) L.para(d.closing, { before:2, keep:30 });
    if(d.optSign || d.optStamp) L.signature(d);
  }
  L.footers();
  return L.pages;
}

/* ---------------- painting the pages ---------------- */
function paintPdf(doc, pages, A, stamp){
  pages.forEach(function(p, i){
    if(i) doc.addPage('a4');
    p.forEach(function(o){
      if(o.t === 'rect'){ doc.setFillColor(o.c[0], o.c[1], o.c[2]); doc.rect(o.x, o.y, o.w, o.h, 'F'); }
      else if(o.t === 'box'){ doc.setDrawColor(o.c[0], o.c[1], o.c[2]); doc.setLineWidth(0.3); doc.roundedRect(o.x, o.y, o.w, o.h, 1.5, 1.5, 'S'); }
      else if(o.t === 'line'){ doc.setDrawColor(o.c[0], o.c[1], o.c[2]); doc.setLineWidth(o.w); doc.line(o.x1, o.y1, o.x2, o.y2); }
      else if(o.t === 'img'){ if(o.k === 'eagle') doc.addImage(A.eagleUrl, 'JPEG', o.x, o.y, o.w, o.h, 'eagle'); else if(stamp) doc.addImage(stamp.url, 'PNG', o.x, o.y, o.w, o.h, 'stamp'); }
      else if(o.t === 'text'){ var F = FONTS[o.f]; doc.setFont(F[0], F[1]); doc.setFontSize(o.size); doc.setTextColor(o.c[0], o.c[1], o.c[2]); doc.text(o.s, o.x, o.y, { align:o.al, baseline:'alphabetic' }); }
    });
  });
}
var CFONT = { R:['400', 'Inter'], B:['700', 'Inter'], M:['700', 'MontB'] };
function paintCanvas(cv, page, A, stampIm){
  var k = cv.width / PW, g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0);
  function rgb(c){ return 'rgb(' + c.join(',') + ')'; }
  page.forEach(function(o){
    if(o.t === 'rect'){ g.fillStyle = rgb(o.c); g.fillRect(o.x, o.y, o.w, o.h); }
    else if(o.t === 'box'){ g.strokeStyle = rgb(o.c); g.lineWidth = 0.3; g.beginPath(); if(g.roundRect) g.roundRect(o.x, o.y, o.w, o.h, 1.5); else g.rect(o.x, o.y, o.w, o.h); g.stroke(); }
    else if(o.t === 'line'){ g.strokeStyle = rgb(o.c); g.lineWidth = o.w; g.beginPath(); g.moveTo(o.x1, o.y1); g.lineTo(o.x2, o.y2); g.stroke(); }
    else if(o.t === 'img'){ var im = o.k === 'eagle' ? A.eagle : stampIm; if(im) g.drawImage(im, o.x, o.y, o.w, o.h); }
    else if(o.t === 'text'){ var F = CFONT[o.f]; g.font = F[0] + ' ' + (o.size * PT) + 'px ' + F[1]; g.fillStyle = rgb(o.c); g.textAlign = o.al; g.textBaseline = 'alphabetic'; g.fillText(o.s, o.x, o.y); }
  });
}

/* ---------------- making the document ---------------- */
function make(d){
  if(!window.jspdf){ return Promise.reject(new Error('The PDF engine did not load. Check your connection and open the page again.')); }
  return Promise.all([getAssets(), d.optStamp ? stampPng(stampD(d.date)) : Promise.resolve(null)]).then(function(a){
    var A = a[0], stamp = a[1], mdoc = newPdf(A), pages = build(d, mdoc, stamp);
    return { A:A, stamp:stamp, pages:pages };
  });
}
function fileBase(d){ var who = String(d.toCompany || d.toName || d.memoTo || d.subject || '').trim().replace(/[\\/:*?"<>|#%]+/g, '').slice(0, 40);
  return (d.number || 'Mula Pride') + ' ' + T(d.type).label + (who ? ' - ' + who : ''); }
function pdfBlob(d){
  return make(d).then(function(r){
    var doc = newPdf(r.A); doc.setProperties({ title:fileBase(d), author:S.company, subject:T(d.type).label, creator:'Mula Pride Documents ' + VER });
    paintPdf(doc, r.pages, r.A, r.stamp); return doc.output('blob');
  });
}
function download(blob, name){ var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(u); a.remove(); }, 4000); }

function openPreview(){
  saveDoc(true);
  var pv = $('#pv'), box = $('#pvPages'); box.innerHTML = '<p class="muted">Making the pages<span class="think"><i></i><i></i><i></i></span></p>'; pv.hidden = false;
  $('#pvT').textContent = T(D.type).label + ' ' + (D.number || '');
  var d = JSON.parse(JSON.stringify(D));
  make(d).then(function(r){
    var pr = r.stamp ? new Promise(function(res){ var im = new Image(); im.onload = function(){ res(im); }; im.src = r.stamp.url; }) : Promise.resolve(null);
    return pr.then(function(sim){
      box.innerHTML = ''; var dpr = Math.min(window.devicePixelRatio || 1, 2), wpx = Math.min(box.clientWidth - 28, 794) * dpr;
      r.pages.forEach(function(p, i){ var cv = document.createElement('canvas'); cv.width = Math.round(wpx); cv.height = Math.round(wpx * PH / PW); cv.setAttribute('aria-label', 'Page ' + (i + 1)); box.appendChild(cv); paintCanvas(cv, p, r.A, sim); });
      if(d.optStamp && !r.stamp){ var w = document.createElement('p'); w.className = 'warn'; w.textContent = 'No stamp on this device yet, so this document has none. Add it under Settings.'; box.insertBefore(w, box.firstChild); }
    });
  }).catch(function(e){ box.innerHTML = '<p class="warn">' + esc(e.message || 'Something went wrong making the pages.') + '</p>'; });
}
function doPdf(share){
  var d = JSON.parse(JSON.stringify(D)), name = fileBase(d) + '.pdf';
  return pdfBlob(d).then(function(b){
    if(share){
      var f = new File([b], name, { type:'application/pdf' });
      if(navigator.canShare && navigator.canShare({ files:[f] })) return navigator.share({ files:[f], title:name }).catch(function(){});
      toast('Sharing is not available here, so the PDF is downloaded instead.');
    }
    download(b, name); toast('PDF downloaded.');
  }).catch(function(e){ toast(e.message || 'The PDF could not be made.'); });
}

/* ---------------- Word ---------------- */
function x(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function hex(c){ return c.map(function(v){ return ('0' + v.toString(16)).slice(-2); }).join('').toUpperCase(); }
function wr(text, o){ o = o || {}; var p = '<w:rPr>' + (o.font === 'M' ? '<w:rFonts w:ascii="Montserrat" w:hAnsi="Montserrat"/>' : '') + (o.b ? '<w:b/>' : '') + (o.sz ? '<w:sz w:val="' + Math.round(o.sz * 2) + '"/><w:szCs w:val="' + Math.round(o.sz * 2) + '"/>' : '') + (o.c ? '<w:color w:val="' + hex(o.c) + '"/>' : '') + '</w:rPr>';
  return String(text == null ? '' : text).split('\n').map(function(s, i){ return '<w:r>' + p + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + x(s) + '</w:t></w:r>'; }).join(''); }
function wp(runs, o){ o = o || {}; var pp = '<w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + (o.border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="1D1D22"/></w:pBdr>' : '') + (o.tabs || '') +
  '<w:spacing w:before="' + Math.round((o.before || 0) * 20) + '" w:after="' + Math.round((o.after != null ? o.after : 0) * 20) + '"/>' + (o.ind ? '<w:ind w:left="' + o.ind[0] + '" w:hanging="' + (o.ind[1] || 0) + '"' + (o.ind[2] ? ' w:right="' + o.ind[2] + '"' : '') + '/>' : '') +
  '<w:jc w:val="' + ({ justify:'both', right:'right', center:'center' }[o.al] || 'left') + '"/></w:pPr>'; return '<w:p>' + pp + runs + '</w:p>'; }
function wtext(text, o){ o = o || {}; return wp(wr(text, o), o); }
function wbody(text, numbered){
  var out = [], n = 0;
  String(text || '').replace(/\r/g, '').split(/\n[ \t]*\n/).forEach(function(blk){
    blk = blk.replace(/^\n+|\n+$/g, ''); if(!blk.trim()) return; var lines = blk.split('\n');
    if(/^##\s+/.test(lines[0]) && !numbered){ out.push(wtext(lines[0].replace(/^##\s+/, ''), { b:true, sz:12, c:C.black, before:8, after:4, keep:true })); lines = lines.slice(1); if(!lines.length) return; blk = lines.join('\n'); }
    if(lines.every(function(l){ return /^\s*[-*\u2022]\s+/.test(l); })){ lines.forEach(function(l){ out.push(wp(wr('\u2022\t', { b:true, c:C.red }) + wr(l.replace(/^\s*[-*\u2022]\s+/, '')), { after:3, ind:[340, 340], tabs:'<w:tabs><w:tab w:val="left" w:pos="340"/></w:tabs>' })); }); out[out.length - 1] = out[out.length - 1].replace('w:after="60"', 'w:after="160"'); return; }
    if(lines.every(function(l){ return /^\s*\d+[.)]\s+/.test(l); })){ lines.forEach(function(l){ var m = /^\s*(\d+[.)])\s+(.*)$/.exec(l); out.push(wp(wr(m[1] + '\t', { b:true }) + wr(m[2]), { after:3, ind:[400, 400], tabs:'<w:tabs><w:tab w:val="left" w:pos="400"/></w:tabs>' })); }); out[out.length - 1] = out[out.length - 1].replace('w:after="60"', 'w:after="160"'); return; }
    if(numbered){ n++; out.push(wp(wr(n + '.\t', { b:true }) + wr(blk), { al:'justify', after:9, ind:[454, 454], tabs:'<w:tabs><w:tab w:val="left" w:pos="454"/></w:tabs>' })); return; }
    out.push(wtext(blk, { al:'justify', after:9 }));
  });
  return out.join('');
}
var TBL0 = '<w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr>';
function wcell(w, inner, o){ o = o || {}; return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '') + (o.bottom ? '<w:tcBorders><w:bottom w:val="single" w:sz="4" w:color="DCDDE3"/></w:tcBorders>' : '') + (o.top ? '<w:tcBorders><w:top w:val="single" w:sz="12" w:color="D71C27"/></w:tcBorders>' : '') + '<w:vAlign w:val="' + (o.v || 'top') + '"/></w:tcPr>' + (inner || '<w:p/>') + '</w:tc>'; }
function wtable(widths, rows){ return '<w:tbl>' + TBL0 + '<w:tblGrid>' + widths.map(function(w){ return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + rows.join('') + '</w:tbl>'; }
function wrow(cells, header){ return '<w:tr><w:trPr><w:cantSplit/>' + (header ? '<w:tblHeader/>' : '') + '</w:trPr>' + cells.join('') + '</w:tr>'; }
function wpic(rid, wmm, hmm){ var cx = Math.round(wmm * 36000), cy = Math.round(hmm * 36000);
  return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="501" name="Company stamp"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
  '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="stamp.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
  '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'; }
var MM = 56.7;
function wSignature(d, stamp, sign){
  var left = (sign ? wp(wr('\u00a0'), { before:30, border:true, ind:[0, 0, 1900] }) : '') + wtext(d.signName, { b:true, before:sign ? 2 : 6 }) + wtext(d.signTitle) + wtext(S.company);
  var right = stamp ? wp(wpic('rIdMpStamp', 52, 52 * stamp.h / stamp.w), { al:'center', before:4 }) : '<w:p/>';
  return wtable([5386, 4252], [wrow([wcell(5386, left, { v:'bottom' }), wcell(4252, right, { v:'center' })])]);
}
function wItems(d, c, totalLabel){
  var W = [5900, 900, 1419, 1419];
  function cellT(w, t, o){ o = o || {}; return wcell(w, wp(wr(t, { b:o.b, c:o.c, sz:o.sz || 9.5 }), { al:o.al, before:3, after:3, ind:[o.pad ? 113 : 0, 0, o.padR ? 113 : 0] }), o); }
  var rows = [wrow([cellT(W[0], 'Description', { b:true, c:C.white, fill:'0B0B0E', sz:8.5, pad:true }), cellT(W[1], 'Qty', { b:true, c:C.white, fill:'0B0B0E', al:'right', sz:8.5 }), cellT(W[2], 'Unit price (N$)', { b:true, c:C.white, fill:'0B0B0E', al:'right', sz:8.5 }), cellT(W[3], 'Amount (N$)', { b:true, c:C.white, fill:'0B0B0E', al:'right', sz:8.5, padR:true })], true)];
  (d.items || []).filter(function(it){ return String(it.desc || '').trim() || num(it.price); }).forEach(function(it){
    var q = num(it.qty); rows.push(wrow([cellT(W[0], it.desc, { bottom:true, pad:true }), cellT(W[1], qtyS(q), { al:'right', bottom:true }), cellT(W[2], money(cents(num(it.price))), { al:'right', bottom:true }), cellT(W[3], money(cents(q * num(it.price))), { al:'right', bottom:true, padR:true })]));
  });
  var t = [['Subtotal', money(c.sub)]]; if(c.disc) t.push(['Discount', '-' + money(c.disc)]); if(c.vatOn) t.push(['VAT at ' + S.vatRate + '%', money(c.vat)]);
  var TW = [5669, 2268, 1701];
  var trows = t.map(function(r){ return wrow([wcell(TW[0], '<w:p/>'), cellT(TW[1], r[0], { c:C.grey }), cellT(TW[2], r[1], { al:'right', padR:true })]); });
  trows.push(wrow([wcell(TW[0], '<w:p/>'), cellT(TW[1], totalLabel, { b:true, top:true, fill:'F6F6F8', pad:true }), cellT(TW[2], 'N$ ' + money(c.total), { b:true, al:'right', top:true, fill:'F6F6F8', sz:11, padR:true })]));
  return wtable(W, rows) + wp('', { after:4 }) + wtable(TW, trows) + wp('', { after:10 });
}
function wordXml(d, stamp){
  var b = [], t = d.type, c = calc(d), grey = { sz:9, c:C.grey };
  var rec = function(label){ var o = []; if(label) o.push(wtext(label, { b:true, sz:7.5, c:C.red, after:2 }));
    [d.toName].concat([d.toTitle, d.toCompany]).concat(String(d.toAddress || '').split('\n')).concat(t === 'letter' ? [] : [d.toEmail, d.toPhone]).forEach(function(s, i){ s = String(s || '').trim(); if(s) o.push(wtext(s, { b:!!label && i === 0 })); }); return o.join(''); };
  if(t === 'letter'){
    b.push(wtext('Our ref: ' + d.number, grey)); if(String(d.yourRef || '').trim()) b.push(wtext('Your ref: ' + d.yourRef, grey)); b.push(wtext('Date: ' + longD(d.date), Object.assign({ after:16 }, grey)));
    b.push(rec()); b.push(wtext(String(d.salutation || '').trim() || ('Dear ' + (String(d.toName || '').trim() || 'Sir or Madam') + ','), { before:16, after:10 }));
    if(String(d.subject || '').trim()) b.push(wtext(String(d.subject).toUpperCase(), { b:true, c:C.black, after:10 }));
    b.push(wbody(d.body)); if(String(d.closing || '').trim()) b.push(wtext(d.closing, { before:8, keep:true }));
    b.push(wSignature(d, d.optStamp ? stamp : null, d.optSign));
  } else if(t === 'quote' || t === 'invoice'){
    var title = t === 'quote' ? 'QUOTATION' : (c.vatOn ? 'TAX INVOICE' : 'INVOICE');
    var rows = [[t === 'quote' ? 'Quotation no.' : 'Invoice no.', d.number], ['Date', longD(d.date)]];
    if(t === 'quote' && d.validUntil) rows.push(['Valid until', longD(d.validUntil)]); if(t === 'invoice' && d.dueDate) rows.push(['Due date', longD(d.dueDate)]);
    if(String(d.yourRef || '').trim()) rows.push(['Your ref', d.yourRef]); if(c.vatOn) rows.push(['Our VAT no.', S.vatNo]);
    var right = rows.map(function(r){ return wp(wr(r[0] + '\t', { sz:8.5, c:C.grey }) + wr(r[1], { b:true, sz:9 }), { after:2, tabs:'<w:tabs><w:tab w:val="right" w:pos="3401"/></w:tabs>' }); }).join('');
    var left = wtext(title, { b:true, sz:20, c:C.black, after:8 }) + rec(t === 'quote' ? 'QUOTATION FOR' : 'BILL TO');
    b.push(wtable([6237, 3401], [wrow([wcell(6237, left), wcell(3401, right)])])); b.push(wp('', { after:10 }));
    if(String(d.body || '').trim()) b.push(wbody(d.body));
    b.push(wItems(d, c, t === 'quote' ? 'Total' : 'Amount due'));
    if(t === 'invoice' && d.optBank && String(S.bank || '').trim()){
      b.push(wtext('BANKING DETAILS', { b:true, sz:7.5, c:C.red, after:2, keep:true }));
      String(S.bank).split('\n').filter(function(s){ return s.trim(); }).forEach(function(s){ b.push(wtext(s, { sz:9, keep:true })); });
      b.push(wtext('Payment reference: ' + d.number, { b:true, sz:9, after:10 }));
    }
    if(String(d.terms || '').trim()){ b.push(wtext(t === 'invoice' ? 'Payment terms' : 'Terms', { b:true, sz:9, c:C.black, keep:true })); b.push(wtext(d.terms, { sz:9, c:C.grey, after:10 })); }
    if(t === 'quote' && d.optAccept){
      b.push(wtext('Acceptance', { b:true, sz:9, c:C.black, keep:true })); b.push(wtext('I accept this quotation and its terms on behalf of the client.', { sz:9, c:C.grey, after:6, keep:true }));
      var lc = function(l){ return wcell(3212, wtext(l, { sz:8.5, c:C.grey }) + wp(wr('\u00a0'), { before:14, border:true, ind:[0, 0, 280] })); };
      b.push(wtable([3212, 3213, 3213], [wrow([lc('Name'), lc('Signature'), lc('Date')])])); b.push(wp('', { after:10 }));
    }
    if(d.optSign || d.optStamp) b.push(wSignature(d, d.optStamp ? stamp : null, d.optSign));
  } else if(t === 'proposal'){
    b.push(wtext('PROPOSAL', { b:true, sz:8, c:C.red, after:2 })); b.push(wtext(String(d.subject || '').trim() || 'Proposal', { b:true, sz:17, c:C.black, after:8 }));
    var pf = [String(d.toName || '').trim(), String(d.toCompany || '').trim()].filter(Boolean).join(', ');
    var tab = '<w:tabs><w:tab w:val="left" w:pos="1588"/></w:tabs>';
    if(pf) b.push(wp(wr('Prepared for\t', grey) + wr(pf, { b:true }), { after:2, tabs:tab }));
    b.push(wp(wr('Date\t', grey) + wr(longD(d.date)), { after:2, tabs:tab }));
    b.push(wp(wr('Reference\t', grey) + wr(d.number + (String(d.yourRef || '').trim() ? '   (your ref ' + d.yourRef + ')' : '')), { after:14, tabs:tab }));
    b.push(wbody(d.body));
    if((d.items || []).some(function(it){ return String(it.desc || '').trim(); })){ b.push(wtext('Investment', { b:true, sz:12, c:C.black, before:8, after:4, keep:true })); b.push(wItems(d, c, 'Total')); }
    if(String(d.terms || '').trim()){ b.push(wtext('Terms', { b:true, sz:9, c:C.black, keep:true })); b.push(wtext(d.terms, { sz:9, c:C.grey, after:10 })); }
    if(String(d.closing || '').trim()) b.push(wtext(d.closing, { before:8, keep:true }));
    b.push(wSignature(d, d.optStamp ? stamp : null, d.optSign));
  } else if(t === 'resolution'){
    b.push(wtext('RESOLUTION OF THE MEMBERS', { b:true, sz:14, c:C.black, al:'center', after:2 })); b.push(wtext(S.company.toUpperCase(), { b:true, sz:11, c:C.black, al:'center' }));
    b.push(wtext('Registration number ' + S.regNo, { sz:9, c:C.grey, al:'center', after:14 }));
    b.push(wp(wr('Resolution no. ' + d.number + '\t', grey) + wr('Date: ' + longD(d.date), grey), { after:12, tabs:'<w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs>' }));
    if(String(d.subject || '').trim()) b.push(wtext(String(d.subject).toUpperCase(), { b:true, c:C.black, after:8 }));
    b.push(wtext(d.resKind === 'meeting' ? 'Resolution passed at a meeting of the members held at ' + (d.resPlace || '[place]') + ' on ' + longD(d.date) + '.' : 'Written resolution of the members of ' + S.company + ', signed at ' + (d.resPlace || '[place]') + ' on the date shown above.', { al:'justify', after:8 }));
    var mem = String(d.members || '').split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    b.push(wtext(mem.length > 1 ? 'Members:' : 'Member:', { b:true, after:2 })); mem.forEach(function(m){ b.push(wtext(m, { ind:[340, 0], after:2 })); });
    b.push(wtext('IT IS RESOLVED THAT:', { b:true, c:C.black, before:8, after:8, keep:true })); b.push(wbody(d.body, true));
    b.push(wtext('Signed by the member' + (mem.length > 1 ? 's' : '') + ':', { before:8, after:4, keep:true }));
    mem.forEach(function(m){ var nm = m.replace(/\s*\(.*\)\s*$/, '');
      b.push(wtable([5103, 4535], [wrow([wcell(5103, wp(wr('\u00a0'), { before:26, border:true, ind:[0, 0, 1000] }) + wtext(nm, { b:true }) + wtext('Member', { sz:9, c:C.grey })), wcell(4535, wp(wr('\u00a0'), { before:26, border:true, ind:[0, 0, 1700] }) + wtext('Date', { sz:9, c:C.grey }))])])); });
    if(d.optStamp && stamp) b.push(wp(wpic('rIdMpStamp', 52, 52 * stamp.h / stamp.w), { al:'right', before:10 }));
  } else if(t === 'memo'){
    if(d.memoKind === 'Notice'){
      b.push(wtext('NOTICE', { b:true, sz:22, c:C.black, al:'center', after:4 })); if(String(d.subject || '').trim()) b.push(wtext(d.subject, { b:true, sz:12, c:C.black, al:'center', after:2 }));
      b.push(wtext(longD(d.date) + (d.memoTo ? '   \u2022   To: ' + d.memoTo : ''), { sz:9, c:C.grey, al:'center', after:16 }));
      b.push(wbody(d.body)); if(String(d.closing || '').trim()) b.push(wtext(d.closing, { before:8, keep:true }));
      if(d.optSign || d.optStamp) b.push(wSignature(d, d.optStamp ? stamp : null, d.optSign));
    } else {
      b.push(wtext('MEMORANDUM', { b:true, sz:18, c:C.black, after:10 }));
      [['To', d.memoTo], ['From', d.memoFrom], ['Copy to', d.memoCc], ['Date', longD(d.date)], ['Ref', d.number], ['Subject', d.subject]].forEach(function(r){ if(String(r[1] || '').trim()) b.push(wp(wr(r[0] + '\t', { b:true, c:C.grey }) + wr(r[1], { b:r[0] === 'Subject' }), { after:2, ind:[1361, 1361], tabs:'<w:tabs><w:tab w:val="left" w:pos="1361"/></w:tabs>' })); });
      b.push(wp('', { border:true, after:14 }));
      b.push(wbody(d.body)); if(d.optSign || d.optStamp) b.push(wSignature(d, d.optStamp ? stamp : null, d.optSign));
    }
  } else {
    if(String(d.subject || '').trim()) b.push(wtext(d.subject, { b:true, sz:14, c:C.black, after:10 }));
    b.push(wbody(d.body)); if(String(d.closing || '').trim()) b.push(wtext(d.closing, { before:8, keep:true }));
    if(d.optSign || d.optStamp) b.push(wSignature(d, d.optStamp ? stamp : null, d.optSign));
  }
  b.push('<w:p/>');
  return b.join('');
}
function docxBlob(d){
  if(!window.JSZip) return Promise.reject(new Error('The Word engine did not load. Check your connection and open the page again.'));
  return Promise.all([fetch('assets/template.docx').then(function(r){ if(!r.ok) throw new Error('The Word template could not be loaded.'); return r.arrayBuffer(); }), d.optStamp ? stampPng(stampD(d.date)) : Promise.resolve(null)]).then(function(a){
    return JSZip.loadAsync(a[0]).then(function(z){
      var stamp = a[1];
      return z.file('word/document.xml').async('string').then(function(xml){
        var i0 = xml.indexOf('<w:body>') + 8, i1 = xml.indexOf('<w:sectPr');
        xml = xml.slice(0, i0) + wordXml(d, stamp) + xml.slice(i1);
        z.file('word/document.xml', xml);
        var jobs = [];
        if(stamp){
          z.file('word/media/mp_stamp.png', stamp.url.split(',')[1], { base64:true });
          jobs.push(z.file('word/_rels/document.xml.rels').async('string').then(function(r){ z.file('word/_rels/document.xml.rels', r.replace('</Relationships>', '<Relationship Id="rIdMpStamp" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/mp_stamp.png"/></Relationships>')); }));
        }
        jobs.push(z.file('docProps/core.xml').async('string').then(function(cx){ z.file('docProps/core.xml', cx.replace(/<dc:title>[^<]*<\/dc:title>/, '<dc:title>' + x(fileBase(d)) + '</dc:title>')); }));
        return Promise.all(jobs).then(function(){ return z.generateAsync({ type:'blob', mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression:'DEFLATE' }); });
      });
    });
  });
}
function doDocx(){
  var d = JSON.parse(JSON.stringify(D));
  return docxBlob(d).then(function(b){ download(b, fileBase(d) + '.docx'); toast('Word file downloaded.'); }).catch(function(e){ toast(e.message || 'The Word file could not be made.'); });
}

/* ---------------- Blaze ---------------- */
var _bzText = '', _bzCtl = null;
function openBlaze(){ $('#bz').hidden = false; $('#bzOut').hidden = true; $('#bzUse').hidden = true; setTimeout(function(){ $('#bzAsk').focus(); }, 50);
  if(!(BZ.url && BZ.key && BZ.key.length >= 8)){ $('#bzOut').hidden = false; $('#bzOut').innerHTML = 'Blaze is not set up on this device yet. Add the Blaze computer address and key under Settings, then try again. <button class="lnk" data-go2="set">Open Settings</button>'; } }
function bzPrompt(d, ask){
  var kind = { letter:'a formal business letter', quote:'a short note at the top of a quotation', invoice:'a short note on an invoice', proposal:'a business proposal with sections that start with "## " headings', resolution:'the resolutions of a close corporation members\u2019 resolution, one resolution per paragraph, each starting with "The corporation"', memo:d.memoKind === 'Notice' ? 'a short notice' : 'an internal memo', blank:'a business document' }[d.type];
  var sys = 'You are Blaze, writing for Mula Pride Technologies CC, a Namibian software company in Windhoek (products: Pesa for shops, RoyalStay for lodges). Founder and CEO: ' + S.signName + '. ' +
    'Write only the main text of ' + kind + '. Plain text. Separate paragraphs with one empty line. Use "- " for bullets. No greeting line, no sign off, no signature, no subject line, no letterhead, no markdown bold. ' +
    'Use clear, polite, simple English. Use N$ for money. Never invent facts, names, prices, dates or numbers that were not given: put anything unknown in [square brackets]. Do not claim any approval, accreditation or legal compliance.';
  var ctx = [];
  if(d.toName || d.toCompany) ctx.push('To: ' + [d.toName, d.toTitle, d.toCompany].filter(Boolean).join(', '));
  if(d.memoTo) ctx.push('To: ' + d.memoTo);
  if(d.subject) ctx.push('Subject: ' + d.subject);
  if(d.type === 'quote' || d.type === 'invoice'){ var its = (d.items || []).filter(function(i){ return i.desc; }).map(function(i){ return i.desc; }); if(its.length) ctx.push('Items: ' + its.join('; ')); }
  ctx.push('Date: ' + longD(d.date));
  return [{ role:'system', content:sys }, { role:'user', content:ctx.join('\n') + '\n\nWhat it should say: ' + ask }];
}
function bzClean(t){ return String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/^\s*(dear [^\n]*,|subject:[^\n]*)\n+/i, '').replace(/\n{3,}/g, '\n\n').replace(/\n+(yours (faithfully|sincerely)|kind regards|regards)[\s\S]*$/i, '').trim(); }
function bzCall(msgs, max){
  var base = String(BZ.url || '').trim().replace(/\/+$/, ''), key = String(BZ.key || '').trim();
  _bzCtl = typeof AbortController !== 'undefined' ? new AbortController() : null; var to = setTimeout(function(){ if(_bzCtl) _bzCtl.abort(); }, 120000);
  var h = { 'Content-Type':'application/json', 'Authorization':'Bearer ' + key };
  return fetch(base + '/v1/chat/completions', { method:'POST', headers:h, signal:_bzCtl && _bzCtl.signal, body:JSON.stringify({ model:'blaze', messages:msgs, temperature:0.4, max_tokens:max || 700, stream:false }) })
    .then(function(r){
      if(r.status === 401 || r.status === 403) throw new Error('Blaze did not accept the key. Check the key under Settings.');
      if(r.status === 404){ /* an older Blaze computer: the plain completion route with the chat format written out */
        var p = msgs.map(function(m){ return '<|im_start|>' + m.role + '\n' + m.content + '<|im_end|>\n'; }).join('') + '<|im_start|>assistant\n';
        return fetch(base + '/completion', { method:'POST', headers:h, signal:_bzCtl && _bzCtl.signal, body:JSON.stringify({ prompt:p, n_predict:max || 700, temperature:0.4, stop:['<|im_end|>'], stream:false }) }).then(function(r2){ if(!r2.ok) throw new Error('Blaze answered with an error (' + r2.status + ').'); return r2.json(); }).then(function(j){ return j.content || ''; });
      }
      if(!r.ok) throw new Error('Blaze answered with an error (' + r.status + ').');
      return r.json().then(function(j){ return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || ''; });
    })
    .catch(function(e){ if(e && e.name === 'AbortError') throw new Error('Blaze took too long. Check that the Blaze computer is on and try again.'); if(e instanceof TypeError) throw new Error('Blaze could not be reached. Check that the Blaze computer is on and connected, and that the address under Settings is right.'); throw e; })
    .then(function(t){ clearTimeout(to); return t; }, function(e){ clearTimeout(to); throw e; });
}
function bzGo(){
  var ask = $('#bzAsk').value.trim(); if(!ask){ toast('Write a short description first.'); return; }
  if(!(BZ.url && BZ.key && BZ.key.length >= 8)){ openBlaze(); return; }
  var out = $('#bzOut'), go = $('#bzGo'); out.hidden = false; out.innerHTML = 'Blaze is thinking<span class="think"><i></i><i></i><i></i></span>'; go.disabled = true; $('#bzUse').hidden = true;
  bzCall(bzPrompt(D, ask)).then(function(t){ _bzText = bzClean(t); out.textContent = _bzText || 'Blaze sent back no text. Try again with more detail.'; $('#bzUse').hidden = !_bzText; })
    .catch(function(e){ out.textContent = e.message; }).then(function(){ go.disabled = false; });
}
function bzUse(){ if(!_bzText) return; if(D.body.trim() && !confirm('Replace the text you have with Blaze\u2019s draft?')) return; D.body = _bzText; keepCur(); renderForm(); $('#bz').hidden = true; toast('Blaze\u2019s draft is in. Check every fact before you send it.'); }
function bzTest(){ var o = $('#bzTestOut'); o.innerHTML = 'Checking<span class="think"><i></i><i></i><i></i></span>';
  bzCall([{ role:'user', content:'Reply with the word ready.' }], 8).then(function(){ o.textContent = 'Blaze answered. It is ready.'; }, function(e){ o.textContent = e.message; }); }

/* ---------------- backup ---------------- */
function exportAll(){ var o = { app:'Mula Pride Documents', version:VER, at:new Date().toISOString(), settings:S, docs:load(K_DOCS, []) };
  download(new Blob([JSON.stringify(o, null, 1)], { type:'application/json' }), 'Mula Pride documents backup ' + today() + '.json'); }
function importAll(e){
  var f = e.target.files && e.target.files[0]; if(!f) return; var fr = new FileReader();
  fr.onload = function(){ try{ var o = JSON.parse(fr.result); if(!o || o.app !== 'Mula Pride Documents' || !Array.isArray(o.docs)) throw 0;
      var have = load(K_DOCS, []), ids = {}; have.forEach(function(d){ ids[d.id] = 1; }); var add = o.docs.filter(function(d){ return d && d.id && !ids[d.id]; });
      if(!confirm('Add ' + add.length + ' document(s) from the backup? Documents already on this device are kept.')) return;
      store(K_DOCS, have.concat(add)); if(o.settings && confirm('Also use the company details and settings from the backup?')){ S = Object.assign({}, DEF, o.settings); saveSet(); renderSettings(); }
      renderList(); toast('Backup restored.'); }catch(x){ toast('That file is not a Mula Pride Documents backup.'); } };
  fr.readAsText(f); e.target.value = '';
}

/* ---------------- tabs and start ---------------- */
function showTab(k){ $$('.tab').forEach(function(s){ s.classList.toggle('on', s.id === 'tab-' + k); }); $$('.tabs button').forEach(function(b){ b.classList.toggle('on', b.dataset.tab === k); });
  if(k === 'list') renderList(); if(k === 'set') renderSettings(); if(k === 'edit') renderForm(); window.scrollTo(0, 0); }
document.addEventListener('DOMContentLoaded', function(){
  $$('.tabs button').forEach(function(b){ b.addEventListener('click', function(){ showTab(b.dataset.tab); }); });
  var f = $('#form'); f.addEventListener('input', onInput); f.addEventListener('change', function(e){ onChange(e); if(e.target.type === 'checkbox' || e.target.tagName === 'SELECT') onInput(e); });
  document.addEventListener('click', function(e){ if(e.target.dataset && e.target.dataset.go2){ $('#bz').hidden = true; showTab(e.target.dataset.go2); } });
  $('#tab-edit').addEventListener('click', onClick);
  $('#types').addEventListener('click', onClick);
  $('#bNew').addEventListener('click', function(){ if(confirm('Start a new ' + T(D.type).label.toLowerCase() + '? Save this one first if you want to keep it.')){ D = blankDoc(D.type); keepCur(); renderForm(); } });
  $('#bSave').addEventListener('click', function(){ saveDoc(); });
  $('#bPreview').addEventListener('click', openPreview);
  $('#pvClose').addEventListener('click', function(){ $('#pv').hidden = true; });
  $('#bPdf').addEventListener('click', function(){ doPdf(false); });
  $('#bShare').addEventListener('click', function(){ doPdf(true); });
  $('#bDocx').addEventListener('click', doDocx);
  $('#q').addEventListener('input', renderList); $('#docList').addEventListener('click', listClick);
  $('#tab-set').addEventListener('input', setInput);
  $('#stampFile').addEventListener('change', stampFile);
  $('#stampDel').addEventListener('click', function(){ if(!stampRec()) return; if(confirm('Remove the stamp from this device? Documents will have no stamp until you load it again.')){ localStorage.removeItem(K_STAMP); _stampImg = null; drawStampPreview(); stampWarn(); } });
  $('#stampDate').addEventListener('change', function(e){ var r = stampRec(); if(r){ r.dated = e.target.checked; store(K_STAMP, r); drawStampPreview(); } });
  $('#bzGo').addEventListener('click', bzGo); $('#bzUse').addEventListener('click', bzUse); $('#bzClose').addEventListener('click', function(){ if(_bzCtl) _bzCtl.abort(); $('#bz').hidden = true; });
  $('#bzTest').addEventListener('click', bzTest);
  $('#bExport').addEventListener('click', exportAll); $('#bImport').addEventListener('change', importAll);
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ $('#pv').hidden = true; $('#bz').hidden = true; } });
  renderForm(); getAssets(); installSetup();
});
/* ---------------- install as an app ---------------- */
var _inst = null;
function installed(){ return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
function installSetup(){
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { scope:'./' }).catch(function(){});
  var b1 = $('#bInstall'), b2 = $('#bInstall2'), txt = $('#instTxt');
  function show(){ b1.hidden = !_inst || installed(); }
  if(installed()){ b2.hidden = true; txt.textContent = 'Mula Pride Documents is installed on this device.'; }
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); _inst = e; show(); });
  window.addEventListener('appinstalled', function(){ _inst = null; show(); b2.hidden = true; txt.textContent = 'Mula Pride Documents is installed on this device.'; toast('Installed. Open it from its icon.'); });
  function go(){
    if(_inst){ _inst.prompt(); _inst.userChoice.then(function(){ _inst = null; show(); }); return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    alert(ios ? 'In Safari, tap the Share button, then Add to Home Screen.' : 'Open the browser menu (the three dots) and tap Install app or Add to Home screen. On a computer, use the install icon at the right of the address bar.');
  }
  b1.addEventListener('click', go); b2.addEventListener('click', go);
}
window.MPD = { build:function(d){ return make(d); }, pdfBlob:pdfBlob, docxBlob:docxBlob, blankDoc:blankDoc, stampPng:stampPng, get doc(){ return D; }, set doc(v){ D = v; renderForm(); }, calc:calc };
})();
