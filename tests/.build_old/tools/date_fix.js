/* ================================ FIXED DATES (2026-12-20) ================================
 * The owner asked for "fixed dates, so no dates get mixed up", after a test invoice came out dated 19 January 2027 with a due
 * date of 29 December. A date box shows the date the way the computer is set up (a PC set to American shows 12/20/2026), so the
 * day and the month are easy to swap or to pick a month off.
 * 1. Every date box in Pesa (forms and the Blaze bar) shows the chosen date in words under it, the same way everywhere, for
 *    example "Sunday 20 December 2026 (today)". A document date more than a week ahead or a month back is marked to check.
 * 2. The invoice date is today and locked. To use another date the owner taps Change date first, on purpose.
 * 3. The due date comes from the payment terms (On receipt, 7, 14 or 30 days from the invoice date), cannot be set before the
 *    invoice date, and moves with the invoice date. A saved invoice never has a due date before its date.
 * 4. The date inside every date box is written as 20 Dec 2026 too: the box's own numbers (12/01/2026 on a PC set to American)
 *    are hidden behind a label while the box is not being typed in (2026-12-20, owner's screenshot); tapping it still opens the
 *    calendar, and typing in it shows the box's own figures.
 * Dates on screens, PDFs and messages are written as 20 Dec 2026 (fmtDateNice), never as numbers only.
 */
