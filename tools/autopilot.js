/* ================================ AUTOPILOT (2026.10.554) ================================
 * The owner chooses which routine jobs Pesa finishes without a Confirm tap. Everything is off until the owner switches it on.
 *   exp  repeating expenses recorded on their day          sup  monthly supplier bills recorded in what you owe
 *   rec  monthly customer invoices made, put on account    inv  credit invoices put on the customer's account
 *   po   draft purchase orders written, one per supplier
 * It never sends a message, pays anyone, deletes anything or changes a price.
 * Safety: one device does the work (settings.autopilot.dev), only when its records are in step with the others; every job has its
 * own note id (ap-...), so it is never done twice, not even after the record is deleted; amounts above the owner's limit, cash
 * drawer expenses, bills with VAT (the new tax invoice is needed), late jobs and customers over their credit limit wait for a tap.
 */
var AP_LIMIT = 5000, AP_WAIT_MS = 10 * 60000, AP_LATE_DAYS = 7;
var AP_JOBS = [
  ['exp', 'Record repeating expenses', 'On their day each month, with the same amount as last time.'],
  ['sup', 'Record monthly supplier bills', 'Added to what you owe the supplier. Nothing is paid.'],
  ['rec', 'Make monthly customer invoices', 'Made on the due day and put on the customer\u2019s account. You send them.'],
  ['inv', 'Put credit invoices on account', 'Ten minutes after you issue the invoice, if the customer is saved.'],
  ['po', 'Write draft purchase orders', 'One draft for each supplier when stock runs low. You check it and order.']
];
function apCfg(){ var c = (State.settings && State.settings.autopilot) || {}; return { on:c.on || {}, max:c.max > 0 ? Number(c.max) : AP_LIMIT, dev:c.dev || '', since:c.since || {} }; }
function apAnyOn(){ var o = apCfg().on; return AP_JOBS.some(function(j){ return !!o[j[0]]; }); }
function apSet(key, on){
  if(!isOwner()) return false;
  var c = apCfg(), o = Object.assign({}, c.on), si = Object.assign({}, c.since); o[key] = !!on; if(on) si[key] = new Date().toISOString();
  btSave({ autopilot:{ on:o, max:c.max, dev:on || !c.dev ? Dev.id() : c.dev, since:si } });
  try{ logAudit('update', 'settings', null, 'Autopilot: ' + key + (on ? ' switched on' : ' switched off')); }catch(e){}
  return true;
}
/** Empty when this device may work now, otherwise the reason in words. */
function apBlocked(){
  if(!agentOn()) return tr('The Pesa AI Assistant is switched off, so Autopilot is paused.');
  if(apCfg().dev !== Dev.id()) return tr('Autopilot works on another device of yours, so that nothing is done twice.');
  var s = 'off'; try{ s = Sync.status().state; }catch(e){}
  return s === 'off' || s === 'ok' || s === 'cloud' ? '' : tr('Autopilot waits until this device is in step with your other devices.');
}
function apReady(){ var r = State.ready || {}; return ['expenses', 'supplierInvoices', 'suppliers', 'recurring', 'customers', 'invoices', 'purchaseOrders', 'products', 'sales', 'settings', 'agentNotes'].every(function(k){ return r[k] === true; }); }

