/* STOCKIMP: reads a stock file (CSV from Excel, Google Sheets, another till or an old system) and sorts it out.
   Rules do the reading, so it is exact and the same every time: separator, header row, column meaning, number formats, damaged barcodes.
   The assistant (and Blaze) explain what was found and ask the owner when something is unclear. Nothing is added until the owner confirms the preview. */
var STK_FIELDS = [['name', 'Product name'], ['barcode', 'Barcode'], ['category', 'Category'], ['unit', 'Unit'], ['cost', 'Cost price'], ['sell', 'Selling price'], ['qty', 'Stock quantity'], ['low', 'Low stock level']];
/* header words in English, Afrikaans and German; a longer exact phrase scores higher than a part of a word */
var STK_WORDS = {
  name: ['product name', 'item name', 'item description', 'product description', 'description', 'product', 'item', 'name', 'article', 'artikel', 'bezeichnung', 'produk', 'beskrywing', 'naam', 'desc', 'title'],
  barcode: ['barcode', 'bar code', 'ean', 'upc', 'gtin', 'sku', 'item code', 'product code', 'plu', 'code', 'artikelnummer', 'strepieskode', 'kode', 'nommer'],
  category: ['category', 'categories', 'department', 'dept', 'group', 'class', 'kategorie', 'afdeling', 'groep', 'type'],
  unit: ['unit of measure', 'uom', 'unit', 'measure', 'pack', 'eenheid', 'einheit'],
  cost: ['cost price', 'purchase price', 'buying price', 'buy price', 'supplier price', 'cost', 'purchase', 'buying', 'buy', 'kosprys', 'koste', 'inkoop', 'einkaufspreis', 'einkauf'],
  sell: ['selling price', 'sell price', 'sales price', 'retail price', 'unit price', 'price', 'retail', 'rrp', 'sell', 'selling', 'verkoopprys', 'verkoop', 'prys', 'verkaufspreis', 'preis', 'vk'],
  qty: ['quantity on hand', 'stock on hand', 'on hand', 'onhand', 'qty', 'quantity', 'stock', 'balance', 'count', 'soh', 'hoeveelheid', 'voorraad', 'bestand', 'menge'],
  low: ['low stock', 'reorder level', 'reorder', 're order', 'minimum', 'min stock', 'min', 'herbestel', 'mindestbestand']
};
function stkNorm(h){ return String(h == null ? '' : h).toLowerCase().replace(/[^a-z0-9À-ɏ ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function stkScore(header, field){
  var h = stkNorm(header), w = STK_WORDS[field], best = 0; if(!h) return 0;
  for(var i = 0; i < w.length; i++){
    var k = w[i], s = 0;
    if(h === k) s = 100 + k.length;
    else if((' ' + h + ' ').indexOf(' ' + k + ' ') > -1) s = 60 + k.length;
    else if(k.length >= 4 && h.indexOf(k) > -1) s = 30 + k.length;
    if(s > best) best = s;
  }
  if(field === 'sell' && /\b(cost|buy|buying|purchase|supplier|kos|koste|inkoop|einkauf)/.test(h)) return 0;
  if(field === 'cost' && /\b(sell|selling|retail|verkoop|vk)\b/.test(h)) return 0;
  if(field === 'name' && /\b(code|number|no|nr|price|qty|stock|barcode|category|unit|group)\b/.test(h)) return 0;
  if(field === 'barcode' && /\b(group|price|qty|name)\b/.test(h)) return 0;
  return best;
}
/* splits the whole text into rows of cells; quotes can hold separators and line breaks, "" is one quote */
function stkTokenise(text, d){
  var rows = [], row = [], cur = '', q = false, t = String(text || '').replace(/^﻿/, '');
  for(var i = 0; i < t.length; i++){
    var c = t[i];
    if(q){ if(c === '"'){ if(t[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c; }
    else if(c === '"') q = true;
    else if(c === d){ row.push(cur); cur = ''; }
    else if(c === '\n' || c === '\r'){ if(c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if(row.some(function(x){ return String(x).trim() !== ''; })) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if(row.some(function(x){ return String(x).trim() !== ''; })) rows.push(row);
  return rows.map(function(r){ return r.map(function(x){ return String(x).trim(); }); });
}
function stkDelimiter(text){
  var lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).filter(function(l){ return l.trim(); }).slice(0, 12), best = ',', bestScore = -1;
  [',', ';', '\t', '|'].forEach(function(d){
    var counts = lines.map(function(l){ var n = 0, q = false; for(var i = 0; i < l.length; i++){ if(l[i] === '"') q = !q; else if(!q && l[i] === d) n++; } return n; });
    if(!counts.length || Math.min.apply(null, counts) < 1) { var some = counts.filter(function(n){ return n > 0; }).length; if(some < counts.length * 0.6) return; }
    var avg = counts.reduce(function(a, b){ return a + b; }, 0) / (counts.length || 1), same = counts.filter(function(n){ return n === counts[0]; }).length / (counts.length || 1), sc = avg * (0.5 + same);
    if(sc > bestScore){ bestScore = sc; best = d; }
  });
  return best;
}
/* numbers as people write them: 1 234,50  1,234.50  N$ 12.5  (45)  12,5 */
function stkNum(s){
  var t = String(s == null ? '' : s).trim(); if(!t) return { v:0, empty:true, ok:true };
  var neg = /^\(.*\)$/.test(t) || /^-/.test(t) || /-$/.test(t); t = t.replace(/[^\d.,]/g, ''); if(!t || !/\d/.test(t)) return { v:0, ok:false };
  var lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
  if(lc > -1 && ld > -1){ var dec = Math.max(lc, ld); t = t.slice(0, dec).replace(/[.,]/g, '') + '.' + t.slice(dec + 1); }
  else if(lc > -1){ var p = t.split(','); if(p.length === 2 && p[1].length !== 3) t = p[0] + '.' + p[1]; else t = t.replace(/,/g, ''); }
  else if(ld > -1 && (t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
  var v = parseFloat(t); if(isNaN(v)) return { v:0, ok:false };
  return { v:neg ? -v : v, ok:true };
}
function stkBarcode(s){
  var t = String(s == null ? '' : s).trim().replace(/^'+/, '').replace(/\s+/g, '');
  if(!t) return { v:'' };
  if(/^\d+(\.\d+)?e\+?\d+$/i.test(t)) return { v:'', damaged:true };   // Excel turned 6001234567890 into 6.00123E+12 and the real digits are lost
  t = t.replace(/\.0+$/, '');
  return /^[0-9A-Za-z\-_.\/]{3,40}$/.test(t) ? { v:t } : { v:'', damaged:/\d/.test(t) };
}
function stkLooksNumber(s){ var t = String(s || '').trim(); return t !== '' && /^[\s(\-]*(?:n\$|nad|\$|r)?\s*[\d][\d\s.,]*\)?\s*$/i.test(t); }
/* read the file: which separator, which row is the header, which column is what (a guess the owner can change) */
function stkRead(text){
  var d = stkDelimiter(text), all = stkTokenise(text, d);
  if(!all.length) return { empty:true, delimiter:d, columns:[], data:[], header:null };
  var first = all[0], hdrScore = first.reduce(function(a, h){ var b = 0; for(var f in STK_WORDS) b = Math.max(b, stkScore(h, f)); return a + (b > 0 ? 1 : 0); }, 0);
  var numCells = first.filter(stkLooksNumber).length, hasHeader = hdrScore >= 1 && numCells < Math.max(1, Math.ceil(first.length / 2));
  var header = hasHeader ? first : null, data = hasHeader ? all.slice(1) : all, n = Math.max.apply(null, all.slice(0, 50).map(function(r){ return r.length; }));
  var cols = []; for(var i = 0; i < n; i++) cols.push({ i:i, header:header ? (header[i] || '') : '', field:'', score:0, sample:data.slice(0, 40).map(function(r){ return r[i]; }).filter(function(x){ return x; }).slice(0, 3) });
  var cand = []; cols.forEach(function(c){ if(!header) return; STK_FIELDS.forEach(function(f){ var s = stkScore(c.header, f[0]); if(s > 0) cand.push({ c:c, f:f[0], s:s }); }); });
  cand.sort(function(a, b){ return b.s - a.s || a.c.i - b.c.i; });
  var usedF = {}, usedC = {};
  cand.forEach(function(x){ if(usedF[x.f] || usedC[x.c.i]) return; usedF[x.f] = 1; usedC[x.c.i] = 1; x.c.field = x.f; x.c.score = x.s; });
  if(!header || !usedF.name){
    // no header words: use what the cells look like
    var textCols = cols.filter(function(c){ return !c.field; }).map(function(c){ var vals = data.slice(0, 60).map(function(r){ return r[c.i] || ''; }).filter(Boolean); return { c:c, textShare:vals.length ? vals.filter(function(v){ return !stkLooksNumber(v); }).length / vals.length : 0, len:vals.reduce(function(a, v){ return a + v.length; }, 0) / (vals.length || 1) }; })
      .filter(function(x){ return x.textShare > 0.6; }).sort(function(a, b){ return b.len - a.len; });
    if(!usedF.name && textCols.length){ textCols[0].c.field = 'name'; usedF.name = 1; }
    if(!header){
      var order = ['cost', 'sell', 'qty', 'category', 'unit'], numC = cols.filter(function(c){ return !c.field && data.slice(0, 40).filter(function(r){ return stkLooksNumber(r[c.i]); }).length > Math.min(3, data.length) / 2; });
      var bc = cols.filter(function(c){ return !c.field && data.slice(0, 40).filter(function(r){ return /^\d{8,14}$/.test(String(r[c.i] || '').trim()); }).length > Math.min(3, data.length) / 2; })[0];
      if(bc){ bc.field = 'barcode'; usedF.barcode = 1; numC = numC.filter(function(c){ return c !== bc; }); }
      numC.slice(0, 3).forEach(function(c, k){ c.field = order[k]; usedF[order[k]] = 1; });
      cols.filter(function(c){ return !c.field; }).slice(0, 2).forEach(function(c, k){ var f = k === 0 ? 'category' : 'unit'; if(!usedF[f]){ c.field = f; usedF[f] = 1; } });
    }
  }
  return { delimiter:d, hasHeader:hasHeader, header:header, columns:cols, data:data };
}
/* build product rows from the read file and a column map (an array with a field name or '' for each column) */
function stkBuild(info, map){
  var cols = info.columns, idx = {}; (map || cols.map(function(c){ return c.field; })).forEach(function(f, i){ if(f && idx[f] == null) idx[f] = i; });
  var issues = [], rows = [], skipped = 0, cnt = { noName:0, negQty:0, below:0, zeroSell:0, badCode:0, dup:0, badNum:0, priceInName:0 }, seen = {}, catCase = {}, badQ = [], dotQ = [];
  var field = function(r, f){ return idx[f] != null ? r[idx[f]] : undefined; };
  info.data.forEach(function(r){
    var name = String(field(r, 'name') == null ? '' : field(r, 'name')).trim();   // the name is kept exactly as written in the file
    if(!name){ if(r.some(function(x){ return String(x).trim(); })) cnt.noName++; skipped++; return; }
    var sp = splitPriceFromName(name), cost = stkNum(field(r, 'cost')), sell = stkNum(field(r, 'sell')), qty = stkNum(field(r, 'qty')), low = stkNum(field(r, 'low'));
    if(sp.price != null){ cnt.priceInName++; if(!(sell.v > 0)) sell = { v:sp.price, ok:true }; }   // an empty selling price takes the price found in the name, but the name itself is never changed
    [cost, sell, qty, low].forEach(function(x){ if(x.ok === false) cnt.badNum++; });
    var q = qty.v; if(q < 0) cnt.negQty++;   // the quantity is kept exactly as written, even a negative one
    var rawQ = String(field(r, 'qty') == null ? '' : field(r, 'qty')).trim(); if(rawQ && qty.ok === false) badQ.push(name); else if(/^\d{1,3}\.\d{3}$/.test(rawQ)) dotQ.push(name + ' (' + rawQ + ')');
    var bc = idx.barcode != null ? stkBarcode(field(r, 'barcode')) : { v:'' }; if(bc.damaged) cnt.badCode++;
    var cat = String(field(r, 'category') || '').replace(/\s+/g, ' ').trim(), ck = cat.toLowerCase(); if(cat){ if(catCase[ck]) cat = catCase[ck]; else catCase[ck] = cat; }
    var key = name.toLowerCase() + '|' + bc.v; if(seen[key]) cnt.dup++; seen[key] = 1;
    if(sell.v > 0 && cost.v > 0 && sell.v < cost.v) cnt.below++;
    if(!(sell.v > 0)) cnt.zeroSell++;
    rows.push({ id:uid(), name:name, category:cat, unit:String(field(r, 'unit') || '').trim(), costPrice:Math.max(0, cost.v), sellPrice:Math.max(0, sell.v), stockQty:q, barcode:bc.v, lowStock:idx.low != null && low.v > 0 ? Math.round(low.v) : null });
  });
  if(idx.name == null) issues.push({ level:'bad', text:'I could not find the product name column. Choose it below.' });
  if(idx.sell == null) issues.push({ level:'warn', text:'No selling price column was found, so every selling price is 0 for now.' });
  if(idx.qty == null) issues.push({ level:'warn', text:'No stock quantity column was found, so every quantity is 0 for now.' });
  if(cnt.noName) issues.push({ level:'info', text:cnt.noName + ' line' + (cnt.noName === 1 ? ' has' : 's have') + ' no product name and ' + (cnt.noName === 1 ? 'was' : 'were') + ' left out.' });
  if(cnt.negQty) issues.push({ level:'warn', text:cnt.negQty + ' negative stock number' + (cnt.negQty === 1 ? ' was' : 's were') + ' kept exactly as in your file. Check ' + (cnt.negQty === 1 ? 'it' : 'them') + '.' });
  if(badQ.length) issues.push({ level:'warn', text:'The stock quantity could not be read for ' + badQ.length + ' product' + (badQ.length === 1 ? '' : 's') + ' and shows 0: ' + badQ.slice(0, 5).join(', ') + (badQ.length > 5 ? ' and ' + (badQ.length - 5) + ' more' : '') + '. Fix ' + (badQ.length === 1 ? 'it' : 'them') + ' in the file or in the list below.' });
  if(dotQ.length) issues.push({ level:'warn', text:'A dot with three digits was read as a decimal point (1.500 is 1.5, not 1500): ' + dotQ.slice(0, 5).join(', ') + (dotQ.length > 5 ? ' and ' + (dotQ.length - 5) + ' more' : '') + '. If it should be a thousands separator, correct the file.' });
  if(cnt.below) issues.push({ level:'warn', text:cnt.below + ' product' + (cnt.below === 1 ? ' sells' : 's sell') + ' for less than ' + (cnt.below === 1 ? 'its' : 'their') + ' cost price. Check the cost and selling columns are not swapped.' });
  if(rows.length && idx.sell != null && cnt.zeroSell) issues.push({ level:'warn', text:cnt.zeroSell + ' product' + (cnt.zeroSell === 1 ? ' has' : 's have') + ' no selling price.' });
  if(cnt.badCode) issues.push({ level:'warn', text:cnt.badCode + ' barcode' + (cnt.badCode === 1 ? ' was' : 's were') + ' damaged by Excel (like 6.0012E+12), so the digits are lost and ' + (cnt.badCode === 1 ? 'it was' : 'they were') + ' left empty. Format the barcode column as Text in Excel and save again to keep them.' });
  if(cnt.dup) issues.push({ level:'info', text:cnt.dup + ' product' + (cnt.dup === 1 ? ' appears' : 's appear') + ' more than once in the file. Only the first is added.' });
  if(cnt.badNum) issues.push({ level:'warn', text:cnt.badNum + ' amount' + (cnt.badNum === 1 ? ' was' : 's were') + ' not a number and became 0.' });
  if(cnt.priceInName) issues.push({ level:'info', text:cnt.priceInName + ' product name' + (cnt.priceInName === 1 ? ' seems' : 's seem') + ' to have a price written inside. The names were kept exactly as in your file; an empty selling price was filled from it.' });
  return { rows:rows, skipped:skipped, issues:issues, map:idx };
}
/* the whole job: text in, rows and a plain explanation out */
function stkParse(text, map){
  var info = stkRead(text); if(info.empty || !info.columns.length) return { rows:[], skipped:0, issues:[{ level:'bad', text:'The file is empty.' }], info:info };
  var b = stkBuild(info, map); b.info = info; return b;
}
var STK_SEP_NAMES = { ',':'commas', ';':'semicolons', '\t':'tabs', '|':'bars' };
/* plain sentences about what was understood, for the assistant and the check card */
function stkSummaryLines(res){
  var info = res.info, lines = [], names = {}; STK_FIELDS.forEach(function(f){ names[f[0]] = f[1]; });
  lines.push(res.rows.length.toLocaleString() + ' product' + (res.rows.length === 1 ? '' : 's') + ' found' + (info.hasHeader ? '' : ' (the file has no header row)') + ', separated by ' + (STK_SEP_NAMES[info.delimiter] || 'commas') + '.');
  info.columns.forEach(function(c){ if(!c.field) return; lines.push((c.header ? '"' + c.header + '"' : 'Column ' + (c.i + 1)) + ' is the ' + names[c.field].toLowerCase() + '.'); });
  var left = info.columns.filter(function(c){ return !c.field && (c.header || c.sample.length); }).map(function(c){ return c.header ? '"' + c.header + '"' : 'Column ' + (c.i + 1); });
  if(left.length) lines.push('Not used: ' + left.slice(0, 6).join(', ') + '.');
  return lines;
}