function dfDressCss(){
  if(document.getElementById('dfDressCss')) return;
  var st = document.createElement('style'); st.id = 'dfDressCss';
  st.textContent = '.df-wrap{position:relative;display:block;}html .df-wrap > input.df-dress:not(:focus){color:transparent !important;-webkit-text-fill-color:transparent !important;}' +
    '.df-wrap > input.df-dress:not(:focus)::-webkit-datetime-edit{color:transparent !important;}' +
    '.df-face{position:absolute;top:0;bottom:0;display:flex;align-items:center;pointer-events:none;white-space:nowrap;overflow:hidden;}' +
    '.df-wrap > input.df-dress:focus + .df-face{display:none;}';
  document.head.appendChild(st);
}
/* the label over the box: the same font, colour and inner spacing as the box, so it reads as the box's own text */
function dfDress(el){
  try{
    if(el._dfFace || !el.parentNode) return;
    dfDressCss();
    var cs = getComputedStyle(el), wrap = document.createElement('span'); wrap.className = 'df-wrap';
    if(cs.display === 'inline' || cs.display === 'inline-block'){ var wd = el.style.width || ''; if(!wd && el.offsetWidth && !/%/.test(cs.width)) wrap.style.width = el.offsetWidth + 'px'; }
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    var face = document.createElement('span'); face.className = 'df-face'; face.setAttribute('aria-hidden', 'true');
    face.style.left = (parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) || 10) + 'px'; face.style.right = '34px';
    face.style.font = cs.font; face.style.color = cs.color; face.style.fontWeight = cs.fontWeight;
    wrap.appendChild(face); el._dfFace = face; el._dfColor = cs.color; el.classList.add('df-dress');
  }catch(e){}
}
function dfFace(el){ var f = el._dfFace; if(!f) return; var t = el.value && dfKeyOk(el.value) ? fmtDateNice(el.value) : ''; if(f.textContent !== t) f.textContent = t; f.style.display = t ? '' : 'none'; if(!t) el.classList.remove('df-dress'); else el.classList.add('df-dress'); }
var DF = { seen:typeof WeakSet !== 'undefined' ? new WeakSet() : null, list:[], timer:0 };
var DF_DOC_DATES = { invDate:'invoice' };
var DF_TERMS = [[0, 'On receipt'], [7, '7 days'], [14, '14 days'], [30, '30 days']];
function dfKeyOk(k){ return /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')) && !isNaN(new Date(k + 'T12:00:00').getTime()); }
function dfLocal(k){ var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
function dfWords(k){
  if(!dfKeyOk(k)) return '';
  var loc = 'en-GB'; try{ loc = uiLocale(); }catch(e){}
  try{ return dfLocal(k).toLocaleDateString(loc, { weekday:'long', day:'numeric', month:'long', year:'numeric' }); }catch(e){ return k; }
}
function dfRel(k){
  var n = btDiffDays(todayKey(), k);
  return n === 0 ? tr('today') : n === 1 ? tr('tomorrow') : n === -1 ? tr('yesterday') : n > 0 ? tr('in') + ' ' + n + ' ' + tr('days') : (-n) + ' ' + tr('days ago');
}
function dfIsDoc(el){ return !!(el && (DF_DOC_DATES[el.id] || /invoice date/i.test(String(el.getAttribute('data-bzf') || '') + ' ' + dfLabel(el)))); }
function dfLabel(el){ try{ var f = el.closest('.field, .bz-f, label'); var l = f && f.querySelector('label'); return l ? String(l.textContent || '') : ''; }catch(e){ return ''; } }
function dfLine(el){
  var w = el._dfWords; if(!w) return;
  var k = el.value, txt = '', warn = '';
  if(!k) txt = tr('No date chosen');
  else if(!dfKeyOk(k)) { txt = tr('Not a date'); warn = '1'; }
  else {
    txt = dfWords(k) + ' (' + dfRel(k) + ')';
    if(dfIsDoc(el)){ var n = btDiffDays(todayKey(), k); if(n > 7){ txt += '. ' + tr('Check this: it is more than a week ahead.'); warn = '1'; } else if(n < -31){ txt += '. ' + tr('Check this: it is more than a month back.'); warn = '1'; } }
  }
  if(el._dfNote){ txt += ' ' + el._dfNote; }
  if(w.textContent !== txt) w.textContent = txt;
  dfFace(el);
  w.style.color = warn ? '#E0A100' : '';
}
function dfEnhance(el){
  if(!el || el.type !== 'date' || el._dfWords) return;
  if(el.hasAttribute('data-df-skip')) return;   /* a page that draws its own date in words (the NamRA VAT summary) */
  if(DF.seen){ if(DF.seen.has(el)) return; DF.seen.add(el); }
  var w = document.createElement('div'); w.className = 'df-words'; w.setAttribute('aria-live', 'polite');
  w.style.cssText = 'font-size:12px;margin-top:3px;line-height:1.35;opacity:.92;';
  dfDress(el);
  (el._dfFace ? el.parentNode : el).insertAdjacentElement('afterend', w); el._dfWords = w; el.setAttribute('lang', (function(){ try{ return uiLocale(); }catch(e){ return 'en-GB'; } })());
  var upd = function(){ el._dfNote = el._dfNoteKeep || ''; dfLine(el); try{ dfDueSync(); }catch(e){} };
  el.addEventListener('input', upd); el.addEventListener('change', upd);
  /* the invoice date: today, locked until the owner taps Change date */
  if(DF_DOC_DATES[el.id] && !el.hasAttribute('data-df-open')){
    if(!el.value) el.value = todayKey();
    el.readOnly = true; el.setAttribute('aria-readonly', 'true'); el.style.opacity = '.85';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost df-change'; b.textContent = tr('Change date');
    b.style.cssText = 'margin-top:4px;padding:4px 10px;min-height:0;font-size:12px;';
    b.addEventListener('click', function(){ el.readOnly = false; el.removeAttribute('aria-readonly'); el.style.opacity = ''; el.setAttribute('data-df-open', '1'); el._dfNoteKeep = tr('You are changing the') + ' ' + tr(DF_DOC_DATES[el.id]) + ' ' + tr('date. It is normally today.'); b.remove(); upd(); try{ el.focus(); if(el.showPicker) el.showPicker(); }catch(e){} });
    w.insertAdjacentElement('afterend', b);
  }
  if(el.id === 'invDue') dfDueSetup(el);
  DF.list.push(el); dfLine(el);
}
/* payment terms for the invoice due date */
function dfDueSetup(due){
  var box = document.createElement('div'); box.className = 'df-terms'; box.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;';
  box.innerHTML = DF_TERMS.map(function(t){ return '<button type="button" class="btn btn-ghost" data-dfterm="' + t[0] + '" style="padding:3px 9px;min-height:0;font-size:12px;">' + esc(tr(t[1])) + '</button>'; }).join('');
  (due._dfWords || due).insertAdjacentElement('afterend', box);
  box.querySelectorAll('[data-dfterm]').forEach(function(b){ b.addEventListener('click', function(){
    due._dfTerm = +b.getAttribute('data-dfterm');
    box.querySelectorAll('[data-dfterm]').forEach(function(x){ x.classList.toggle('btn-primary', x === b); x.classList.toggle('btn-ghost', x !== b); });
    dfDueSync(true);
  }); });
  due.addEventListener('change', function(){ due._dfTerm = null; box.querySelectorAll('[data-dfterm]').forEach(function(x){ x.classList.remove('btn-primary'); x.classList.add('btn-ghost'); }); dfDueSync(); });
}
/* keeps the due date on or after the invoice date, and works it out again from the terms when the invoice date changes */
function dfDueSync(fromTerm){
  var d = document.getElementById('invDate'), due = document.getElementById('invDue'); if(!d || !due) return;
  var dk = dfKeyOk(d.value) ? d.value : todayKey(); due.min = dk; due._dfNoteKeep = '';
  if(due._dfTerm != null){ var nk = btAddDays(dk, due._dfTerm); if(due.value !== nk){ due.value = nk; } due._dfNoteKeep = tr('Worked out from the invoice date and the terms.'); }
  else if(due.value && dfKeyOk(due.value) && due.value < dk){ due.value = dk; due._dfNoteKeep = tr('The due date cannot be before the invoice date, so it is the invoice date now.'); }
  due._dfNote = due._dfNoteKeep; dfLine(due); if(!fromTerm) d._dfNote = d._dfNoteKeep || ''; dfLine(d);
}
function dfScan(root){
  try{ (root || document).querySelectorAll('input[type="date"]').forEach(dfEnhance); }catch(e){}
  DF.list = DF.list.filter(function(el){ return document.body.contains(el); });
  DF.list.forEach(function(el){ el._dfNote = el._dfNoteKeep || ''; dfLine(el); });
  try{ if(document.getElementById('invDue')) dfDueSync(); }catch(e){}
}
(function(){
  try{
    var mo = new MutationObserver(function(){ if(DF.timer) return; DF.timer = setTimeout(function(){ DF.timer = 0; dfScan(); }, 60); });
    mo.observe(document.body, { childList:true, subtree:true });
  }catch(e){}
  setInterval(function(){ if(DF.list.length) dfScan(); }, 800);   // a date filled in by Pesa or Blaze changes the words too
  /* a saved invoice never has a due date before its own date */
  if(typeof saveInvoiceRecord === 'function'){
    var si = saveInvoiceRecord;
    saveInvoiceRecord = function(draft){
      try{ if(draft && dfKeyOk(draft.dateStr) && dfKeyOk(draft.dueDateStr) && draft.dueDateStr < draft.dateStr){ draft.dueDateStr = draft.dateStr; try{ toast(tr('The due date was before the invoice date, so it is the invoice date now.')); }catch(e){} } }catch(e){}
      return si.apply(this, arguments);
    };
  }
  try{ window.PesaDates = { words:dfWords, scan:dfScan }; }catch(e){}
})();