/** What is due now: {key, id, title, amount, wait (reason, or empty), run()}. Reading it changes nothing. */
function apPlan(now){
  now = now || new Date();
  var c = apCfg(), mk = autoMonthKey(now), out = [], today = todayKey(now);
  var add = function(key, id, title, amount, wait, run){ if(!agentHas(id)) out.push({ key:key, id:id, title:title, amount:amount, wait:wait || (amount > c.max && key !== 'po' ? tr('above your limit') : ''), run:run }); };
  autoRepeatDue(now).forEach(function(x){
    var e = x.e, id = 'ap-exp-' + x.series + '-' + mk;
    add('exp', id, (e.category || 'Other') + (e.note ? ' (' + e.note + ')' : ''), autoM(e.amount), e.paidFrom === 'Cash drawer' ? tr('paid from the cash drawer') : Number(e.vat) > 0 ? tr('has VAT, so it needs this month\u2019s tax invoice') : '',
      function(){ return autoRecordRepeat([{ series:x.series, e:e, docId:id, by:'Autopilot' }]) ? { docs:[['expenses', id]], series:x.series } : null; });
  });
  autoSupDue(now).forEach(function(x){
    var e = x.e, id = 'ap-sup-' + x.series + '-' + mk;
    add('sup', id, autoSupName(e.supplierId), autoM(e.amount), Number(e.vat) > 0 ? tr('has VAT, so it needs this month\u2019s tax invoice') : '',
      function(){ return autoRecordSupRepeat([{ series:x.series, e:e, docId:id, by:'Autopilot' }]) ? { docs:[['supplierInvoices', id]], series:x.series } : null; });
  });
  var room = {};   // what each customer would owe after the invoices already planned in this run
  var over = function(cu, amt){ var b = (room[cu.id] != null ? room[cu.id] : Number(cu.balance) || 0) + amt; if(cu.creditLimit > 0 && b > cu.creditLimit) return true; room[cu.id] = b; return false; };
  btRecurringDue().forEach(function(r){
    var cu = autoRecCustomer(r), amt = autoInvTax({ items:r.items || [], dateStr:today }).amount;
    add('rec', 'ap-rec-' + r.id + '-' + r.nextDue, r.billToName || (cu && cu.name) || tr('Customer'), amt, !cu ? tr('not a saved customer') : btDiffDays(r.nextDue, today) > AP_LATE_DAYS ? tr('more than a week late') : over(cu, amt) ? tr('over the customer\u2019s credit limit') : '',
      function(){ var m = autoMakeRecurring([r], true, 'Autopilot')[0]; return m ? { number:m.number } : null; });
  });
  autoInvNotOnAccount().forEach(function(i){
    var at = new Date(i.createdAt || 0).getTime(), cu = autoInvCustomer(i), amt = autoInvTax(i).amount;
    if(now.getTime() - at < AP_WAIT_MS) return;
    add('inv', 'ap-inv-' + i.id, (i.number || '') + ' ' + (i.billToName || ''), amt, !cu ? tr('not a saved customer') : !(c.since.inv && at >= new Date(c.since.inv).getTime()) ? tr('issued before you switched this on') : over(cu, amt) ? tr('over the customer\u2019s credit limit') : '',
      function(){ return autoPutOnAccount(i, cu, 'Autopilot') ? { number:i.number } : null; });
  });
  if(c.on.po){
    var by = {}, wk = autoWeekKey(now);
    smReorderList().forEach(function(r){ var s = r.product.supplierId; if(s && r.qty > 0 && (State.suppliers || []).some(function(x){ return x.id === s; })) (by[s] || (by[s] = [])).push(r); });
    Object.keys(by).forEach(function(s){
      if((State.purchaseOrders || []).some(function(p){ return p.supplierId === s && p.status === 'draft'; })) return;   // the owner still has a draft to look at
      var id = 'ap-po-' + s + '-' + wk, items = by[s].slice(0, 60).map(function(r){ return { productId:r.product.id, name:r.product.name, qty:r.qty, cost:Number(r.product.costPrice) || 0 }; });
      add('po', id, autoSupName(s) + ', ' + items.length + ' ' + tr(items.length === 1 ? 'product' : 'products'), autoM(items.reduce(function(a, x){ return a + x.qty * x.cost; }, 0)), '',
        function(){ refs.purchaseOrders.doc(id).set({ supplierId:s, items:items, status:'draft', createdAt:new Date().toISOString(), by:'Autopilot' }); try{ logAudit('create', 'purchaseOrder', id, 'Autopilot wrote a draft order with ' + items.length + ' line(s)'); }catch(e){} return { docs:[['purchaseOrders', id]] }; });
    });
  }
  return out;
}
var AP_DONE = { exp:'Expense recorded', sup:'Supplier bill recorded', rec:'Invoice made and put on account', inv:'Invoice put on account', po:'Draft order written' };
function apRun(now){
  if(!apAnyOn() || !agentCanRun() || !agentReady() || !apReady() || apBlocked()) return [];
  var on = apCfg().on, done = [];
  apPlan(now).forEach(function(j){
    if(!on[j.key] || j.wait) return;
    var r = null; try{ r = j.run(); }catch(e){ r = null; }
    if(!r) return;
    agentNote(j.id, Object.assign({ kind:'autopilot', job:j.key, level:'info', title:tr(AP_DONE[j.key]) + ': ' + j.title, body:(r.number ? r.number + ', ' : '') + fmtMoney(j.amount), amount:j.amount, status:'done', go:'auto:pilot', label:'Open Autopilot' }, r));
    done.push(j);
  });
  if(done.length) agentTellOwner(tr('Autopilot finished') + ' ' + done.length + ' ' + tr(done.length === 1 ? 'job' : 'jobs'), done.slice(0, 5).map(function(j){ return tr(AP_DONE[j.key]) + ': ' + j.title + ' ' + fmtMoney(j.amount); }).join('. ') + '.', false);
  return done;
}
function apLog(){ return agentNotesList().filter(function(n){ return n.kind === 'autopilot'; }); }
function apDocOf(n){ var d = n.docs && n.docs[0]; return d ? (State[d[0]] || []).find(function(x){ return x.id === d[1]; }) : null; }
function apCanUndo(n){ var d = apDocOf(n); return !!(d && n.status !== 'undone' && (n.job !== 'po' || d.status === 'draft')); }
/** Takes back one job with the usual approval. A repeating expense or bill is then left out for this month, so it does not come back. */
function apUndo(n, after){
  if(!apCanUndo(n)) return;
  withRemoval(n.title, function(){
    n.docs.forEach(function(d){ refs[d[0]].doc(d[1]).delete(); });
    if(n.series) autoSkipRepeat([{ series:n.series }]);
    n.status = 'undone'; try{ refs.agentNotes.doc(n.id).update({ status:'undone' }); }catch(e){}
    toast(tr('Taken back')); if(after) setTimeout(after, 250);
  });
}

