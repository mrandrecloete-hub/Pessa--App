/* ============================== ENTERPRISE TOOLS: product families, branches, transfers, sales channels, shift breaks ==============================
 * Built for businesses with many items, branches and staff. Everything sits on the existing records, so selling, receipts, VAT, the till and the books keep working.
 *  - Product families: each variant (colour, size and so on) is an ordinary product that carries parentId, parentName and variantAttrs.
 *  - Branch dashboard: sales, profit and stock value for every branch side by side, read only.
 *  - Stock transfers between branches: sent (leaves the first branch), then received (joins the second). State.entTransfers.
 *  - Sales channels: online orders (WooCommerce, Shopify, BigCommerce or a CSV) are recorded through the normal Charge sheet; a stock file and a stock queue
 *    keep the online shop in step. State.channelLogs. Pesa only talks to the web address the owner types in.
 *  - Shift breaks: break start and end saved on the clock log (breaks:[{from,to}]), taken off the hours worked.
 * Wording avoids dashes on purpose. Nothing here claims approval by any authority. */
function entList(n){ var a = State[n]; return Array.isArray(a) ? a : []; }
function entSave(coll, id, doc){ id = id || uid(''); refs[coll].doc(id).set(doc); var o = Object.assign({ id:id }, doc), l = entList(coll).filter(function(x){ return x.id !== id; }); l.push(o); State[coll] = l; return o; }
function entPatch(coll, id, patch){ try{ refs[coll].doc(id).update(patch); }catch(e){} entList(coll).forEach(function(x){ if(x.id === id) Object.assign(x, patch); }); }
function entBranchName(id){ if(!id) return tr('Whole shop'); var b = (State.branches || []).find(function(x){ return x.id === id; }); return b ? b.name : tr('Branch'); }
function entNow(){ return new Date().toISOString(); }
function entWho(){ return State.session ? State.session.name : ''; }
function entTimeAgo(iso){ var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? tr('just now') : m < 60 ? m + ' ' + tr('min') : Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm'; }
function entNeedManager(){ if(isManagerOrOwner()) return false; toast(tr('That page is for owners and managers.')); return true; }
function entFileDownload(name, text, type){ try{ var b = new Blob([text], { type:type || 'text/csv;charset=utf-8' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ try{ URL.revokeObjectURL(a.href); a.remove(); }catch(e){} }, 800); }catch(e){ toast(tr('Could not save the file here')); } }
function entCsvCell(v){ v = csvGuard(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

/* ---------------- the hub ---------------- */
function openEnterpriseSheet(){
  if(entNeedManager()) return;
  var rows = [
    ['families', 'Product families (colour, size and more)', 'One item with many variants, stock for each'],
    ['branchdash', 'Branch dashboard', 'Sales, profit and stock for every branch side by side'],
    ['transfers', 'Stock transfers between branches', 'Send stock, track it on the way, receive it'],
    ['channels', 'Sales channels and online shop', 'Online orders and a stock file for WooCommerce, Shopify or BigCommerce'],
    ['shop', 'Pesa Shop: order page for customers', 'A page customers order from on WhatsApp, a price list to share, and orders read into the cart']
  ];
  var html = '<div class="sheet-head"><h2>' + tr('Enterprise tools') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('For bigger operations with many items, branches and staff. Everything here works with your normal stock, sales and books.') + '</div>' +
    '<div class="rowlist">' + rows.map(function(r){ return '<button class="row" type="button" data-ent="' + r[0] + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + tr(r[1]) + '</div><div class="sub">' + tr(r[2]) + '</div></div></button>'; }).join('') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost" id="enClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#enClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-ent]').forEach(function(b){ b.addEventListener('click', function(){ var k = b.getAttribute('data-ent'); closeModal(); entOpen(k); }); });
}
function entOpen(k){
  if(k === 'families') openFamiliesSheet(); else if(k === 'branchdash') openBranchDashSheet('month'); else if(k === 'transfers') openTransfersSheet();
  else if(k === 'channels') openChannelsSheet(); else if(k === 'shop') openShopSheet();
}

/* ---------------- product families (matrix inventory) ---------------- */
function entFamilies(){
  var map = {};
  (State.products || []).forEach(function(p){ if(!p.parentId) return; var f = map[p.parentId] || (map[p.parentId] = { id:p.parentId, name:p.parentName || p.name, kids:[] }); f.kids.push(p); });
  return Object.keys(map).map(function(k){ return map[k]; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); });
}
function entSplitValues(s){ var seen = {}; return String(s || '').split(',').map(function(x){ return x.trim(); }).filter(function(x){ if(!x || seen[x.toLowerCase()]) return false; seen[x.toLowerCase()] = 1; return true; }).slice(0, 40); }
/* every combination of the option values, e.g. {Colour:[Blue,Red], Size:[S,M]} gives four variants */
function entCombos(axes){
  var out = [{}];
  axes.forEach(function(ax){ var next = []; out.forEach(function(o){ ax.values.forEach(function(v){ var c = Object.assign({}, o); c[ax.name] = v; next.push(c); }); }); out = next; });
  return out;
}
function entVariantName(parent, attrs){ var v = Object.keys(attrs).map(function(k){ return attrs[k]; }).join(' / '); return (parent + ' ' + v).slice(0, 120); }
function entCreateFamily(o){
  var axes = [];
  [[o.ax1, o.v1], [o.ax2, o.v2], [o.ax3, o.v3]].forEach(function(p){ var vals = entSplitValues(p[1]); if(vals.length) axes.push({ name:String(p[0] || '').trim() || ('Option ' + (axes.length + 1)), values:vals }); });
  if(!o.name || !axes.length) return { error:'Give the item a name and at least one option with values.' };
  var combos = entCombos(axes);
  if(combos.length > 200) return { error:'That makes ' + combos.length + ' variants. The most in one family is 200.' };
  var pid = uid('fam_'), made = 0, skipped = 0, now = entNow(), branch = (State.settings.currentBranchId && State.settings.currentBranchId !== 'all') ? State.settings.currentBranchId : null;
  combos.forEach(function(attrs, i){
    var nm = entVariantName(o.name, attrs);
    if((State.products || []).some(function(p){ return String(p.name).toLowerCase() === nm.toLowerCase() && (p.branchId || null) === branch; })){ skipped++; return; }
    var q = Math.max(0, parseInt(o.qty, 10) || 0), cost = Number(o.cost) || 0, sell = Number(o.sell) || 0;
    var data = { name:nm, category:o.category || '', unit:'', costPrice:cost, sellPrice:sell, stockQty:q, lowStock:o.low === '' || o.low == null ? null : parseInt(o.low, 10), barcode:o.prefix ? (String(o.prefix).trim() + String(i + 1).padStart(3, '0')) : '', parentId:pid, parentName:o.name, variantAttrs:attrs, createdAt:now, updatedAt:now };
    if(branch) data.branchId = branch;
    if(q) recordStockMove('manual', q, q * cost, q * sell, 'Added ' + nm);
    refs.products.doc().set(data); made++;
  });
  logAudit('create', 'product', pid, 'Product family ' + o.name + ': ' + made + ' variants');
  return { made:made, skipped:skipped, parentId:pid };
}
function openFamiliesSheet(){
  if(entNeedManager()) return;
  var fams = entFamilies();
  var html = '<div class="sheet-head"><h2>' + tr('Product families') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Make one item with many variants, for example a shirt in Blue and Red, sizes S, M and L. Each variant is a normal product, so it sells, scans and counts like any other.') + '</div>' +
    (fams.length ? '<div class="rowlist">' + fams.map(function(f){ var tot = f.kids.reduce(function(a, p){ return a + (Number(p.stockQty) || 0); }, 0); return '<button class="row" type="button" data-fam="' + esc(f.id) + '" style="width:100%;text-align:left;"><div class="main"><div class="title">' + esc(f.name) + '</div><div class="sub">' + f.kids.length + ' ' + tr('variants') + '</div></div><div class="trail num">' + tot + ' ' + tr('in stock') + '</div></button>'; }).join('') + '</div>' : '<div class="empty-note" style="padding:10px 2px;">' + tr('No families yet.') + '</div>') +
    '<div class="section-title">' + tr('New family') + '</div>' +
    '<div class="field"><label>' + tr('Item name') + '</label><input id="fmName" placeholder="' + esc(tr('e.g. Work shirt')) + '"></div>' +
    '<div class="field"><label>' + tr('Category') + '</label><input id="fmCat"></div>' +
    [1, 2, 3].map(function(n){ return '<div class="field-row"><div class="field"><label>' + tr('Option') + ' ' + n + (n > 1 ? ' (' + tr('optional') + ')' : '') + '</label><input id="fmAx' + n + '" placeholder="' + esc(tr(n === 1 ? 'Colour' : n === 2 ? 'Size' : 'Style')) + '"></div><div class="field"><label>' + tr('Values, separated by commas') + '</label><input id="fmV' + n + '" placeholder="' + esc(n === 1 ? 'Blue, Red' : n === 2 ? 'S, M, L' : '') + '"></div></div>'; }).join('') +
    '<div class="field-row"><div class="field"><label>' + tr('Cost price') + '</label><input id="fmCost" type="number" step="0.01" min="0"></div><div class="field"><label>' + tr('Selling price') + '</label><input id="fmSell" type="number" step="0.01" min="0"></div></div>' +
    '<div class="field-row"><div class="field"><label>' + tr('Starting stock for each variant') + '</label><input id="fmQty" type="number" min="0" value="0"></div><div class="field"><label>' + tr('Low stock alert') + '</label><input id="fmLow" type="number" min="0"></div></div>' +
    '<div class="field"><label>' + tr('Barcode start (optional, a number is added for each variant)') + '</label><input id="fmPre"></div>' +
    '<div id="fmCount" class="note" style="margin:4px 0 8px;"></div>' +
    '<div class="actions"><button class="btn btn-primary" id="fmMake" type="button">' + tr('Create variants') + '</button><button class="btn btn-ghost" id="fmClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  function val(id){ return ov.querySelector('#' + id).value; }
  function count(){ var n = 1, any = false; [1, 2, 3].forEach(function(i){ var c = entSplitValues(val('fmV' + i)).length; if(c){ n *= c; any = true; } }); ov.querySelector('#fmCount').textContent = any ? (n + ' ' + tr('variants will be made')) : ''; }
  ['fmV1', 'fmV2', 'fmV3'].forEach(function(id){ ov.querySelector('#' + id).addEventListener('input', count); });
  ov.querySelector('#fmClose').addEventListener('click', closeModal);
  ov.querySelector('#fmMake').addEventListener('click', function(){
    var r = entCreateFamily({ name:val('fmName').trim(), category:val('fmCat').trim(), ax1:val('fmAx1'), v1:val('fmV1'), ax2:val('fmAx2'), v2:val('fmV2'), ax3:val('fmAx3'), v3:val('fmV3'), cost:val('fmCost'), sell:val('fmSell'), qty:val('fmQty'), low:val('fmLow'), prefix:val('fmPre') });
    if(r.error){ toast(tr(r.error)); return; }
    toast(r.made + ' ' + tr('variants made') + (r.skipped ? ', ' + r.skipped + ' ' + tr('already existed') : '')); closeModal(); setTimeout(openFamiliesSheet, 350);
  });
  ov.querySelectorAll('[data-fam]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openFamilySheet(b.getAttribute('data-fam')); }); });
}
function openFamilySheet(id){
  var f = entFamilies().find(function(x){ return x.id === id; }); if(!f){ openFamiliesSheet(); return; }
  var axes = []; f.kids.forEach(function(p){ Object.keys(p.variantAttrs || {}).forEach(function(k){ if(axes.indexOf(k) < 0) axes.push(k); }); });
  var grid = '';
  if(axes.length === 2){
    var rowsV = [], colsV = []; f.kids.forEach(function(p){ var a = (p.variantAttrs || {})[axes[0]], b = (p.variantAttrs || {})[axes[1]]; if(rowsV.indexOf(a) < 0) rowsV.push(a); if(colsV.indexOf(b) < 0) colsV.push(b); });
    grid = '<div style="overflow:auto;"><table class="tbl" style="width:100%;border-collapse:collapse;"><thead><tr><th style="text-align:left;">' + esc(axes[0]) + ' / ' + esc(axes[1]) + '</th>' + colsV.map(function(c){ return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + rowsV.map(function(r){
      return '<tr><td style="font-weight:700;">' + esc(r) + '</td>' + colsV.map(function(c){ var p = f.kids.find(function(x){ return (x.variantAttrs || {})[axes[0]] === r && (x.variantAttrs || {})[axes[1]] === c; }); return '<td class="num" style="text-align:center;">' + (p ? (Number(p.stockQty) || 0) : '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  var html = '<div class="sheet-head"><h2>' + esc(f.name) + '</h2></div>' + grid +
    '<div class="rowlist">' + f.kids.sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }).map(function(p){ return '<div class="row"><div class="main"><div class="title">' + esc(Object.keys(p.variantAttrs || {}).map(function(k){ return p.variantAttrs[k]; }).join(' / ') || p.name) + '</div><div class="sub">' + esc(p.barcode || '') + '</div></div><div class="trail num">' + (Number(p.stockQty) || 0) + ' · ' + fmtMoney(p.sellPrice || 0) + '</div></div>'; }).join('') + '</div>' +
    '<div class="section-title">' + tr('Change the price of every variant') + '</div>' +
    '<div class="field-row"><div class="field"><label>' + tr('Cost price') + '</label><input id="fpCost" type="number" step="0.01" min="0"></div><div class="field"><label>' + tr('Selling price') + '</label><input id="fpSell" type="number" step="0.01" min="0"></div></div>' +
    '<div class="actions"><button class="btn btn-primary" id="fpSave" type="button">' + tr('Apply to all') + '</button><button class="btn btn-ghost" id="fpBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#fpBack').addEventListener('click', function(){ closeModal(); openFamiliesSheet(); });
  ov.querySelector('#fpSave').addEventListener('click', function(){
    var c = ov.querySelector('#fpCost').value, s = ov.querySelector('#fpSell').value; if(c === '' && s === ''){ toast(tr('Type a price first')); return; }
    f.kids.forEach(function(p){ var patch = { updatedAt:entNow() }; if(c !== '') patch.costPrice = Number(c) || 0; if(s !== '') patch.sellPrice = Number(s) || 0; refs.products.doc(p.id).update(patch); });
    logAudit('update', 'product', id, 'Prices changed for family ' + f.name); toast(tr('Prices updated')); closeModal(); setTimeout(function(){ openFamilySheet(id); }, 300);
  });
}

/* ---------------- branch dashboard ---------------- */
function entPeriodFrom(period){ var t = todayKey(); return period === 'today' ? t : period === 'year' ? t.slice(0, 4) + '-01-01' : t.slice(0, 7) + '-01'; }
function entBranchRows(period){
  var from = entPeriodFrom(period), map = {};
  function row(id){ var k = id || ''; return map[k] || (map[k] = { id:k, name:entBranchName(id || null), sales:0, count:0, profit:0, stockCost:0, items:0, low:0 }); }
  (State.branches || []).forEach(function(b){ row(b.id); });
  (State.sales || []).forEach(function(s){ if(acctDK(s.createdAt) < from) return; var r = row(s.branchId); r.sales += Number(s.total) || 0; r.profit += dpSaleProfit(s); if(!s.refundOf && (Number(s.total) || 0) > 0) r.count++; });
  (State.products || []).forEach(function(p){ var r = row(p.branchId), q = Number(p.stockQty) || 0; r.stockCost += q * (Number(p.costPrice) || 0); r.items += 1; if(p.lowStock != null && q <= Number(p.lowStock)) r.low++; });
  return Object.keys(map).map(function(k){ return map[k]; }).filter(function(r){ return r.id || r.sales || r.items; }).sort(function(a, b){ return b.sales - a.sales; });
}
function openBranchDashSheet(period){
  if(entNeedManager()) return;
  period = period || 'month';
  var rows = entBranchRows(period), tot = rows.reduce(function(a, r){ a.sales += r.sales; a.profit += r.profit; a.count += r.count; a.stock += r.stockCost; a.low += r.low; return a; }, { sales:0, profit:0, count:0, stock:0, low:0 });
  var best = rows.length ? Math.max.apply(null, rows.map(function(r){ return r.sales; })) : 0;
  var html = '<div class="sheet-head"><h2>' + tr('Branch dashboard') + '</h2></div>' +
    '<div class="actions" style="margin-bottom:8px;">' + [['today', 'Today'], ['month', 'This month'], ['year', 'This year']].map(function(p){ return '<button class="btn ' + (p[0] === period ? 'btn-primary' : 'btn-ghost') + '" type="button" data-bp="' + p[0] + '">' + tr(p[1]) + '</button>'; }).join('') + '</div>' +
    '<div class="stats"><div class="stat"><div class="lbl">' + tr('Sales') + '</div><div class="v num">' + fmtMoney(tot.sales) + '</div></div><div class="stat"><div class="lbl">' + tr('Profit on sales') + '</div><div class="v num">' + fmtMoney(tot.profit) + '</div></div><div class="stat"><div class="lbl">' + tr('Sales made') + '</div><div class="v num">' + tot.count + '</div></div><div class="stat"><div class="lbl">' + tr('Stock at cost') + '</div><div class="v num">' + fmtMoney(tot.stock) + '</div></div></div>' +
    (rows.length ? '<div class="rowlist">' + rows.map(function(r){ var w = best > 0 ? Math.max(2, Math.round(Math.max(0, r.sales) * 100 / best)) : 0;
      return '<div class="row" data-bbranch="' + esc(r.id) + '"><div class="main"><div class="title">' + esc(r.name) + '</div><div class="sub">' + r.count + ' ' + tr(r.count === 1 ? 'sale' : 'sales') + ' · ' + tr('profit') + ' ' + fmtMoney(r.profit) + ' · ' + tr('stock') + ' ' + fmtMoney(r.stockCost) + (r.low ? ' · ' + r.low + ' ' + tr('low') : '') + '</div><div style="height:6px;border-radius:3px;background:rgba(8,120,90,.15);margin-top:6px;"><div style="height:6px;border-radius:3px;background:#0B7A5C;width:' + w + '%;"></div></div></div><div class="trail num">' + fmtMoney(r.sales) + '</div></div>'; }).join('') + '</div>' : '<div class="empty-note">' + tr('No branches yet. Add branches from the menu.') + '</div>') +
    '<div class="note" style="margin:8px 0;">' + tr('Stock with no branch is shown as Whole shop. Refunds are taken off the sales.') + ' ' + tr('Profit on sales leaves VAT out and is before running costs.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost" id="bdCsv" type="button">' + tr('Download CSV') + '</button><button class="btn btn-ghost" id="bdClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelector('#bdClose').addEventListener('click', closeModal);
  ov.querySelectorAll('[data-bp]').forEach(function(b){ b.addEventListener('click', function(){ closeModal(); openBranchDashSheet(b.getAttribute('data-bp')); }); });
  ov.querySelector('#bdCsv').addEventListener('click', function(){
    var lines = [['Branch', 'Sales', 'Number of sales', 'Profit', 'Stock at cost', 'Low stock items']].concat(rows.map(function(r){ return [r.name, r.sales.toFixed(2), r.count, r.profit.toFixed(2), r.stockCost.toFixed(2), r.low]; }));
    entFileDownload('pesa-branches-' + period + '.csv', lines.map(function(l){ return l.map(entCsvCell).join(','); }).join('\r\n'));
  });
}

/* ---------------- stock transfers between branches ---------------- */
function entTransferSend(fromId, toId, productId, qty){
  var src = (State.products || []).find(function(p){ return p.id === productId; });
  if(!src) return { error:'Pick a product.' };
  qty = parseInt(qty, 10);
  if(!fromId || !toId || fromId === toId) return { error:'Pick two different branches.' };
  if(!(qty > 0)) return { error:'Type how many to send.' };
  if(qty > (Number(src.stockQty) || 0)) return { error:'Only ' + (Number(src.stockQty) || 0) + ' in stock there.' };
  var cost = Number(src.costPrice) || 0, sell = Number(src.sellPrice) || 0;
  refs.products.doc(src.id).update({ stockQty:(Number(src.stockQty) || 0) - qty, updatedAt:entNow() });
  src.stockQty = (Number(src.stockQty) || 0) - qty;
  recordStockMove('manual', -qty, -qty * cost, -qty * sell, 'Transfer out of ' + entBranchName(fromId) + ': ' + src.name);
  var t = entSave('entTransfers', null, { fromBranchId:fromId, toBranchId:toId, productId:src.id, name:src.name, barcode:src.barcode || '', category:src.category || '', cost:cost, sell:sell, qty:qty, status:'sent', sentAt:entNow(), sentBy:entWho() });
  logAudit('create', 'transfer', t.id, 'Sent ' + qty + ' x ' + src.name + ' to ' + entBranchName(toId));
  return { transfer:t };
}
function entTransferReceive(id){
  var t = entList('entTransfers').find(function(x){ return x.id === id; });
  if(!t || t.status !== 'sent') return { error:'This transfer is not waiting.' };
  var dest = (State.products || []).find(function(p){ return (p.branchId || null) === t.toBranchId && ((t.barcode && p.barcode === t.barcode) || String(p.name).toLowerCase() === String(t.name).toLowerCase()); });
  if(dest){ refs.products.doc(dest.id).update({ stockQty:(Number(dest.stockQty) || 0) + t.qty, updatedAt:entNow() }); dest.stockQty = (Number(dest.stockQty) || 0) + t.qty; }
  else { var now = entNow(); refs.products.doc().set({ name:t.name, category:t.category, unit:'', costPrice:t.cost, sellPrice:t.sell, stockQty:t.qty, lowStock:null, barcode:t.barcode, branchId:t.toBranchId, createdAt:now, updatedAt:now }); }
  recordStockMove('manual', t.qty, t.qty * t.cost, t.qty * t.sell, 'Transfer into ' + entBranchName(t.toBranchId) + ': ' + t.name);
  entPatch('entTransfers', id, { status:'received', receivedAt:entNow(), receivedBy:entWho() });
  logAudit('update', 'transfer', id, 'Received ' + t.qty + ' x ' + t.name + ' at ' + entBranchName(t.toBranchId));
  return { ok:true };
}
function openTransfersSheet(){
  if(entNeedManager()) return;
  var br = State.branches || [];
  if(br.length < 2){ openSheet('<div class="sheet-head"><h2>' + tr('Stock transfers') + '</h2></div><div class="banner" style="display:block;">' + tr('Add at least two branches first (Menu, Branches). Then you can move stock between them.') + '</div><div class="actions"><button class="btn btn-ghost" id="trX" type="button">' + tr('Close') + '</button></div>').querySelector('#trX').addEventListener('click', closeModal); return; }
  var list = entList('entTransfers').slice().sort(function(a, b){ return String(b.sentAt).localeCompare(String(a.sentAt)); });
  var waiting = list.filter(function(t){ return t.status === 'sent'; });
  var opts = br.map(function(b){ return '<option value="' + esc(b.id) + '">' + esc(b.name) + '</option>'; }).join('');
  var html = '<div class="sheet-head"><h2>' + tr('Stock transfers') + '</h2></div>' +
    (waiting.length ? '<div class="section-title">' + tr('On the way') + '</div><div class="rowlist">' + waiting.map(function(t){ return '<div class="row"><div class="main"><div class="title">' + t.qty + ' x ' + esc(t.name) + '</div><div class="sub">' + esc(entBranchName(t.fromBranchId)) + ' to ' + esc(entBranchName(t.toBranchId)) + ' · ' + esc(entTimeAgo(t.sentAt)) + '</div></div><div class="trail"><button class="btn btn-primary" type="button" data-rcv="' + esc(t.id) + '">' + tr('Received') + '</button></div></div>'; }).join('') + '</div>' : '') +
    '<div class="section-title">' + tr('Send stock') + '</div>' +
    '<div class="field-row"><div class="field"><label>' + tr('From branch') + '</label><select id="trFrom">' + opts + '</select></div><div class="field"><label>' + tr('To branch') + '</label><select id="trTo">' + opts + '</select></div></div>' +
    '<div class="field"><label>' + tr('Product') + '</label><select id="trProd"></select></div>' +
    '<div class="field"><label>' + tr('How many') + '</label><input id="trQty" type="number" min="1"></div>' +
    '<div class="note">' + tr('Stock leaves the first branch now and joins the second when it is marked Received.') + '</div>' +
    '<div class="actions"><button class="btn btn-primary" id="trSend" type="button">' + tr('Send') + '</button><button class="btn btn-ghost" id="trClose" type="button">' + tr('Close') + '</button></div>' +
    (list.length ? '<div class="section-title">' + tr('History') + '</div><div class="rowlist">' + list.slice(0, 25).map(function(t){ return '<div class="row"><div class="main"><div class="title">' + t.qty + ' x ' + esc(t.name) + '</div><div class="sub">' + esc(entBranchName(t.fromBranchId)) + ' to ' + esc(entBranchName(t.toBranchId)) + ' · ' + (t.status === 'received' ? tr('received') : tr('on the way')) + '</div></div></div>'; }).join('') + '</div>' : '');
  var ov = openSheet(html);
  if(br.length > 1) ov.querySelector('#trTo').selectedIndex = 1;
  function fill(){ var f = ov.querySelector('#trFrom').value; ov.querySelector('#trProd').innerHTML = (State.products || []).filter(function(p){ return (p.branchId || null) === f && (Number(p.stockQty) || 0) > 0 && !p.isMock; }).sort(function(a, b){ return String(a.name).localeCompare(String(b.name)); }).map(function(p){ return '<option value="' + esc(p.id) + '">' + esc(p.name) + ' (' + (Number(p.stockQty) || 0) + ')</option>'; }).join('') || '<option value="">' + esc(tr('Nothing in stock at this branch')) + '</option>'; }
  fill(); ov.querySelector('#trFrom').addEventListener('change', fill);
  ov.querySelector('#trClose').addEventListener('click', closeModal);
  ov.querySelector('#trSend').addEventListener('click', function(){ var r = entTransferSend(ov.querySelector('#trFrom').value, ov.querySelector('#trTo').value, ov.querySelector('#trProd').value, ov.querySelector('#trQty').value); if(r.error){ toast(tr(r.error)); return; } toast(tr('Sent')); closeModal(); setTimeout(openTransfersSheet, 300); });
  ov.querySelectorAll('[data-rcv]').forEach(function(b){ b.addEventListener('click', function(){ var r = entTransferReceive(b.getAttribute('data-rcv')); if(r.error){ toast(tr(r.error)); return; } toast(tr('Received')); closeModal(); setTimeout(openTransfersSheet, 300); }); });
}

/* ---------------- sales channels (online shop) ---------------- */
var ENT_PLATFORMS = ['WooCommerce', 'Shopify', 'BigCommerce', 'Other online shop'];
function entChannelCfg(){ var c = (State.settings && State.settings.entChannel) || {}; return { platform:c.platform || ENT_PLATFORMS[0], endpoint:c.endpoint || '' }; }
/* one list of orders from any of the three platforms, or from a CSV with the columns order, sku, qty, price */
function entParseOrders(text){
  text = String(text || '').trim(); if(!text) return [];
  var orders = [];
  if(text.charAt(0) === '{' || text.charAt(0) === '['){
    var j; try{ j = JSON.parse(text); }catch(e){ return null; }
    var arr = Array.isArray(j) ? j : (j.orders || j.data || [j]);
    arr.forEach(function(o){
      var lines = o.line_items || o.products || o.items || [];
      orders.push({ id:String(o.id != null ? o.id : (o.number || o.name || '')), ref:String(o.number || o.name || o.order_number || o.id || ''), customer:String((o.billing && ((o.billing.first_name || '') + ' ' + (o.billing.last_name || '')).trim()) || (o.customer && (o.customer.first_name || o.customer.name)) || o.email || ''),
        lines:lines.map(function(l){ return { sku:String(l.sku || l.SKU || '').trim(), name:String(l.name || l.title || ''), qty:Number(l.quantity != null ? l.quantity : l.qty) || 0, price:Number(l.price != null ? l.price : l.price_ex_tax) || 0 }; }) });
    });
  } else {
    var map = {}, rows = text.split(/\r?\n/).map(function(r){ return r.split(',').map(function(c){ return c.trim().replace(/^"|"$/g, ''); }); });
    if(rows.length && /order/i.test(rows[0][0])) rows.shift();
    rows.forEach(function(r){ if(r.length < 3 || !r[0]) return; var o = map[r[0]] || (map[r[0]] = { id:r[0], ref:r[0], customer:'', lines:[] }); o.lines.push({ sku:r[1], name:r[1], qty:Number(r[2]) || 0, price:Number(r[3]) || 0 }); });
    orders = Object.keys(map).map(function(k){ return map[k]; });
  }
  return orders.filter(function(o){ return o.id && o.lines.length; });
}
function entMatchProduct(line){
  var s = String(line.sku || '').toLowerCase(), n = String(line.name || '').toLowerCase();
  return (State.products || []).find(function(p){ return s && String(p.barcode || '').toLowerCase() === s; }) || (State.products || []).find(function(p){ return n && String(p.name).toLowerCase() === n; }) || null;
}
function entOrderDone(platform, id){ return entList('channelLogs').some(function(l){ return l.type === 'order' && l.platform === platform && l.externalOrderId === id && l.status === 'recorded'; }); }
function entRecordOrder(platform, o){
  if(entOrderDone(platform, o.id)) return { error:'Order ' + o.ref + ' is already recorded.' };
  var bad = o.lines.filter(function(l){ return !entMatchProduct(l); });
  if(bad.length) return { error:'Some items do not match a product (match by barcode or exact name): ' + bad.map(function(l){ return l.sku || l.name; }).join(', ') };
  if(State.cart && State.cart.length) return { error:'Finish or clear the sale in the cart first.' };
  var log = entList('channelLogs').find(function(l){ return l.type === 'order' && l.platform === platform && l.externalOrderId === o.id && l.status === 'pending'; }) || entSave('channelLogs', null, { type:'order', platform:platform, externalOrderId:o.id, ref:o.ref, status:'pending', total:o.lines.reduce(function(a, l){ return a + l.qty * l.price; }, 0), createdAt:entNow(), by:entWho() });
  o.lines.forEach(function(l){ var p = entMatchProduct(l); State.cart.push({ productId:p.id, name:p.name, unitPrice:l.price || Number(p.sellPrice) || 0, cost:Number(p.costPrice) || 0, qty:l.qty, unit:p.unit || '', maxQty:Infinity, channelLogId:log.id, channelOrderId:o.id, channel:platform }); });
  return { log:log };
}
function entStockRows(){ return (State.products || []).filter(function(p){ return p.barcode && !p.isMock; }).map(function(p){ return { sku:p.barcode, name:p.name, qty:Math.max(0, Number(p.stockQty) || 0), price:Number(p.sellPrice) || 0, id:p.id }; }); }
function entQueueStockAll(){
  var cfg = entChannelCfg(), n = 0, queued = {};
  entList('channelLogs').forEach(function(l){ if(l.type === 'stock' && l.status === 'queued') queued[l.productId] = l; });
  entStockRows().forEach(function(r){ var q = queued[r.id]; if(q){ if(q.qty !== r.qty){ entPatch('channelLogs', q.id, { qty:r.qty, createdAt:entNow() }); n++; } return; } entSave('channelLogs', null, { type:'stock', platform:cfg.platform, productId:r.id, sku:r.sku, qty:r.qty, status:'queued', createdAt:entNow(), by:entWho() }); n++; });
  return n;
}
function entPushQueue(done){
  var cfg = entChannelCfg(), q = entList('channelLogs').filter(function(l){ return l.type === 'stock' && (l.status === 'queued' || l.status === 'failed'); });
  if(!/^https:\/\//i.test(cfg.endpoint)){ done({ error:'Type a web address that starts with https:// first.' }); return; }
  if(!q.length){ done({ sent:0 }); return; }
  if(typeof navigator !== 'undefined' && navigator.onLine === false){ done({ error:'This device is offline. The queue is kept and can be sent later.' }); return; }
  var body = JSON.stringify({ platform:cfg.platform, business:(State.company && (State.company.tradingName || State.company.companyName)) || '', sentAt:entNow(), stock:q.map(function(l){ return { sku:l.sku, quantity:l.qty }; }) });
  fetch(cfg.endpoint, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:body }).then(function(r){
    var ok = r && r.ok; q.forEach(function(l){ entPatch('channelLogs', l.id, ok ? { status:'sent', sentAt:entNow() } : { status:'failed', error:'HTTP ' + (r && r.status) }); });
    done(ok ? { sent:q.length } : { error:'The online shop answered with an error (' + (r && r.status) + '). Items stay in the queue.' });
  }).catch(function(){ q.forEach(function(l){ entPatch('channelLogs', l.id, { status:'failed', error:'unreachable' }); }); done({ error:'Could not reach the web address. Items stay in the queue.' }); });
}
function openChannelsSheet(){
  if(entNeedManager()) return;
  var cfg = entChannelCfg(), logs = entList('channelLogs').slice().sort(function(a, b){ return String(b.createdAt).localeCompare(String(a.createdAt)); }), queued = logs.filter(function(l){ return l.type === 'stock' && (l.status === 'queued' || l.status === 'failed'); }).length;
  var html = '<div class="sheet-head"><h2>' + tr('Sales channels and online shop') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Record online orders as normal sales, and keep the online shop stock in step. Items are matched to products by barcode (used as the SKU) or exact name. Pesa only contacts the web address you type below.') + '</div>' +
    '<div class="field"><label>' + tr('Platform') + '</label><select id="chPlat">' + ENT_PLATFORMS.map(function(p){ return '<option' + (p === cfg.platform ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label>' + tr('Web address that receives stock updates (https)') + '</label><input id="chUrl" value="' + esc(cfg.endpoint) + '" placeholder="https://"></div>' +
    '<div class="actions"><button class="btn btn-ghost" id="chSave" type="button">' + tr('Save') + '</button></div>' +
    '<div class="section-title">' + tr('Keep stock in step') + '</div>' +
    '<div class="actions" style="flex-wrap:wrap;"><button class="btn btn-ghost" id="chQueue" type="button">' + tr('Queue current stock') + '</button><button class="btn btn-primary" id="chPush" type="button">' + tr('Send queue') + (queued ? ' (' + queued + ')' : '') + '</button><button class="btn btn-ghost" id="chCsv" type="button">' + tr('Download stock file') + '</button></div>' +
    '<div class="section-title">' + tr('Online orders') + '</div>' +
    '<div class="field"><label>' + tr('Paste orders (JSON from WooCommerce, Shopify or BigCommerce, or CSV with order, sku, qty, price)') + '</label><textarea id="chOrders" rows="5" style="width:100%;"></textarea></div>' +
    '<div class="actions"><button class="btn btn-primary" id="chRead" type="button">' + tr('Read orders') + '</button></div><div id="chList"></div>' +
    (logs.length ? '<div class="section-title">' + tr('Recent activity') + '</div><div class="rowlist">' + logs.slice(0, 15).map(function(l){ return '<div class="row"><div class="main"><div class="title">' + (l.type === 'order' ? tr('Order') + ' ' + esc(l.ref || l.externalOrderId) : tr('Stock') + ' ' + esc(l.sku || '') + ' = ' + (l.qty != null ? l.qty : '')) + '</div><div class="sub">' + esc(l.platform || '') + ' · ' + esc(entTimeAgo(l.createdAt)) + '</div></div><div class="trail">' + esc(tr(l.status)) + '</div></div>'; }).join('') + '</div>' : '') +
    '<div class="actions"><button class="btn btn-ghost" id="chClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html), parsed = [];
  ov.querySelector('#chClose').addEventListener('click', closeModal);
  ov.querySelector('#chSave').addEventListener('click', function(){ var u = ov.querySelector('#chUrl').value.trim(); if(u && !/^https:\/\//i.test(u)){ toast(tr('The address must start with https://')); return; } btSave({ entChannel:{ platform:ov.querySelector('#chPlat').value, endpoint:u } }); toast(tr('Saved')); });
  ov.querySelector('#chQueue').addEventListener('click', function(){ btSave({ entChannel:{ platform:ov.querySelector('#chPlat').value, endpoint:ov.querySelector('#chUrl').value.trim() } }); var n = entQueueStockAll(); toast(n + ' ' + tr('stock lines queued')); closeModal(); setTimeout(openChannelsSheet, 300); });
  ov.querySelector('#chPush').addEventListener('click', function(){ btSave({ entChannel:{ platform:ov.querySelector('#chPlat').value, endpoint:ov.querySelector('#chUrl').value.trim() } }); entPushQueue(function(r){ toast(r.error ? tr(r.error) : (r.sent + ' ' + tr('stock lines sent'))); closeModal(); setTimeout(openChannelsSheet, 300); }); });
  ov.querySelector('#chCsv').addEventListener('click', function(){ var lines = [['SKU', 'Name', 'Stock', 'Price']].concat(entStockRows().map(function(r){ return [r.sku, r.name, r.qty, r.price.toFixed(2)]; })); entFileDownload('pesa-online-stock.csv', lines.map(function(l){ return l.map(entCsvCell).join(','); }).join('\r\n')); });
  ov.querySelector('#chRead').addEventListener('click', function(){
    var o = entParseOrders(ov.querySelector('#chOrders').value), box = ov.querySelector('#chList');
    if(o === null){ box.innerHTML = '<div class="banner" style="display:block;">' + tr('That is not valid JSON.') + '</div>'; return; }
    parsed = o; if(!o.length){ box.innerHTML = '<div class="banner" style="display:block;">' + tr('No orders found.') + '</div>'; return; }
    var plat = ov.querySelector('#chPlat').value;
    box.innerHTML = '<div class="rowlist">' + o.map(function(x, i){ var miss = x.lines.filter(function(l){ return !entMatchProduct(l); }).length, done = entOrderDone(plat, x.id), total = x.lines.reduce(function(a, l){ return a + l.qty * l.price; }, 0);
      return '<div class="row"><div class="main"><div class="title">' + tr('Order') + ' ' + esc(x.ref) + ' ' + esc(x.customer) + '</div><div class="sub">' + x.lines.length + ' ' + tr('lines') + ' · ' + fmtMoney(total) + (miss ? ' · ' + miss + ' ' + tr('not matched') : '') + (done ? ' · ' + tr('already recorded') : '') + '</div></div><div class="trail">' + (!miss && !done ? '<button class="btn btn-primary" type="button" data-rec="' + i + '">' + tr('Record sale') + '</button>' : '') + '</div></div>'; }).join('') + '</div>';
    box.querySelectorAll('[data-rec]').forEach(function(b){ b.addEventListener('click', function(){ var r = entRecordOrder(plat, parsed[+b.getAttribute('data-rec')]); if(r.error){ toast(tr(r.error)); return; } closeModal(); try{ renderCartBar(); }catch(e){} setTimeout(openChargeSheet, 60); }); });
  });
}

/* an online order recorded through the Charge sheet: the sale carries the order number and platform, and the log entry is closed once the sale is saved */
function entSaleMeta(){
  var ch = (State.cart || []).find(function(i){ return i.channelLogId; });
  var sh = (State.cart || []).find(function(i){ return i.shopRef; });
  if(!ch && !sh) return null;
  var extra = {};
  if(ch){ extra.channelOrderId = ch.channelOrderId; extra.channel = ch.channel; }
  if(sh) extra.shopRef = sh.shopRef;
  return { extra:extra, after:function(sale){
    if(ch) entPatch('channelLogs', ch.channelLogId, { status:'recorded', recordedAt:entNow(), receiptNo:sale.receiptNo || '' });
    if(sh){ shopHoldRelease(sh.shopRef); try{ logAudit('other', 'shop', null, 'Online order ' + sh.shopRef + ' booked as sale ' + (sale.receiptNo || '')); }catch(e){} }
  } };
}

/* ---------------- shift breaks ---------------- */
function entBreakMs(l){
  var t = 0, end = l.outAt ? new Date(l.outAt).getTime() : Date.now();
  (l.breaks || []).forEach(function(b){ var from = new Date(b.from).getTime(), to = b.to ? new Date(b.to).getTime() : end; if(isFinite(from) && isFinite(to)) t += Math.max(0, to - from); });
  return t;
}
function entOnBreak(l){ var b = l && l.breaks && l.breaks[l.breaks.length - 1]; return !!(b && !b.to); }
function entCloseBreaks(l, at){ if(!entOnBreak(l)) return null; return l.breaks.map(function(b, i){ return i === l.breaks.length - 1 ? { from:b.from, to:at } : b; }); }
function entToggleBreak(u){
  var open = u && clockOpenLog(u.id); if(!open){ toast(tr('Clock in first')); return; }
  var now = entNow(), br = (open.breaks || []).map(function(b){ return { from:b.from, to:b.to }; });
  if(entOnBreak(open)){ br[br.length - 1].to = now; toast(tr('Break ended')); logAudit('update', 'clock', u.id, u.name + ' ended a break'); }
  else { br.push({ from:now, to:null }); toast(tr('Break started')); logAudit('update', 'clock', u.id, u.name + ' started a break'); }
  refs.clockLogs.doc(open.id).update({ breaks:br }); open.breaks = br;
}

/* ---------------- Pesa Shop: a catalogue page customers can order from, and orders read back into the cart ----------------
 * No server is needed. The catalogue is one self contained web page file built from the shop's own stock. A customer opens it, picks items and
 * taps Send order on WhatsApp, which opens a message to the shop in a fixed format. The owner pastes that message into Receive an order and Pesa
 * puts the same items in the cart at the shop's current prices, to be charged like any other sale. Pesa does not host the page: the owner sends
 * the file or puts it on any web hosting. Prices are always read from Pesa again when the order is received, never from the customer's message. */
var SHOP_API = 'https://trinqddnhirohnqotbax.supabase.co/functions/v1/shop';   // the address of the Pesa shop function (supabase/functions/shop, see docs/provisioning/SHOP.md). Blank until it is deployed: live pages are then off and the buttons say so
var SHOP_VIEWER = 'https://pesanamibia.com/site/shop.html';   // the live page (site/shop.html), shown as ?s=<shop name>
function shopCfg(){ var c = (State.settings && State.settings.pesaShop) || {}; return { phone:String(c.phone || ''), intro:String(c.intro || ''), how:String(c.how || ''), fees:String(c.fees || ''), payUrl:String(c.payUrl || ''), pics:c.pics !== false, all:!!c.all, slug:String(c.slug || ''), token:String(c.token || ''), published:!!c.published, sig:String(c.sig || ''), at:String(c.at || '') }; }
function shopSave(patch){ btSave({ pesaShop:Object.assign({}, (State.settings && State.settings.pesaShop) || {}, patch) }); }
/** The note and the delivery fees travel together in the page's one "how" line (up to 200 characters): the note, then " | Fees: Area 30; Area 40". */
function shopHow(cfg){ var n = String(cfg.how || '').trim(), f = String(cfg.fees || '').trim(); return (n + (f ? (n ? ' | ' : '| ') + 'Fees: ' + f : '')).slice(0, 200); }
/** Small pictures for the order page. Each product picture (saved on the product) is made into a 96 pixel thumbnail of about 3 KB and kept for this session.
 *  The page service rejects pages over 700 KB, so pictures are added only while the whole request stays under shopPicBudget; the page always works without them. */
var _shopThumbs = {};
function shopHasPic(p){ return !!(p && typeof p.pic === 'string' && p.pic.indexOf('data:image/') === 0 && !p.picOff); }
function shopThumbOf(p){
  return new Promise(function(done){
    var key = p.id + ':' + (p.picAt || '') + ':' + String(p.pic).length, h = _shopThumbs[p.id];
    if(h && h.key === key){ done(h.url); return; }
    var im = new Image();
    im.onload = function(){
      try{
        var w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, f = Math.min(1, 96 / Math.max(w0, h0, 1));
        var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w0 * f)); cv.height = Math.max(1, Math.round(h0 * f));
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        var u = cv.toDataURL('image/webp', 0.7); if(u.indexOf('data:image/webp') !== 0) u = cv.toDataURL('image/jpeg', 0.7);
        if(u.length > 6500) u = '';
        _shopThumbs[p.id] = { key:key, url:u }; done(u);
      }catch(e){ done(''); }
    };
    im.onerror = function(){ done(''); };
    im.src = p.pic;
  });
}
/** rows -> the same rows with a picture (i) where there is one and it fits in budget (characters). cb(rows) */
function shopAddPics(rows, budget, cb){
  var out = rows.map(function(r){ return Object.assign({}, r); }), want = [];
  out.forEach(function(r){ var p = State.products.find(function(x){ return x.id === r.id; }); if(shopHasPic(p) && want.length < 400) want.push({ r:r, p:p }); });
  Promise.all(want.map(function(w){ return shopThumbOf(w.p); })).then(function(urls){
    var used = 0;
    want.forEach(function(w, k){ var u = urls[k]; if(u && used + u.length + 6 <= budget){ w.r.i = u; used += u.length + 6; } });
    cb(out);
  }, function(){ cb(out); });
}
function shopPicKey(rows){ var k = []; rows.forEach(function(r){ var p = State.products.find(function(x){ return x.id === r.id; }); if(shopHasPic(p)) k.push(p.id + ':' + (p.picAt || '') + ':' + String(p.pic).length); }); return k.join('|'); }
function shopLink(slug){ return SHOP_VIEWER + '?s=' + encodeURIComponent(slug); }
function shopSlugFrom(name){
  var s = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 38).replace(/-+$/g, '');
  return s.length >= 3 ? s : 'shop-' + Math.random().toString(36).slice(2, 7);
}
function shopNewToken(){ var a = new Uint8Array(32); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function(x){ return ('0' + x.toString(16)).slice(-2); }).join(''); }
function shopSig(cfg){ return sha256Pure(JSON.stringify([cfg.phone, cfg.intro, shopHow(cfg), cfg.payUrl || '', cfg.all, btShop(), shopRows(cfg.all), cfg.pics ? shopPicKey(shopRows(cfg.all)) : ''])); }
function shopErrorText(code){
  return tr(({ name_taken:'That shop name is already used by someone else. Choose another.', bad_name:'Use 3 to 40 letters, numbers and single dashes for the shop name in the address.', bad_phone:'Enter your WhatsApp number first.',
    bad_shop:'Your shop needs a name first.', bad_products:'There are no products to publish.', too_many_products:'Too many products for one page.', too_big:'The page is too big to publish.', too_fast:'You just published. Wait a few seconds and try again.',
    too_many_shops:'Too many new pages from this connection today. Try again tomorrow.', licence_needed:'A valid Pesa licence is needed to publish a page.', licence_expired:'Your Pesa licence has ended. Renew it to publish.',
    disabled:'This page was switched off. Contact Pesa support.', not_found:'This page was not found.', not_owner:'This page belongs to another Pesa. Publish your page again.', bad_status:'That status is not allowed.' })[code] || 'Could not reach the Pesa page service. Check your connection and try again.');
}
/** Sends the shop's products to the Pesa page service. cb({ ok, error, slug }) */
function shopPublish(cfg, cb){
  if(!SHOP_API){ cb({ ok:false, error:'off' }); return; }
  var slug = cfg.slug || shopSlugFrom(btShop()), token = cfg.token || shopNewToken();
  var body = { slug:slug, token:token, shop:btShop(), phone:cfg.phone, intro:cfg.intro, how:shopHow(cfg), payurl:/^https:\/\//.test(cfg.payUrl || '') ? cfg.payUrl : '', rows:shopRows(cfg.all), licence:(typeof _licInfo !== 'undefined' && _licInfo && _licInfo.payload) ? _licInfo.rawKey : '' };
  function send(b){
    fetch(SHOP_API + '?a=publish', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify(b) })
      .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j || {} }; }); })
      .then(function(x){
        if(!x.ok || !x.j.ok){ cb({ ok:false, error:x.j.error || 'network' }); return; }
        shopSave({ slug:slug, token:token, published:true, sig:shopSig(cfg), at:new Date().toISOString() });
        try{ logAudit('other', 'shop', null, 'Published the Pesa Shop page ' + slug + ' with ' + x.j.products + ' products'); }catch(e){}
        cb({ ok:true, slug:slug, products:x.j.products });
      }, function(){ cb({ ok:false, error:'network' }); });
  }
  if(cfg.pics === false){ send(body); return; }
  var budget = 640000 - JSON.stringify(body).length;   // the page service refuses requests over 700 KB, so pictures only fill what is left
  if(budget < 4000){ send(body); return; }
  shopAddPics(body.rows, budget, function(rows){ body.rows = rows; send(body); });
}
function shopUnpublish(cfg, cb){
  if(!SHOP_API || !cfg.slug || !cfg.token){ cb({ ok:false, error:'network' }); return; }
  fetch(SHOP_API + '?a=unpublish', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify({ slug:cfg.slug, token:cfg.token }) })
    .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j || {} }; }); })
    .then(function(x){ if(x.ok && x.j.ok){ shopSave({ published:false }); cb({ ok:true }); } else cb({ ok:false, error:x.j.error || 'network' }); }, function(){ cb({ ok:false, error:'network' }); });
}
/** Keeps a published page in step with stock and prices: checked every few minutes, and sent only when something changed. */
var _shopAuto = null;
function shopAutoTick(){
  try{
    var c = shopCfg();
    if(!SHOP_API || !c.published || !c.slug || !c.token || !State.session || !isManagerOrOwner() || navigator.onLine === false) return;
    if(shopSig(c) === c.sig) return;
    shopPublish(c, function(){});
  }catch(e){}
}
if(!_shopAuto){ _shopAuto = setInterval(shopAutoTick, 300000); }
/* New online orders (2026.10.527): the app asks the shop service for orders now and then, tells the owner about new ones and counts them on the alerts. */
var SHOP_NEW = [];
function shopSeen(){ try{ return JSON.parse(localStorage.getItem('pesa_shop_seen') || '[]'); }catch(e){ return []; } }
function shopMarkSeen(list){ try{ localStorage.setItem('pesa_shop_seen', JSON.stringify((list || []).map(function(o){ return o.ref; }).slice(-200))); }catch(e){} SHOP_NEW = []; }
function shopOrderPoll(first){
  try{
    var c = shopCfg();
    if(!SHOP_API || !c.published || !c.slug || !c.token || !State.session || !isManagerOrOwner() || navigator.onLine === false) return;
    shopCall('orders', {}, function(j){
      if(!j || !j.orders) return;
      var seen = shopSeen(), fresh = j.orders.filter(function(o){ return o.status === 'received' && seen.indexOf(o.ref) < 0; });
      var was = SHOP_NEW.length; SHOP_NEW = fresh;
      if(fresh.length && fresh.length !== was){ toast(fresh.length === 1 ? tr('New online order') + ' ' + fresh[0].ref : fresh.length + ' ' + tr('new online orders')); try{ if(typeof render === 'function') render(); }catch(e){} }
    });
  }catch(e){}
}
setInterval(shopOrderPoll, 120000); setTimeout(shopOrderPoll, 20000);
try{
  var _smA = smartAlerts;
  smartAlerts = function(){ var al = _smA.apply(this, arguments) || []; try{ if(SHOP_NEW.length) al.push({ id:'shopnew', level:'high', title: SHOP_NEW.length + ' ' + tr(SHOP_NEW.length === 1 ? 'new online order' : 'new online orders'), body: tr('Open Pesa Shop, Online orders and tracking, to confirm them.') }); }catch(e){} return al; };
}catch(e){}
/* Stock held for online orders (2026.10.538): when the owner confirms an online order, its items are held so the page and later orders do not sell them twice. The hold ends when the order is booked as a sale, cancelled or completed, or after 14 days. Held stock is not removed from the shelf: the sale does that. */
var SHOP_HOLD_ST = ['confirmed', 'paid', 'ready', 'out'], SHOP_HOLD_DAYS = 14;
function shopHolds(){ return (State.settings && State.settings.shopHold) || {}; }
function shopHeldQty(pid, exceptRef){
  var h = shopHolds(), t = 0, now = Date.now();
  Object.keys(h).forEach(function(r){
    if(r === exceptRef || !h[r]) return;
    if(now - new Date(h[r].at).getTime() > SHOP_HOLD_DAYS * 86400000) return;
    (h[r].items || []).forEach(function(x){ if(x.i === pid) t += Number(x.q) || 0; });
  });
  return t;
}
function shopHoldSave(h){ State.settings = Object.assign({}, State.settings, { shopHold:h }); try{ refs.settings.set(State.settings); }catch(e){} }
function shopHoldSet(o){
  var m = shopMatchOrder({ lines:(o.items || []).map(function(x){ return { qty:x.q, name:x.n, price:x.p, id:x.i }; }) }, o.ref), h = Object.assign({}, shopHolds());
  if(!m.items.length){ delete h[o.ref]; shopHoldSave(h); return 0; }
  h[o.ref] = { at:new Date().toISOString(), items:m.items.map(function(x){ return { i:x.p.id, q:x.qty }; }) };
  shopHoldSave(h); return m.items.length;
}
function shopHoldRelease(ref){ var h = Object.assign({}, shopHolds()); if(!h[ref]) return; delete h[ref]; shopHoldSave(h); }
function shopSaleBooked(ref){ return (State.sales || []).some(function(x){ return x && x.shopRef === ref; }); }
function shopHoldOn(ref){ var h = shopHolds()[ref]; return !!(h && Date.now() - new Date(h.at).getTime() <= SHOP_HOLD_DAYS * 86400000); }
function shopRows(all){
  var rows = (State.products || []).filter(function(p){ return p && p.name && !isMockId(p.id) && Number(p.sellPrice) > 0 && (all || p.stockQty == null || Number(p.stockQty) - shopHeldQty(p.id) > 0); });
  rows.sort(function(a, b){ return String(a.category || '').localeCompare(String(b.category || '')) || String(a.name).localeCompare(String(b.name)); });
  return rows.map(function(p){
    var q = p.stockQty == null ? null : Math.max(0, Number(p.stockQty) - shopHeldQty(p.id)), low = p.lowStock != null ? Number(p.lowStock) : Number(State.settings.lowStockDefault || 0);
    return { id:p.id, n:String(p.name), c:String(p.category || ''), p:Math.round(pwrShelfPrice(p) * 100) / 100, u:String(p.unit || ''), s:(q != null && q <= 0) ? 0 : ((q != null && q <= low) ? 1 : 2), m:q };
  });
}
function shopMoney(n){ return 'N$' + (Math.round(Number(n) * 100) / 100).toFixed(2); }
function shopTextList(cfg){
  var rows = shopRows(cfg.all), name = btShop(), out = [name + ' price list', ''], cat = null;
  rows.slice(0, 200).forEach(function(r){
    if(r.c !== cat){ cat = r.c; out.push(''); out.push((cat || tr('Other')).toUpperCase()); }
    out.push(r.n + (r.u ? ' (' + r.u + ')' : '') + ' ' + shopMoney(r.p) + (r.s === 0 ? ' (out of stock)' : ''));
  });
  if(rows.length > 200) out.push('', tr('and more. Ask us for the full list.'));
  if(cfg.intro) out.push('', cfg.intro);
  out.push('', tr('To order, reply with what you want and the amounts.'));
  return out.join('\n');
}
/** Like shopBuildHtml, with small product pictures added (a file has no size limit from the page service, so up to about 2 MB of pictures). cb(html) */
function shopBuildHtmlPics(cfg, cb){
  var rows = shopRows(cfg.all), mk = function(r){ cb(shopPageHtml({ shop:btShop(), phone:String(normalizeNamPhone(cfg.phone) || ''), intro:cfg.intro, how:shopHow(cfg), rows:r }, null)); };
  if(cfg.pics === false) mk(rows); else shopAddPics(rows, 2000000, mk);
}
function shopBuildHtml(cfg){
  return shopPageHtml({ shop:btShop(), phone:String(normalizeNamPhone(cfg.phone) || ''), intro:cfg.intro, how:shopHow(cfg), rows:shopRows(cfg.all) }, null);
}
/** Reads an order message made by the page above. Prices in the message are ignored later, the shop's own price is used. */
function shopParseOrder(text){
  var t = String(text || ''), o = { name:'', phone:'', how:'', note:'', ref:'', pay:'', area:'', fee:0, lines:[], total:null };
  if(!/PESA ORDER/i.test(t)) return null;
  t.split(/\r?\n/).forEach(function(line){
    var m;
    if((m = /^\s*Name:\s*(.*)$/i.exec(line))) o.name = m[1].trim();
    else if((m = /^\s*Phone:\s*(.*)$/i.exec(line))) o.phone = m[1].trim();
    else if((m = /^\s*Get it:\s*(.*)$/i.exec(line))) o.how = m[1].trim();
    else if((m = /^\s*Area:\s*(.*)$/i.exec(line))) o.area = m[1].trim().slice(0, 60);
    else if((m = /^\s*Delivery fee:\s*N?\$?\s*([\d.,]+)/i.exec(line))) o.fee = parseFloat(m[1].replace(',', '.'));
    else if((m = /^\s*Ref:\s*([A-Za-z0-9-]{3,16})\s*$/i.exec(line))) o.ref = m[1].toUpperCase();
    else if((m = /^\s*Pay:\s*(.*)$/i.exec(line))) o.pay = m[1].trim().slice(0, 60);
    else if((m = /^\s*Address or note:\s*(.*)$/i.exec(line))) o.note = m[1].trim();
    else if((m = /^\s*Total:\s*N?\$?\s*([\d.,]+)/i.exec(line))) o.total = parseFloat(m[1].replace(',', '.'));
    else if((m = /^\s*(\d+(?:[.,]\d+)?)\s*[xX*]\s*(.+?)\s*@\s*N?\$?\s*([\d.,]+)\s*(?:\[#([^\]]+)\])?\s*$/.exec(line))) o.lines.push({ qty:parseFloat(m[1].replace(',', '.')), name:m[2].trim(), price:parseFloat(m[3].replace(',', '.')), id:m[4] || '' });
  });
  return o;
}
/** Matches each line to a product (by id, then exact name) and works out what can be put in the cart now. */
function shopMatchOrder(o, selfRef){
  var res = { items:[], missing:[], short:[], priceChanged:[] };
  (o.lines || []).forEach(function(l){
    var p = (l.id && State.products.find(function(x){ return x.id === l.id; })) || State.products.find(function(x){ return String(x.name).trim().toLowerCase() === String(l.name).trim().toLowerCase(); });
    if(!p || isMockId(p.id)){ res.missing.push(l.name); return; }
    var have = p.stockQty == null ? Infinity : Math.max(0, Number(p.stockQty) - shopHeldQty(p.id, selfRef)), q = Math.min(l.qty, have);
    if(q <= 0){ res.short.push(l.name + ' (' + tr('out of stock') + ')'); return; }
    if(q < l.qty) res.short.push(l.name + ' (' + tr('only') + ' ' + have + ')');
    if(Math.abs(Number(p.sellPrice) - l.price) > 0.004) res.priceChanged.push(p.name + ': ' + shopMoney(l.price) + ' ' + tr('is now') + ' ' + shopMoney(p.sellPrice));
    res.items.push({ p:p, qty:q });
  });
  return res;
}
function shopPutInCart(match){
  match.items.forEach(function(x){
    var p = x.p, ex = State.cart.find(function(i){ return i.productId === p.id; }), maxQty = p.stockQty == null ? Infinity : Number(p.stockQty);
    if(ex) ex.qty = Math.min(maxQty, ex.qty + x.qty);
    else State.cart.push({ productId:p.id, name:p.name, unitPrice:p.sellPrice, cost:p.costPrice || 0, qty:x.qty, unit:p.unit || '', maxQty:maxQty });
  });
  renderCartBar();
}
/* Demo products for trying Pesa Shop. They are real products (so they can be listed and published) marked demo:true and named "(demo)", and they can be removed in one go. */
var SHOP_DEMO = [
  ['Maize Meal 10kg', 'Groceries', 89.99, 68, 40, 'bag'], ['Maize Meal 2.5kg', 'Groceries', 29.99, 22, 60, 'bag'], ['White Sugar 2kg', 'Groceries', 42.99, 34, 35, 'bag'], ['Cooking Oil 750ml', 'Groceries', 37.99, 29, 30, 'bottle'],
  ['Rice 2kg', 'Groceries', 49.99, 38, 25, 'bag'], ['Spaghetti 500g', 'Groceries', 14.99, 10, 48, 'pack'], ['Salt 1kg', 'Groceries', 10.99, 7, 40, 'pack'], ['Tinned Pilchards 400g', 'Groceries', 21.99, 16, 3, 'tin'],
  ['Fresh Milk 1L', 'Dairy', 21.99, 16, 24, 'bottle'], ['Eggs 30s', 'Dairy', 79.99, 64, 12, 'tray'], ['Butter 500g', 'Dairy', 64.99, 52, 10, 'pack'], ['Brown Bread', 'Bakery', 15.00, 9, 20, 'loaf'],
  ['White Bread', 'Bakery', 14.00, 8.5, 25, 'loaf'], ['Cola 2L', 'Drinks', 24.99, 18, 36, 'bottle'], ['Orange Juice 1L', 'Drinks', 27.99, 20, 18, 'bottle'], ['Still Water 500ml', 'Drinks', 8.99, 5, 60, 'bottle'],
  ['Bath Soap', 'Toiletries', 9.99, 6, 50, 'bar'], ['Toothpaste 100ml', 'Toiletries', 22.99, 16, 30, 'tube'], ['Washing Powder 2kg', 'Cleaning', 69.99, 52, 14, 'bag'], ['Dish Liquid 750ml', 'Cleaning', 26.99, 19, 0, 'bottle'],
  ['Potato Chips 125g', 'Snacks', 12.99, 8, 45, 'pack'], ['Chocolate Bar 80g', 'Snacks', 14.99, 10, 40, 'bar'], ['Biltong 200g', 'Meat', 89.99, 70, 8, 'pack'], ['Boerewors 1kg', 'Meat', 99.99, 78, 6, 'pack']
];
function shopDemoItems(){ return (State.products || []).filter(function(p){ return p && p.demo === true; }); }
/* n demo products: the 24 above first, then the same goods in other brands and sizes with steady, repeatable prices and stock (some low, some at zero) so every screen has something to show */
var SHOP_DEMO_BRANDS = ['Value', 'Premium', 'Fresh', 'Family', 'Gold', 'Basic', 'Select', 'Farm', 'Daily', 'Royal'];
function shopDemoList(n){
  n = Math.max(1, Math.min(500, Math.round(n || SHOP_DEMO.length)));
  var out = [];
  for(var i = 0; i < n; i++){
    var d = SHOP_DEMO[i % SHOP_DEMO.length], round = Math.floor(i / SHOP_DEMO.length), name = d[0], sell = d[2], cost = d[3], qty = d[4];
    if(round){ var f = 1 + ((i * 7) % 9 - 4) / 40 + round * 0.03; name = SHOP_DEMO_BRANDS[(round - 1) % SHOP_DEMO_BRANDS.length] + ' ' + d[0] + (round > SHOP_DEMO_BRANDS.length ? ' ' + Math.ceil(round / SHOP_DEMO_BRANDS.length) : ''); sell = Math.round(d[2] * f * 100) / 100; cost = Math.round(d[3] * f * 100) / 100; qty = (i * 13) % 11 === 0 ? 0 : (i * 17) % 11 === 0 ? 3 : 8 + (i * 29) % 70; }
    out.push({ id:'demo-shop-' + (i + 1), d:[name, d[1], sell, cost, qty, d[5]], code:'999' + String(1000000000 + i + 1).slice(-10) });
  }
  return out;
}
function shopDemoAdd(n){
  var have = {}; shopDemoItems().forEach(function(p){ have[p.id] = 1; });
  var now = new Date().toISOString(), list = [];
  shopDemoList(n).forEach(function(x){
    if(have[x.id]) return; var d = x.d;
    list.push({ id:x.id, data:{ name:d[0] + ' (demo)', category:d[1], unit:d[5], sellPrice:d[2], costPrice:d[3], stockQty:d[4], lowStock:5, barcode:x.code, demo:true, createdAt:now, updatedAt:now } });
  });
  if(!list.length) return Promise.resolve(0);
  return refs.products.setMany(list).then(function(){ try{ logAudit('create', 'product', 'demo', 'Added ' + list.length + ' demo products for testing'); }catch(e){} return list.length; });
}
function shopDemoRemoveNow(){
  var ids = shopDemoItems().map(function(p){ return p.id; });
  if(ids.length) refs.products.deleteMany(ids);
  return ids.length;
}
function shopDemoRemove(done){
  var n = shopDemoItems().length; if(!n){ if(done) done(0); return; }
  withRemoval(n + ' ' + tr('demo products'), function(){ var k = shopDemoRemoveNow(); toast(k + ' ' + tr('demo products removed')); if(done) done(k); });
}
function openShopSheet(){
  if(entNeedManager()) return;
  var c = shopCfg(), rows = shopRows(c.all);
  var live = '';
  if(!SHOP_API) live = '<div class="banner" style="display:block;">' + tr('Pesa hosting for live pages is not switched on yet. You can still download the order page and send it.') + '</div>';
  else {
    var slug = c.slug || shopSlugFrom(btShop());
    live = '<div class="section-title" style="margin-top:12px;">' + tr('Your live page') + '</div>' +
      '<div class="field"><label>' + tr('Shop name in the web address') + '</label><input id="psSlug" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(slug) + '"' + (c.published ? ' readonly' : '') + '></div>' +
      '<div id="psLive">' + (c.published ? shopLiveHtml(c) : '') + '</div>' +
      '<div class="actions" style="display:grid;gap:8px;"><button class="btn btn-primary" id="psPub" type="button">' + tr(c.published ? 'Update my page now' : 'Publish my page') + '</button>' +
      (c.published ? '<button class="btn btn-ghost" id="psHide" type="button">' + tr('Hide my page') + '</button>' : '') + '</div>';
  }
  var html = '<div class="sheet-head"><h2>' + tr('Pesa Shop') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('Make an order page from your stock. Customers pick items and send their order to your WhatsApp. Paste the order here and Pesa fills the cart at your own prices.') + '</div>' +
    '<div class="field"><label>' + tr('Your WhatsApp number for orders') + '</label><input id="psPhone" type="tel" placeholder="081 234 5678" value="' + esc(c.phone) + '"></div>' +
    '<div class="field"><label>' + tr('Welcome line (optional)') + '</label><input id="psIntro" placeholder="' + esc(tr('Fresh stock every day')) + '" value="' + esc(c.intro) + '"></div>' +
    '<div class="field"><label>' + tr('Collection or delivery note (optional)') + '</label><input id="psHow" placeholder="' + esc(tr('Collect in store or delivery in town')) + '" value="' + esc(c.how) + '"></div>' +
    '<div class="field"><label>' + tr('Delivery fees by area (optional)') + '</label><input id="psFees" placeholder="' + esc('Katutura 30, Khomasdal 40') + '" value="' + esc(c.fees) + '"><div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">' + tr('Area name then the fee in N$, separated by commas. Customers who choose delivery pick their area and the fee is added to their total. The note and the fees together can be up to 200 letters.') + '</div></div>' +
    '<div class="field"><label>' + tr('Online payment link (optional)') + '</label><input id="psPay" type="url" placeholder="https://" autocomplete="off" value="' + esc(c.payUrl) + '"><div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">' + tr('A payment link from your own bank or card provider. Customers who choose Pay online get a button that opens it. Pesa does not take or hold the money. Mark an order as paid yourself when you see the payment.') + '</div></div>' +
    '<div class="field"><label><input type="checkbox" id="psAll" style="width:auto;margin-right:8px;"' + (c.all ? ' checked' : '') + '>' + tr('Also list items that are out of stock') + '</label></div>' +
    '<div class="field"><label><input type="checkbox" id="psPics" style="width:auto;margin-right:8px;"' + (c.pics ? ' checked' : '') + '>' + tr('Show product pictures on the page') + '</label><div style="font-size:12.5px;color:var(--text-muted);margin-top:4px;">' + tr('Small pictures come from your product pictures. A live page has room for about 100 of them, the downloaded page for about 400. Items without a picture show no picture.') + '</div></div>' +
    (rows.length ? '<div class="banner" style="display:block;">' + rows.length + ' ' + tr('products will be on the page. Only names, prices, categories and whether an item is in stock are published. Never your costs or customers.') + '</div>'
      : '<div class="banner" style="display:block;">' + ICONS.warn + ' <b>' + tr('There is nothing to list yet.') + '</b> ' + tr('A product is listed when it has a selling price and is in stock. Items that are out of stock are left out unless you tick the box above. Test products from the sample stock are never listed. Add your real products in Stock first, or add demo products below to try Pesa Shop.') + '</div>') + live +
    '<div class="section-title" style="margin-top:12px;">' + tr('Share without a live page') + '</div>' +
    '<div class="actions" style="display:grid;gap:8px;"><button class="btn btn-ghost" id="psFile" type="button">' + tr('Download my order page') + '</button>' +
    '<button class="btn btn-ghost" id="psWa" type="button">' + tr('Share my price list on WhatsApp') + '</button>' +
    '<button class="btn btn-ghost" id="psCopy" type="button">' + tr('Copy my price list') + '</button></div>' +
    '<div class="section-title" style="margin-top:12px;">' + tr('Try it with demo products') + '</div>' +
    '<div class="actions" style="display:grid;gap:8px;">' + (shopDemoItems().length ? '<button class="btn btn-ghost" id="psDemoDel" type="button">' + tr('Remove the demo products') + ' (' + shopDemoItems().length + ')</button>' : '<button class="btn btn-ghost" id="psDemoAdd" type="button">' + tr('Add demo products to try this') + '</button>') + '</div>' +
    '<div class="section-title" style="margin-top:12px;">' + tr('Orders') + '</div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="psRecv" type="button">' + tr('Receive an order') + '</button></div>' +
    (SHOP_API && c.published ? '<div class="actions"><button class="btn btn-primary btn-block" id="psOnline" type="button" style="margin-top:8px;">' + tr('Online orders and tracking') + (SHOP_NEW.length ? ' (' + SHOP_NEW.length + ' ' + tr('new') + ')' : '') + '</button></div>' : '') +
    '<div class="actions"><button class="btn btn-ghost" id="psClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html);
  function save(){ var cfg = { phone:ov.querySelector('#psPhone').value.trim(), intro:ov.querySelector('#psIntro').value.trim(), how:ov.querySelector('#psHow').value.trim(), fees:ov.querySelector('#psFees').value.trim().replace(/[|]/g, ' '), payUrl:(function(v){ return /^https:\/\/[^\s<>"']{4,280}$/.test(v) ? v : ''; })(ov.querySelector('#psPay').value.trim()), pics:ov.querySelector('#psPics').checked, all:ov.querySelector('#psAll').checked }; shopSave(cfg); return Object.assign(shopCfg(), cfg); }
  ov.querySelector('#psClose').addEventListener('click', function(){ save(); closeModal(); });
  var onl = ov.querySelector('#psOnline'); if(onl) onl.addEventListener('click', function(){ save(); closeModal(); openShopOnlineSheet(); });
  function nothing(cfg){ if(shopRows(cfg.all).length) return false; toast(tr('There is nothing to list yet. Add products with a selling price and stock first.')); return true; }
  ov.querySelector('#psFile').addEventListener('click', function(){
    var cfg = save(); if(nothing(cfg)) return;
    if(!normalizeNamPhone(cfg.phone)){ toast(tr('Enter your WhatsApp number first')); return; }
    var name = 'pesa-order-page-' + todayKey() + '.html';
    shopBuildHtmlPics(cfg, function(html){
      if(browserDownload(name, new Blob([html], { type:'text/html;charset=utf-8' }))) toast(tr('Order page downloaded'));
      else toast(tr('Could not save the file here'));
    });
  });
  ov.querySelector('#psWa').addEventListener('click', function(){ var cfg = save(); if(nothing(cfg)) return; window.open('https://wa.me/?text=' + encodeURIComponent(shopTextList(cfg)), '_blank'); });
  ov.querySelector('#psCopy').addEventListener('click', function(){ var cfg = save(); if(nothing(cfg)) return; copyText(shopTextList(cfg), tr('Price list copied')); });
  ov.querySelector('#psRecv').addEventListener('click', function(){ save(); closeModal(); openShopReceiveSheet(); });
  var dAdd = ov.querySelector('#psDemoAdd'); if(dAdd) dAdd.addEventListener('click', function(){ save(); dAdd.disabled = true; shopDemoAdd().then(function(k){ toast(k + ' ' + tr('demo products added. They are named (demo) so you can tell them apart.')); closeModal(); openShopSheet(); }); });
  var dDel = ov.querySelector('#psDemoDel'); if(dDel) dDel.addEventListener('click', function(){ save(); closeModal(); shopDemoRemove(function(){ openShopSheet(); }); });
  var pub = ov.querySelector('#psPub');
  if(pub) pub.addEventListener('click', function(){
    var cfg = save(); if(nothing(cfg)) return;
    if(!normalizeNamPhone(cfg.phone)){ toast(tr('Enter your WhatsApp number first')); return; }
    var sl = ov.querySelector('#psSlug').value.trim().toLowerCase(); cfg.slug = cfg.published ? cfg.slug : sl;
    pub.disabled = true; var old = pub.textContent; pub.textContent = tr('Publishing') + '…';
    shopPublish(cfg, function(r){
      pub.disabled = false; pub.textContent = old;
      if(!r.ok){ toast(shopErrorText(r.error)); return; }
      toast(tr('Your page is live')); closeModal(); openShopSheet();
    });
  });
  var hide = ov.querySelector('#psHide');
  if(hide) hide.addEventListener('click', function(){
    hide.disabled = true;
    shopUnpublish(shopCfg(), function(r){ hide.disabled = false; if(!r.ok){ toast(shopErrorText(r.error)); return; } toast(tr('Your page is hidden')); closeModal(); openShopSheet(); });
  });
  var cp = ov.querySelector('#psLinkCopy'); if(cp) cp.addEventListener('click', function(){ copyText(shopLink(shopCfg().slug), tr('Link copied')); });
  var lw = ov.querySelector('#psLinkWa'); if(lw) lw.addEventListener('click', function(){ var cf = shopCfg(); window.open('https://wa.me/?text=' + encodeURIComponent(btShop() + ': ' + tr('order from our page') + '\n' + shopLink(cf.slug)), '_blank'); });
}
/* Online orders (2026.10.524): orders customers placed on the live page, with tracking. The owner sets the status and the customer sees it on their tracking link. */
var SHOP_STATUS = [['confirmed', 'Confirm'], ['paid', 'Paid'], ['ready', 'Ready'], ['out', 'On its way'], ['done', 'Done'], ['cancelled', 'Cancel']];
function shopStatusName(k){ return tr(({ received:'Order received', confirmed:'Confirmed', paid:'Paid', ready:'Ready', out:'On its way', done:'Completed', cancelled:'Cancelled' })[k] || k); }
function shopCall(action, extra, cb){
  var c = shopCfg();
  if(!SHOP_API || !c.slug || !c.token){ cb(null, 'network'); return; }
  fetch(SHOP_API + '?a=' + action, { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify(Object.assign({ slug:c.slug, token:c.token }, extra || {})) })
    .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j || {} }; }); })
    .then(function(x){ if(x.ok) cb(x.j); else cb(null, x.j.error || 'network'); }, function(){ cb(null, 'network'); });
}
function shopOrderToMatch(o){
  return shopMatchOrder({ lines:(o.items || []).map(function(x){ return { qty:x.q, name:x.n, price:x.p, id:x.i }; }) }, o.ref);
}
function openShopOnlineSheet(){
  if(entNeedManager()) return;
  var ov = openSheet('<div class="sheet-head"><h2>' + tr('Online orders') + '</h2></div><div id="psOl"><div class="banner" style="display:block;">' + tr('Loading') + '</div></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="psOlBack" type="button">' + tr('Back') + '</button></div>');
  ov.querySelector('#psOlBack').addEventListener('click', function(){ closeModal(); openShopSheet(); });
  var box = ov.querySelector('#psOl');
  function paint(list){
    if(!list.length){ box.innerHTML = '<div class="banner" style="display:block;">' + tr('No online orders yet. When a customer sends an order from your live page, it shows here and they can track it.') + '</div>'; return; }
    box.innerHTML = list.map(function(o, i){
      var items = (o.items || []).map(function(x){ return x.q + ' x ' + esc(x.n); }).join(', ');
      return '<div class="banner" style="display:block;margin-bottom:8px;"><b>' + esc(o.ref) + '</b> · ' + esc(o.name) + ' · ' + esc(o.phone) + '<br>' + shopStatusName(o.status) + ' · ' + shopMoney(o.total) + ' · ' + esc(o.get || '') + (o.area ? ' ' + esc(o.area) : '') + ' · ' + esc(o.pay || '') +
        '<br><span style="font-size:12.5px;">' + items + '</span>' + (o.note ? '<br><span style="font-size:12.5px;">' + esc(o.note) + '</span>' : '') + (shopHoldOn(o.ref) ? '<br><span style="font-size:12.5px;">' + tr('Stock held for this order') + '</span>' : '') +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">' + SHOP_STATUS.filter(function(st){ return st[0] !== o.status; }).map(function(st){ return '<button class="btn btn-ghost" style="padding:6px 10px;" data-i="' + i + '" data-st="' + st[0] + '" type="button">' + tr(st[1]) + '</button>'; }).join('') +
        '<button class="btn btn-primary" style="padding:6px 10px;" data-i="' + i + '" data-cart="1" type="button">' + tr('Put in the cart') + '</button></div></div>';
    }).join('');
    [].forEach.call(box.querySelectorAll('[data-st]'), function(b){ b.addEventListener('click', function(){
      var o = list[+b.getAttribute('data-i')]; b.disabled = true;
      shopCall('setstatus', { ref:o.ref, status:b.getAttribute('data-st') }, function(j, err){
        if(!j){ toast(shopErrorText(err)); b.disabled = false; return; }
        try{ logAudit('other', 'shop', null, 'Online order ' + o.ref + ' set to ' + j.status); }catch(e){}
        var st = j.status || b.getAttribute('data-st');
        if(SHOP_HOLD_ST.indexOf(st) >= 0){ try{ shopHoldSet(o); }catch(e){} }
        else if(st === 'cancelled' || st === 'done'){ try{ shopHoldRelease(o.ref); }catch(e){} }
        load();
        if((st === 'paid' || st === 'done') && !shopSaleBooked(o.ref)){
          confirmSheet(tr('Book this order as a sale?'), tr('This puts the order in the cart so you can charge it. Stock goes down and the sale is recorded when you charge it.'), tr('Book the sale'), function(){ putOrderInCart(o); });
        }
      });
    }); });
    [].forEach.call(box.querySelectorAll('[data-cart]'), function(b){ b.addEventListener('click', function(){ putOrderInCart(list[+b.getAttribute('data-i')]); }); });
  }
  function putOrderInCart(o){
    var m = shopOrderToMatch(o);
    if(!m.items.length){ toast(tr('None of these items could be found in your stock.')); return; }
    shopPutInCart(m);
    m.items.forEach(function(x){ var ln = State.cart.find(function(i){ return i.productId === x.p.id; }); if(ln) ln.shopRef = o.ref; });
    try{ logAudit('other', 'sale', null, 'Online order ' + o.ref + ' put in the cart'); }catch(e){}
    closeModal(); setTab('sell'); toast(tr('Order is in the cart. Charge it when the customer pays.') + (m.short.length ? ' ' + tr('Not enough stock') + ': ' + m.short.join(', ') : ''));
  }
  function load(){ shopCall('orders', {}, function(j, err){ if(j && j.orders) shopMarkSeen(j.orders); if(!j){ box.innerHTML = '<div class="banner" style="display:block;">' + esc(shopErrorText(err)) + '</div>'; return; } paint(j.orders || []); }); }
  load();
}
function shopLiveHtml(c){
  return '<div class="banner" style="display:block;"><b>' + tr('Your page is live') + '</b><br><span style="word-break:break-all;">' + esc(shopLink(c.slug)) + '</span>' +
    (c.at ? '<br><span style="font-size:12.5px;color:var(--text-muted);">' + tr('Last updated') + ' ' + esc(fmtDateTime(c.at)) + '. ' + tr('Pesa keeps it in step with your stock and prices while it is open.') + '</span>' : '') + '</div>' +
    '<div class="actions" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><button class="btn btn-ghost" id="psLinkCopy" type="button">' + tr('Copy link') + '</button><button class="btn btn-ghost" id="psLinkWa" type="button">' + tr('Share on WhatsApp') + '</button></div>';
}
/** The short WhatsApp messages the shop can send a customer about an order they received (no server: opens WhatsApp to the customer's number). */
function shopStatusText(kind, o, total){
  var shop = btShop(), hi = tr('Hello') + (o.name ? ' ' + o.name : '') + ', ', ref = o.ref ? ' (' + tr('order') + ' ' + o.ref + ')' : '';
  if(kind === 'got') return hi + tr('this is') + ' ' + shop + '. ' + tr('We received your order') + ref + '. ' + tr('The total at our prices is') + ' ' + shopMoney(total) + '. ' + tr('We will confirm stock and tell you how to pay.');
  if(kind === 'eft') return hi + shop + ': ' + tr('please pay') + ' ' + shopMoney(total) + ' ' + tr('by EFT') + (o.ref ? ' ' + tr('and use') + ' ' + o.ref + ' ' + tr('as the payment reference') : '') + '. ' + tr('Send us the proof of payment here and we will prepare your order.');
  if(kind === 'ready') return hi + shop + ': ' + tr('your order is ready to collect') + ref + '. ' + tr('Thank you.');
  if(kind === 'out') return hi + shop + ': ' + tr('your order is on its way') + ref + '. ' + tr('Please keep your phone near you.');
  return '';
}
function shopTellCustomer(kind, o, total){
  var ph = String(normalizeNamPhone(o.phone) || '');
  if(!ph){ toast(tr('The customer phone number in the order is not valid.')); return; }
  window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(shopStatusText(kind, o, total)), '_blank');
}
function openShopReceiveSheet(){
  var html = '<div class="sheet-head"><h2>' + tr('Receive an order') + '</h2></div>' +
    '<div class="field"><label>' + tr('Paste the order message from WhatsApp') + '</label><textarea id="psText" rows="8" placeholder="PESA ORDER"></textarea></div>' +
    '<div id="psOut"></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="psRead" type="button">' + tr('Read the order') + '</button><button class="btn btn-ghost btn-block" id="psBack" type="button" style="margin-top:8px;">' + tr('Back') + '</button></div>';
  var ov = openSheet(html), out = ov.querySelector('#psOut');
  ov.querySelector('#psBack').addEventListener('click', function(){ closeModal(); openShopSheet(); });
  ov.querySelector('#psRead').addEventListener('click', function(){
    var o = shopParseOrder(ov.querySelector('#psText').value);
    if(!o || !o.lines.length){ out.innerHTML = '<div class="banner">' + ICONS.warn + '<span>' + tr('That does not look like a Pesa order. Paste the whole message, starting with PESA ORDER.') + '</span></div>'; return; }
    var m = shopMatchOrder(o), sum = 0; m.items.forEach(function(x){ sum += Math.round(Number(x.p.sellPrice) * x.qty * 100) / 100; });
    out.innerHTML = '<div class="banner" style="display:block;"><b>' + esc(o.name || tr('Customer')) + '</b>' + (o.phone ? ' · ' + esc(o.phone) : '') + (o.how ? ' · ' + esc(o.how) : '') + (o.area ? '<br>' + tr('Delivery to') + ': ' + esc(o.area) : '') + (o.ref ? '<br>' + tr('Order') + ' ' + esc(o.ref) : '') + (o.pay ? '<br>' + tr('Pays by') + ': ' + esc(o.pay) : '') + (o.note ? '<br>' + esc(o.note) : '') + '</div>' +
      '<div class="rowlist">' + m.items.map(function(x){ return '<div class="row" style="cursor:default;"><div class="main"><div class="title">' + esc(x.p.name) + '</div><div class="sub">' + x.qty + ' x ' + fmtMoney(x.p.sellPrice) + '</div></div><div class="num">' + fmtMoney(x.p.sellPrice * x.qty) + '</div></div>'; }).join('') + '</div>' +
      '<div class="tillcard"><div class="tillrow"><span class="l">' + tr('Total at your prices') + '</span><span class="v num">' + fmtMoney(sum) + '</span></div></div>' +
      (o.fee > 0 ? '<div class="banner" style="display:block;">' + tr('The customer was shown a delivery fee of') + ' <b>' + fmtMoney(o.fee) + '</b>. ' + tr('It is not in the cart. Add it when you charge. Total with delivery') + ': <b>' + fmtMoney(sum + o.fee) + '</b></div>' : '') +
      (m.missing.length ? '<div class="banner" style="display:block;">' + tr('Not found in your stock') + ': ' + esc(m.missing.join(', ')) + '</div>' : '') +
      (m.short.length ? '<div class="banner" style="display:block;">' + tr('Not enough stock') + ': ' + esc(m.short.join(', ')) + '</div>' : '') +
      (m.priceChanged.length ? '<div class="banner" style="display:block;">' + tr('Your prices have changed since the order page was made') + ': ' + esc(m.priceChanged.join('; ')) + '</div>' : '') +
      (m.items.length ? '<div class="actions"><button class="btn btn-primary btn-block" id="psCart" type="button">' + tr('Put in the cart') + '</button></div>' : '') +
      '<div class="section-title" style="margin-top:12px;">' + tr('Tell the customer on WhatsApp') + '</div>' +
      '<div class="actions" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><button class="btn btn-ghost" data-psst="got" type="button">' + tr('Order received') + '</button><button class="btn btn-ghost" data-psst="eft" type="button">' + tr('Pay by EFT') + '</button><button class="btn btn-ghost" data-psst="ready" type="button">' + tr('Ready to collect') + '</button><button class="btn btn-ghost" data-psst="out" type="button">' + tr('Out for delivery') + '</button></div>';
    [].forEach.call(out.querySelectorAll('[data-psst]'), function(b){ b.addEventListener('click', function(){ shopTellCustomer(b.getAttribute('data-psst'), o, sum + (o.fee > 0 ? o.fee : 0)); }); });
    var cb = out.querySelector('#psCart');
    if(cb) cb.addEventListener('click', function(){
      shopPutInCart(m);
      try{ logAudit('other', 'sale', null, 'Order received from the order page: ' + (o.name || 'customer') + (o.ref ? ' ' + o.ref : '') + ', ' + m.items.length + ' item(s)'); }catch(e){}
      closeModal(); setTab('sell'); toast(tr('Order is in the cart. Charge it when the customer pays.'));
    });
  });
}