/* ---- Pesa notices a regular expense that is not ticked Repeats every month: once in each of the last three months, amounts within 10% ---- */
function apSpot(now){
  now = now || new Date();
  var by = {}, ser = {}, key = function(e){ return (e.category || '') + '|' + String(e.note || '').trim().toLowerCase(); }, no = (State.settings && State.settings.apSpotNo) || {};
  autoRepeatSeries().forEach(function(s){ ser[key(s.head)] = 1; });
  (State.expenses || []).forEach(function(e){ if(e && e.id && Number(e.amount) > 0 && ['Stock purchase', 'PAYE and deductions paid', 'Other'].indexOf(e.category) < 0) (by[key(e)] || (by[key(e)] = [])).push(e); });
  var months = [1, 2, 3].map(function(i){ return autoMonthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)); });
  return Object.keys(by).filter(function(k){ return !ser[k] && !no[k]; }).map(function(k){
    var hit = months.map(function(m){ return by[k].filter(function(e){ return autoMonthKey(new Date(e.createdAt)) === m; }); });
    if(hit.some(function(h){ return h.length !== 1; })) return null;
    var es = hit.map(function(h){ return h[0]; }), am = es.map(function(e){ return Number(e.amount); });
    if(Math.max.apply(null, am) > Math.min.apply(null, am) * 1.1) return null;
    var cur = by[k].filter(function(e){ return autoMonthKey(new Date(e.createdAt)) === autoMonthKey(now); });
    if(cur.length > 1) return null;
    return { key:k, e:cur[0] || es[0], day:new Date(es[0].createdAt).getDate() };
  }).filter(Boolean);
}
function apSpotYes(s){ refs.expenses.doc(s.e.id).update({ repeat:'monthly', repeatDay:s.day }); try{ logAudit('update', 'expense', s.e.id, 'Set to repeat every month'); }catch(e){} }
function apSpotNo(s){ var n = Object.assign({}, (State.settings && State.settings.apSpotNo) || {}); n[s.key] = 1; btSave({ apSpotNo:n }); }

/* ---- the page ---- */
function apOpenSheet(){
  if(!autoStaff()){ toast(tr('Only the owner or a manager can see this.')); return; }
  var c = apCfg(), own = isOwner(), why = apAnyOn() ? apBlocked() : '', plan = apPlan(), log = apLog().slice(0, 30), spot = apSpot();
  var row = function(t, s, r){ return '<div class="row"><div class="main"><div class="title">' + esc(t) + '</div><div class="sub">' + esc(s) + '</div></div>' + (r ? '<div class="trail" style="display:flex;gap:6px;align-items:center;">' + r + '</div>' : '') + '</div>'; };
  var btn = function(a, i, t){ return '<button class="btn btn-ghost" type="button" data-' + a + '="' + i + '" style="padding:8px 12px;font-size:13px;">' + esc(tr(t)) + '</button>'; };
  var html = '<style>.ap-pg .row .sub, .ap-pg .row .title{ white-space:normal !important; overflow:visible !important; } .ap-pg input[type=checkbox]{ accent-color:#22D39A; }</style><div class="ap-pg"><div class="sheet-head"><h2>' + tr('Autopilot') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + esc(tr('Choose the jobs Pesa may finish without asking. It never sends a message, pays anyone, deletes anything or changes a price.')) + '</div>' +
    (why ? '<div class="banner" style="display:block;" id="apWhy">' + esc(why) + (own && c.dev !== Dev.id() ? '<div style="margin-top:8px;"><button class="btn btn-ghost" id="apHere" type="button">' + tr('Work on this device instead') + '</button></div>' : '') + '</div>' : '') +
    '<div class="rowlist">' + AP_JOBS.map(function(j){ return '<label class="row" style="cursor:pointer;"><div class="main"><div class="title">' + esc(tr(j[1])) + '</div><div class="sub">' + esc(tr(j[2])) + '</div></div><div class="trail"><input type="checkbox" data-apj="' + j[0] + '" aria-label="' + esc(tr(j[1])) + '"' + (c.on[j[0]] ? ' checked' : '') + (own ? '' : ' disabled') + ' style="width:24px;height:24px;"></div></label>'; }).join('') + '</div>' +
    '<div class="field" style="margin-top:14px;"><label for="apMax">' + tr('Ask me first above this amount (N$)') + '</label><input id="apMax" type="number" inputmode="decimal" min="1" step="1" value="' + c.max + '"' + (own ? '' : ' disabled') + '></div>' +
    (own ? '' : '<div class="banner" style="display:block;">' + tr('Only the owner can change Autopilot.') + '</div>') +
    (spot.length ? '<div class="section-title">' + tr('Pesa noticed') + '</div><div class="rowlist">' + spot.map(function(s, i){ return row((s.e.category || '') + (s.e.note ? ' (' + s.e.note + ')' : '') + ' ' + fmtMoney(s.e.amount), tr('You recorded this once in each of the last three months. Repeat it every month?'), btn('apno', i, 'No') + btn('apyes', i, 'Repeat it')); }).join('') + '</div>' : '') +
    (plan.length ? '<div class="section-title">' + tr('Due now') + '</div><div class="rowlist">' + plan.map(function(j, i){ var off = !c.on[j.key]; return row(j.title + ' ' + fmtMoney(j.amount), off ? tr('This job is switched off, so it waits for you.') : j.wait ? tr('Waits for you') + ': ' + j.wait : tr('Autopilot does this at its next check.'), (off || j.wait) && j.key !== 'po' ? btn('apgo', i, 'Open') : ''); }).join('') + '</div>' : '') +
    '<div class="section-title">' + tr('Done by Autopilot') + '</div>' + (log.length ? '<div class="rowlist">' + log.map(function(n, i){ return row(n.title, n.body + ' \u00b7 ' + fmtDateTime(n.createdAt) + (n.status === 'undone' ? ' \u00b7 ' + tr('Taken back') : ''), apCanUndo(n) ? btn('apun', i, 'Take back') : ''); }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('Nothing yet') + '</div></div>') +
    '<div class="actions">' + (apAnyOn() && !why ? '<button class="btn btn-primary btn-block" id="apNow" type="button">' + tr('Check now') + '</button>' : '') + '<button class="btn btn-ghost btn-block" id="apX" type="button">' + tr('Close') + '</button></div></div>';
  var ov = openSheet(html), again = function(){ closeModal(); setTimeout(apOpenSheet, 230); };
  var each = function(a, fn){ ov.querySelectorAll('[data-' + a + ']').forEach(function(b){ b.addEventListener('click', function(){ fn(+b.getAttribute('data-' + a)); }); }); };
  ov.querySelectorAll('[data-apj]').forEach(function(b){ b.addEventListener('change', function(){ if(!apSet(b.getAttribute('data-apj'), b.checked)) b.checked = !b.checked; else again(); }); });
  ov.querySelector('#apMax').addEventListener('change', function(){
    var v = parseFloat(this.value); if(!own) return; if(!(v > 0)){ this.value = c.max; toast(tr('Enter an amount above 0')); return; }
    btSave({ autopilot:Object.assign({}, State.settings.autopilot, { max:autoM(v) }) }); toast(tr('Limit saved')); again();
  });
  var h = ov.querySelector('#apHere'); if(h) h.addEventListener('click', function(){ btSave({ autopilot:Object.assign({}, State.settings.autopilot, { dev:Dev.id() }) }); again(); });
  each('apyes', function(i){ apSpotYes(spot[i]); toast(tr('It now repeats every month')); again(); });
  each('apno', function(i){ apSpotNo(spot[i]); again(); });
  each('apgo', function(i){ autoGo(plan[i].key); });
  each('apun', function(i){ apUndo(log[i], again); });
  var nw = ov.querySelector('#apNow'); if(nw) nw.addEventListener('click', function(){ var d = apRun(); toast(d.length ? d.length + ' ' + tr(d.length === 1 ? 'job done' : 'jobs done') : tr('Nothing to do right now')); again(); });
  ov.querySelector('#apX').addEventListener('click', closeModal);
}

/* ---- Blaze understands ---- */
function apParse(raw){
  var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  if(!/^(?:(?:blaze|pesa|please)[\s,]+)*(?:(?:open|show|start|turn on|switch on|set up|turn off|switch off|stop)\s+(?:me\s+)?(?:the\s+)?)?auto ?pilot$|^what did (?:the )?auto ?pilot do$/.test(q)) return null;
  if(!autoStaff()) return { text:tr('Only the owner or a manager can see this.') };
  var L = apLog().slice(0, 5), c = apCfg();
  return { text:tr('Autopilot finishes the routine jobs you choose. You switch each one on or off on its page.'), lines:AP_JOBS.map(function(j){ return tr(j[1]) + ': ' + tr(c.on[j[0]] ? 'on' : 'off'); }).concat(L.map(function(n){ return n.title + ' ' + n.body; })),
    confirmLabel:'Open Autopilot', confirm:function(){ setTimeout(apOpenSheet, 300); return tr('Opening Autopilot.'); } };
}
(function(){
  var at = agentTick; agentTick = function(){ try{ apRun(); }catch(e){} return at.apply(this, arguments); };   // first, so the reminders only name what is left
  var ap = agentParse; agentParse = function(raw){ var r = null; try{ r = apParse(raw); }catch(e){ r = null; } return r || ap.apply(this, arguments); };
  var ag = autoGo; autoGo = function(k){ if(k === 'pilot'){ closeModal(); setTimeout(apOpenSheet, 220); return; } return ag.apply(this, arguments); };
  var bs = openBizSection; openBizSection = function(k){ if(k === 'autopilot'){ apOpenSheet(); return; } return bs.apply(this, arguments); };
})();
