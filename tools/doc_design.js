/* ---- Document designs: Pesa and Blaze download, install and use them (owner, 2026-12-27: "download and install invoice and different document
 * templates themselves based on customers' wants and needs ... it must be extreme user friendly") ----
 * A design is only data: two colours, where the colour goes, how the table and the total look, and a closing line. It is never code, every value is
 * checked (dsgClean), and it changes the look only: amounts, tax rows and numbers are drawn by the same document builders as before.
 * More designs are downloaded from Pesa's own address (doc_designs.json). A design in use is saved whole in the settings, so it works without internet
 * and on every device of the business.
 *   settings.docDesign    = { main:{...}, quote:{...}, receipt:{...}, statement:{...} }   main is for every document without its own
 *   settings.docDesignOld = the choice before this one, for "Put the old one back"
 *   settings.docDesigns   = installed designs
 * Spec design_t. */
var DSG_HEAD = ['plain', 'line', 'band', 'side', 'frame', 'ends', 'corner', 'block'], DSG_TABLE = ['grid', 'stripe', 'line'], DSG_TOTAL = ['soft', 'fill', 'line'], DSG_KINDS = ['invoice', 'quote', 'receipt', 'statement'];
var DSG_KIND_NAME = { invoice:'Invoice', quote:'Quote', receipt:'Receipt', statement:'Statement' };
var DSG_BUILT = [
  { id:'classic', name:'Classic', main:'#333333', accent:'#C9962A', head:'plain', table:'grid', total:'soft', tags:['simple', 'plain', 'grey'], built:1 },
  { id:'mono', name:'Black & White', main:'#232323', accent:'#5F5F5F', head:'plain', table:'line', total:'line', tags:['black', 'white', 'simple', 'ink', 'cheap', 'save', 'printing'], built:1 },
  { id:'slate', name:'Slate', main:'#23364A', accent:'#4A6E8F', head:'band', table:'grid', total:'fill', tags:['blue', 'dark', 'professional', 'office'], built:1 },
  { id:'warm', name:'Warm', main:'#5C2620', accent:'#C48440', head:'line', table:'stripe', total:'fill', tags:['brown', 'warm', 'restaurant', 'food'], built:1 }
];
var DSG_COLOURS = { blue:'#12507B', navy:'#1B2A49', green:'#1E5B3A', turquoise:'#137A7F', red:'#9B1C31', orange:'#B4482A', yellow:'#8A6100', gold:'#7A5A12', brown:'#5A3A29', pink:'#A63D68', purple:'#5B2A6E', black:'#2B2B2B', grey:'#4A5560' };
var _dsgLib = null, _dsgLibAt = 0, _dsgTry = null, _dsg = null, _dsgTold = {};

function dsgHex(v, d){ v = String(v || '').trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : d; }
function dsgOf(rgb){ return '#' + rgb.map(function(v){ return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join('').toUpperCase(); }
function dsgLum(c){ var a = c.map(function(v){ v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
/* white words must stay readable on the main colour, also on a cheap printer: a light colour is made darker until they are */
function dsgDark(hex){ var c = hexToRgb(hex), n = 0; while(1.05 / (dsgLum(c) + 0.05) < 4.6 && n++ < 40) c = c.map(function(v){ return v * 0.94; }); return dsgOf(c); }
function dsgPick(v, list){ return list.indexOf(v) > -1 ? v : list[0]; }
function dsgClean(o){
  if(!o || typeof o !== 'object') return null;
  var id = String(o.id || '').toLowerCase(); if(!/^[a-z0-9-]{2,40}$/.test(id)) return null;
  return { id:id, name:String(o.name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40) || 'My design', main:dsgDark(dsgHex(o.main, '#333333')), accent:dsgHex(o.accent, '#999999'), head:dsgPick(o.head, DSG_HEAD), table:dsgPick(o.table, DSG_TABLE), total:dsgPick(o.total, DSG_TOTAL),
    tags:(Array.isArray(o.tags) ? o.tags : []).map(function(t){ return String(t).toLowerCase().replace(/[^a-z]/g, '').slice(0, 20); }).filter(Boolean).slice(0, 20), note:String(o.note || '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, 400) };
}
/* what the document builders read */
function dsgTpl(d){
  d = dsgClean(d) || DSG_BUILT[0];
  var old = DOC_TEMPLATES[d.id], base = old || DOC_TEMPLATES.classic;
  if(d.id === 'classic') return d.note ? Object.assign({}, base, { defaultNote:d.note }) : base;      // the look every shop has today
  var p = hexToRgb(d.main);
  return { key:d.id, name:d.name, primary:p, accent:hexToRgb(d.accent), muted:base.muted, dark:base.dark, totalLabel:base.totalLabel, defaultNote:d.note || base.defaultNote, look:d.head, table:d.table, total:d.total };
}
/* the choice made before there were designs (Settings, Document template) */
function dsgLegacy(){
  var S = State.settings || {}, k = S.invoiceTemplate || 'classic';
  if(k === 'custom'){ var c = S.customTemplate || {}; return dsgClean({ id:'mine', name:c.name || 'My design', main:c.primaryHex || '#16463B', accent:c.accentHex || '#D98E2B', head:'line', table:'stripe', total:'fill', note:c.note || '' }); }
  return DSG_BUILT.filter(function(d){ return d.id === k; })[0] || DSG_BUILT[0];
}
function dsgNow(kind){ var D = (State.settings || {}).docDesign || {}; return dsgClean((kind && D[kind]) || D.main) || dsgLegacy(); }
function dsgActive(kind){ return dsgTpl(_dsgTry || dsgNow(kind)); }
function dsgPal(t){
  var p = t.primary, W = [255, 255, 255];
  return { deep:p, mid:p, light:p, gold:t.accent, gold2:pdMix(t.accent, W, 0.4), mint:pdMix(p, W, 0.93), border:pdMix(p, W, 0.78), line:pdMix(p, W, 0.5), text:[34, 34, 34], muted:[95, 95, 95], teal:t.accent, own:true };
}
/* the coloured part of the page, drawn under the business name. A company's own letterhead always wins: then only the table and total take the colours */
function dsgBand(doc, st, compact){
  var t = st.t, look = t && t.look; if(!look || st.pesa) return false;
  if(look === 'side'){ pdSet(doc, 'f', t.primary); doc.rect(0, 0, 5, 297, 'F'); pdSet(doc, 'f', t.accent); doc.rect(5, 0, 1, 297, 'F'); }
  else if(look === 'frame'){ pdSet(doc, 'd', t.primary); doc.setLineWidth(0.5); doc.rect(5, 4, 200, 289, 'S'); pdSet(doc, 'd', t.accent); doc.setLineWidth(0.2); doc.rect(6.2, 5.2, 197.6, 286.6, 'S'); }
  else if(look === 'line' || ((look === 'band' || look === 'block') && compact)){ pdSet(doc, 'f', t.primary); doc.rect(0, 0, 210, 3, 'F'); pdSet(doc, 'f', t.accent); doc.rect(0, 3, 210, 0.8, 'F'); }
  else if(look === 'ends'){ [[0, 3.4], [293.6, 3.4]].forEach(function(b){ pdSet(doc, 'f', t.primary); doc.rect(0, b[0], 210, b[1], 'F'); }); pdSet(doc, 'f', t.accent); doc.rect(0, 3.4, 210, 0.8, 'F'); doc.rect(0, 292.8, 210, 0.8, 'F'); }
  else if(look === 'corner'){ [[210, -1, 0, 1, 20, t.accent], [210, -1, 0, 1, 16, t.primary], [0, 1, 297, -1, 16, t.accent], [0, 1, 297, -1, 12, t.primary]].forEach(function(c){ pdSet(doc, 'f', c[5]); doc.lines([[c[1] * c[4], 0], [-c[1] * c[4], c[3] * c[4]]], c[0], c[2], [1, 1], 'F', true); }); }
  else if(look === 'block' && !compact){ pdSet(doc, 'f', t.primary); doc.rect(130, 0, 80, 27, 'F'); pdSet(doc, 'f', t.accent); doc.rect(130, 27, 80, 1, 'F'); }
  if(look !== 'band' || compact) return false;
  var S = State.settings, x = 14, W = [255, 255, 255];
  pdSet(doc, 'f', t.primary); doc.rect(0, 0, 210, 27, 'F'); pdSet(doc, 'f', t.accent); doc.rect(0, 27, 210, 1, 'F');
  if(S.logoDataUrl){
    var lg = S.logoImgMeta || {}, h = 16, w = 16; if(lg.w && lg.h){ w = h * lg.w / lg.h; if(w > 34){ w = 34; h = w * lg.h / lg.w; } }
    pdSet(doc, 'f', W); doc.roundedRect(x, 4, w + 3, 19, 1.6, 1.6, 'F'); try{ doc.addImage(S.logoDataUrl, logoImgType(S.logoDataUrl), x + 1.5, 4 + (19 - h) / 2, w, h); }catch(e){}
    x += w + 7;
  }
  var max = 98 - x, ls = pdLines(S.businessContact).slice(0, 4), y = ls.length > 3 ? 7.5 : ls.length ? 9 : 14.5;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); pdSet(doc, 't', W); doc.text(doc.splitTextToSize(S.shopName || '', max)[0] || '', x, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.6); ls.forEach(function(l, i){ doc.text(doc.splitTextToSize(l, max)[0], x, y + 4.6 + i * 3.7); });
  return true;
}
/* the big title at the top right. In the band it is white, and a long one is made smaller so it never runs into the name */
function dsgTitle(doc, pal, text){
  var st = doc.__pd, t = st && !st.pesa && st.t, look = t && t.look; if(!look) return;
  var first = pdPage(doc) === 1, band = (look === 'band' || look === 'block') && first && !lhImage(), room = look === 'block' ? 60 : 92;
  pdSet(doc, 't', band ? [255, 255, 255] : t.primary);
  if(band){ var s = 24; doc.setFontSize(s); while(s > 11 && doc.getTextWidth(String(text)) > room) doc.setFontSize(--s); doc.__dsgDown = 4; }
}
function dsgTotal(doc, pal, x, y, w, label, value, h){
  var st = doc.__pd, t = st && !st.pesa && st.t; if(!t || !t.look || t.total === 'soft') return false;
  if(t.total === 'fill'){ pdSet(doc, 'f', t.primary); doc.rect(x, y, w, h, 'F'); pdSet(doc, 't', [255, 255, 255]); }
  else { pdSet(doc, 'd', t.primary); doc.setLineWidth(0.7); doc.line(x, y + 0.6, x + w, y + 0.6); doc.setLineWidth(0.25); doc.line(x, y + h - 0.6, x + w, y + h - 0.6); pdSet(doc, 't', t.primary); }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.6); doc.text(String(tr(label)), x + 4, y + h / 2 + 1.4); doc.setFontSize(10); doc.text(String(value), x + w - 3, y + h / 2 + 1.6, { align:'right' });
  return true;
}

/* ---- download and install ---- */
function dsgLoad(){
  if(_dsgLib && Date.now() - _dsgLibAt < 3600000) return Promise.resolve(_dsgLib);
  if(navigator.onLine === false) return Promise.resolve(_dsgLib || []);
  var stop = null, ctl = typeof AbortController === 'function' ? new AbortController() : null; if(ctl) stop = setTimeout(function(){ ctl.abort(); }, 9000);
  return fetch('doc_designs.json?t=' + Math.floor(Date.now() / 3600000), ctl ? { cache:'no-store', signal:ctl.signal } : { cache:'no-store' }).then(function(r){ return r.ok ? r.json() : Promise.reject(); }).then(function(j){
    var had = {}; _dsgLib = (Array.isArray(j.designs) ? j.designs : []).slice(0, 200).map(dsgClean).filter(function(d){ if(!d || had[d.id] || d.id === 'mine' || DOC_TEMPLATES[d.id]) return false; had[d.id] = 1; return true; }); _dsgLibAt = Date.now(); return _dsgLib;
  }).catch(function(){ return _dsgLib || []; }).then(function(l){ if(stop) clearTimeout(stop); return l; });
}
function dsgMine(){ return (Array.isArray((State.settings || {}).docDesigns) ? State.settings.docDesigns : []).map(dsgClean).filter(Boolean); }
function dsgAll(){ var had = {}; return [dsgNow()].concat(DSG_BUILT, dsgMine(), _dsgLib || []).filter(function(d){ if(had[d.id]) return false; had[d.id] = 1; return true; }); }
function dsgHave(id){ return !!DOC_TEMPLATES[id] || dsgMine().some(function(d){ return d.id === id; }); }
/* scope 'all' puts it on every document, 'main' on every document that has no design of its own, a kind only on that one */
function dsgUse(d, scope){
  d = dsgClean(d); if(!d || !State.session || !isManagerOrOwner()) return false;
  var S = State.settings, old = S.docDesign || { main:dsgLegacy() }, one = DSG_KINDS.indexOf(scope) > -1, now = one ? Object.assign({}, old) : scope === 'main' ? Object.assign({}, old, { main:d }) : { main:d }; if(one){ now[scope] = d; if(!now.main) now.main = dsgLegacy(); }
  var list = dsgMine().filter(function(x){ return x.id !== d.id; }); if(!DOC_TEMPLATES[d.id]) list.unshift(d);
  docBrandPatch({ docDesign:now, docDesignOld:old, docDesigns:list.slice(0, 40) });
  try{ logAudit('update', 'settings', null, 'Document design: ' + d.name + (one ? ' for ' + DSG_KIND_NAME[scope] : '')); syncNowSafe(); }catch(e){}
  return true;
}
function dsgBack(){ var S = State.settings; if(!S.docDesignOld) return false; docBrandPatch({ docDesign:S.docDesignOld, docDesignOld:S.docDesign || null }); try{ syncNowSafe(); }catch(e){} return true; }

/* ---- what the person wants, in their own words ---- */
var DSG_WORDS = { modern:'modern|moderne?|stylish|trendy|cool|fancy', simple:'simple|plain|basic|eenvoudige?|einfach|minimal(?:ist)?|clean|neat|netjies', bold:'bold|strong|bright|colou?rful|kleurvolle?|eye.?catching', elegant:'elegant|luxury|luxurious|classy|beautiful|pretty|nice|posh|expensive', formal:'formal|serious|official|professional|professionele?|corporate', ink:'(?:save|saves|saving|less|cheap|little)\\s*(?:on\\s+)?(?:ink|printing|toner)|ink|cheap', warm:'warm|friendly|cosy|cozy', light:'light|soft|gentle', dark:'dark' };
var DSG_COL_RE = { blue:'blue|blou|blaue?', navy:'navy', green:'green|groen|gr[uü]n', turquoise:'turquoise|teal|cyan', red:'red|rooi|rot|maroon', orange:'orange|oranje', yellow:'yellow|geel|gelb', gold:'gold|golden|goue?', brown:'brown|bruin|braun', pink:'pink|pienk|rosa', purple:'purple|pers|violet|lila', black:'black|swart|schwarz', grey:'gr[ea]y|grys|grau' };
var DSG_SHOP = 'restaurant|takeaway|bakery|cafe|coffee|bar|shebeen|food|kitchen|butchery|salon|hair|beauty|nails|spa|barber|boutique|fashion|tailor|flowers|wedding|events|garage|mechanic|workshop|construction|builder|plumber|electrician|welding|hardware|electronics|cellphone|computer|pharmacy|clinic|medical|dental|farm|agriculture|garden|nursery|grocery|supermarket|minimarket|lodge|guesthouse|safari|tourism|hotel|lawyer|accountant|consulting|insurance|property|office|school|creche|church|taxi|transport|courier|photo|studio|music|jewellery|furniture|carpenter|laundry|cleaning|liquor|gym|sport|tender|government';
function dsgWish(q){
  q = ' ' + String(q || '').toLowerCase() + ' '; var w = { cols:[], words:[], shop:[], hex:null, logo:/\b(?:my|our|the)\s+(?:own\s+)?(?:logo|brand|company|business|shop)(?:'?s)?\s+colou?rs?\b|\b(?:match|like)\w*\s+(?:my|our)\s+(?:logo|brand)\b|\blogo\s+colou?rs?\b/.test(q), kind:null }, h = q.match(/#[0-9a-f]{6}\b/);
  if(h) w.hex = h[0].toUpperCase();
  Object.keys(DSG_COL_RE).forEach(function(k){ if(new RegExp('[^a-z](?:dark|light)?\\s?(?:' + DSG_COL_RE[k] + ')(?:ish)?[^a-z]').test(q)) w.cols.push(k); });
  Object.keys(DSG_WORDS).forEach(function(k){ if(new RegExp('[^a-z](?:' + DSG_WORDS[k] + ')(?:er)?[^a-z]').test(q)) w.words.push(k); });
  (q.match(new RegExp('\\b(?:' + DSG_SHOP + ')s?\\b', 'g')) || []).forEach(function(x){ w.shop.push(new RegExp('^(?:' + DSG_SHOP + ')$').test(x) ? x : x.replace(/s$/, '')); });
  var ks = []; if(/\b(?:quotes?|quotations?|kwotasies?|angebote?)\b/.test(q)) ks.push('quote'); if(/\b(?:receipts?|slips?|kwitansies?|quittung(?:en)?|bons?)\b/.test(q)) ks.push('receipt'); if(/\b(?:statements?|state?)\b/.test(q)) ks.push('statement'); if(/\b(?:invoices?|fakture|faktuur|rechnung(?:en)?|documents?|papers?|all|everything)\b/.test(q)) ks.push('main');
  w.kind = ks.length === 1 && ks[0] !== 'main' ? ks[0] : null; w.keep = /\b(?:invoices?|fakture|faktuur|rechnung(?:en)?)\b/.test(q) && !/\b(?:documents?|papers?|all|everything)\b/.test(q); w.any = !!(w.cols.length || w.words.length || w.shop.length || w.hex || w.logo); return w;
}
/* the kind of business, read from its own name and first products, when the person named none */
function dsgShopWords(){ var c = State.company || {}, s = [State.settings.shopName, c.companyName, c.tradingName].concat((State.products || []).slice(0, 40).map(function(p){ return p.category; })).join(' ').toLowerCase(), m = s.match(new RegExp('\\b(?:' + DSG_SHOP + ')\\b', 'g')) || []; return m.filter(function(x, i){ return m.indexOf(x) === i; }).slice(0, 4); }
function dsgMatch(w, list, skip){
  var shop = w.shop.length ? w.shop : dsgShopWords();
  var l = list.filter(function(d){ return !(skip && skip[d.id]) && d.id !== 'mine'; }).map(function(d, i){ var s = 0, T = d.tags; w.cols.forEach(function(c){ if(T.indexOf(c) > -1) s += 12; }); w.words.forEach(function(x){ if(T.indexOf(x) > -1) s += 5; }); shop.forEach(function(x){ if(T.indexOf(x) > -1) s += w.shop.length ? 7 : 3; }); return { d:d, s:s - i * 0.01 }; }).sort(function(a, b){ return b.s - a.s; });
  if(!l.length) return null; var d = l[0].d, hex = w.hex || (w.cols.length && !w.cols.some(function(c){ return d.tags.indexOf(c) > -1; }) ? DSG_COLOURS[w.cols[0]] : null);
  return hex ? dsgClean(Object.assign({}, d, { id:'mine', name:tr('My design'), main:hex, accent:dsgOf(pdMix(hexToRgb(hex), [255, 255, 255], 0.45)) })) : d;
}
/* the two strongest colours of the shop's own logo */
function dsgLogoColours(){
  var u = safeImg((State.settings || {}).logoDataUrl); if(!u) return Promise.resolve(null);
  return xpLoadImg(u).then(function(im){
    if(!im) return null; var c = document.createElement('canvas'), n = 64, b = {}; c.width = n; c.height = n; var x = c.getContext('2d'); x.drawImage(im, 0, 0, n, n); var px = x.getImageData(0, 0, n, n).data, dark = 0;
    for(var i = 0; i < px.length; i += 4){ if(px[i + 3] < 160) continue; var r = px[i], g = px[i + 1], l = px[i + 2], mx = Math.max(r, g, l), mn = Math.min(r, g, l); if(mx - mn < 28){ if(mx < 110) dark++; continue; }
      var h = mx === r ? ((g - l) / (mx - mn) + 6) % 6 : mx === g ? (l - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4, k = Math.floor(h * 2) % 12, o = b[k] = b[k] || { n:0, r:0, g:0, b:0 }; o.n++; o.r += r; o.g += g; o.b += l; }
    var top = Object.keys(b).map(function(k){ return b[k]; }).sort(function(p, q){ return q.n - p.n; }).map(function(o){ return [o.r / o.n, o.g / o.n, o.b / o.n]; });
    if(!top.length) return dark ? { main:'#2B2B2B', accent:'#8C8C8C' } : null;
    if(top[1] && dsgLum(top[0]) > 0.4 && dsgLum(top[1]) < dsgLum(top[0])) top = [top[1], top[0]];
    return { main:dsgDark(dsgOf(top[0])), accent:dsgOf(top[1] || pdMix(top[0], [255, 255, 255], 0.45)) };
  }).catch(function(){ return null; });
}
async function dsgFind(w, skip){
  var lib = await dsgLoad();
  if(w.logo){ var c = await dsgLogoColours(); if(c){ var base = dsgMatch(Object.assign({}, w, { cols:[], hex:null }), DSG_BUILT.slice(1).concat(lib), skip) || DSG_BUILT[2]; return { d:dsgClean(Object.assign({}, base, { id:'mine', name:tr('My design'), main:c.main, accent:c.accent })), lib:lib.length }; } }
  return { d:dsgMatch(w, lib.length ? lib.concat(DSG_BUILT) : DSG_BUILT.concat(dsgMine()), skip), lib:lib.length, nologo:w.logo };
}

/* ---- a real document as a picture, drawn by the same code that makes the PDF ---- */
function dsgDay(n){ var d = new Date(); d.setDate(d.getDate() + n); return todayKey(d); }
function dsgSample(){
  var it = (State.products || []).filter(function(p){ return Number(p.sellPrice) > 0 && p.name; }).slice(0, 3).map(function(p, i){ return { desc:p.name, qty:i + 1, unitPrice:Number(p.sellPrice) }; });
  if(!it.length) it = [{ desc:'2kg Maize meal', qty:2, unitPrice:35 }, { desc:'Cooking oil 750ml', qty:1, unitPrice:42.5 }, { desc:'Bread, white loaf', qty:3, unitPrice:18 }];
  return { number:'SAMPLE', dateStr:new Date().toISOString(), dueDateStr:'', validUntil:'', billToName:'Sample Customer', billToContact:'Windhoek, Namibia', items:it, notes:'' };
}
async function dsgDoc(kind, d){
  if(!(await ensureJsPDF())) return null;
  var s = dsgSample(); _dsgTry = d;
  try{
    if(kind === 'receipt') return buildReceiptPdf(s);
    if(kind === 'quote') return await btQuotePdf(Object.assign(s, { dateStr:todayKey(), validUntil:dsgDay(14) }));
    if(kind === 'statement') return await statementPdf({ name:'Sample Customer', phone:'', balance:350 }, { opening:0, lines:[{ at:Date.now() - 864e6, desc:'Sale on credit', debit:500, credit:0, balance:500 }, { at:Date.now() - 432e6, desc:'Payment received', debit:0, credit:150, balance:350 }], charges:500, payments:150, closing:350, age:{ cur:350, b31:0, b61:0, b90:0 }, fromKey:'', toKey:todayKey() });
    return buildInvoicePdf(s);
  } finally { _dsgTry = null; }
}
async function dsgPicture(kind, d, k){ var doc = await dsgDoc(kind, d); return doc ? xpPicture(doc, 'png', { k:k, canvas:true }) : null; }

/* ---- the page ---- */
var DSG_CSS = '.dsg-pv{background:#CFE3DA;border-radius:14px;padding:10px;text-align:center;min-height:180px;display:flex;align-items:flex-start;justify-content:center;max-height:36vh;overflow:auto;}.dsg-pv canvas{width:100%;max-width:440px;height:auto;background:#fff;border-radius:4px;box-shadow:0 4px 18px rgba(0,0,0,.3);display:block;}.dsg-pv.r canvas{max-width:240px;}' +
  '.dsg-seg{display:flex;gap:6px;margin:10px 0;flex-wrap:wrap;}.dsg-seg button{flex:1 1 auto;min-height:48px;border-radius:12px;border:1px solid rgba(43,234,159,.35);background:#0A4335;color:#EAFBF3;font:inherit;font-size:13.5px;font-weight:600;padding:6px 10px;cursor:pointer;}.dsg-seg button.on{background:#2BEA9F;color:#04261C;border-color:#2BEA9F;}' +
  '.dsg-h{font-weight:700;color:#F2C25A;margin:18px 0 6px;font-size:15px;}.dsg-say{background:#0D5543;border:1px solid rgba(242,194,90,.5);color:#EAFBF3;border-radius:12px;padding:10px 12px;margin:0 0 10px;font-size:14px;line-height:1.45;}.dsg-say:empty{display:none;}.dsg-ask{display:flex;gap:8px;}.dsg-ask input{flex:1;min-width:0;}' +
  '.dsg-roll{flex-wrap:nowrap;overflow-x:auto;}.dsg-roll button{flex:none;white-space:nowrap;}.dsg-list{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 10px;-webkit-overflow-scrolling:touch;}.dsg-t{flex:none;width:118px;border:2px solid rgba(255,255,255,.18);background:#0A4335;border-radius:12px;padding:6px;cursor:pointer;color:#EAFBF3;font:inherit;font-size:12.5px;font-weight:600;text-align:center;}.dsg-t.on{border-color:#2BEA9F;}.dsg-t i{display:block;height:145px;border-radius:6px;background:#fff;overflow:hidden;margin-bottom:6px;}.dsg-t canvas{width:100%;height:auto;display:block;}.dsg-t small{display:block;font-weight:500;font-size:11.5px;color:#BFE6D6;}' +
  '.dsg-c{display:flex;gap:4px;flex-wrap:wrap;}.dsg-c button{width:48px;height:48px;border-radius:50%;border:3px solid rgba(255,255,255,.25);cursor:pointer;padding:0;}.dsg-c button.on{border-color:#F2C25A;}.dsg-bar{position:sticky;bottom:-1px;z-index:3;display:flex;gap:8px;padding:12px 0 10px;background:#07382B;margin-top:14px;box-shadow:0 60px 0 #07382B;}.dsg-bar .btn{flex:1;min-height:50px;}' +
  '@media (min-width:900px){.sheet.dsg-wide{max-width:980px !important;width:94vw;}.dsg-two{display:grid;grid-template-columns:420px 1fr;gap:22px;}.dsg-pv{max-height:62vh;}.dsg-list{flex-wrap:wrap;overflow-y:auto;max-height:640px;}.dsg-roll{flex-wrap:wrap;}}';
var DSG_HEAD_N = { plain:'White', line:'Line', band:'Band', side:'Side', frame:'Frame', ends:'Top and bottom', corner:'Corners', block:'Block' }, DSG_TABLE_N = { grid:'Boxes', stripe:'Stripes', line:'Lines' }, DSG_TOTAL_N = { soft:'Soft', fill:'Colour', line:'Lines' };
function dsgSeg(id, names, now){ return '<div class="dsg-seg" id="' + id + '" role="group">' + Object.keys(names).map(function(k){ return '<button type="button" data-v="' + k + '" aria-pressed="' + (k === now) + '"' + (k === now ? ' class="on"' : '') + '>' + esc(tr(names[k])) + '</button>'; }).join('') + '</div>'; }
function dsgSay(t){ var e = document.getElementById('dsgSay'); if(e) e.textContent = t || ''; }
function openDocDesign(o){
  o = o || {}; if(!State.session || !isManagerOrOwner() || isRestricted()) return;
  if(!document.getElementById('dsgCss')){ var st = document.createElement('style'); st.id = 'dsgCss'; st.textContent = DSG_CSS; document.head.appendChild(st); }
  var kind = DSG_KINDS.indexOf(o.kind) > -1 ? o.kind : 'invoice', Z = _dsg = { d:dsgNow(kind), kind:kind, only:!!(o.kind && o.kind !== 'invoice'), n:0, dirty:false };
  var ov = openSheet('<div class="sheet-head"><h2>' + esc(tr('Design my documents')) + '</h2></div><div class="dsg-say" id="dsgSay" aria-live="polite"></div>' +
    '<div class="dsg-two"><div>' + dsgSeg('dsgKind', DSG_KIND_NAME, kind) + '<div class="dsg-pv" id="dsgPv" aria-label="' + esc(tr('Preview')) + '"></div><button class="btn btn-ghost btn-block" type="button" id="dsgBig" style="margin-top:8px;">' + esc(tr('See it large or download it')) + '</button></div><div>' +
    '<div class="dsg-h">' + esc(tr('Tap a design')) + '</div><div class="dsg-seg dsg-roll" id="dsgGroup" role="group">' + DSG_GROUPS.map(function(g, i){ return '<button type="button" data-g="' + g[0] + '"' + (i ? '' : ' class="on"') + '>' + esc(tr(g[1])) + '</button>'; }).join('') + '</div><div class="dsg-list" id="dsgList"></div><div id="dsgNet" style="font-size:13px;"></div>' +
    '<div class="dsg-h">' + esc(tr('Or tell Blaze what you want')) + '</div><div class="dsg-ask"><input id="dsgQ" type="text" maxlength="120" placeholder="' + esc(tr('For example: modern blue for a salon')) + '"><button class="btn btn-accent" type="button" id="dsgGo">' + esc(tr('Find it')) + '</button></div>' +
    '<div class="dsg-seg" id="dsgQuick"><button type="button" data-q="modern">' + esc(tr('Modern')) + '</button><button type="button" data-q="simple">' + esc(tr('Simple')) + '</button><button type="button" data-q="elegant">' + esc(tr('Elegant')) + '</button><button type="button" data-q="save ink">' + esc(tr('Saves ink')) + '</button><button type="button" data-q="my logo colours">' + esc(tr('My logo colours')) + '</button></div>' +
    '<div class="dsg-h">' + esc(tr('Colour')) + '</div><div class="dsg-c" id="dsgCol">' + Object.keys(DSG_COLOURS).map(function(k){ return '<button type="button" data-c="' + DSG_COLOURS[k] + '" aria-label="' + esc(tr(k.charAt(0).toUpperCase() + k.slice(1))) + '" style="background:' + DSG_COLOURS[k] + ';"></button>'; }).join('') + '</div>' +
    '<label style="display:flex;align-items:center;gap:10px;margin-top:8px;min-height:48px;"><input type="color" id="dsgHex" style="width:56px;height:44px;padding:3px;"><span>' + esc(tr('Any other colour')) + '</span></label>' +
    '<div class="dsg-h">' + esc(tr('Top of the page')) + '</div>' + dsgSeg('dsgHead', DSG_HEAD_N, '') + '<div class="dsg-h">' + esc(tr('Table')) + '</div>' + dsgSeg('dsgTable', DSG_TABLE_N, '') + '<div class="dsg-h">' + esc(tr('Total')) + '</div>' + dsgSeg('dsgTotal', DSG_TOTAL_N, '') +
    '<div class="dsg-h">' + esc(tr('Closing words on invoices')) + '</div><textarea id="dsgNote" rows="2" maxlength="400"></textarea>' +
    '<div class="dsg-h">' + esc(tr('Your own details')) + '</div><div class="actions"><button class="btn btn-ghost btn-block" type="button" id="dsgBrand">' + esc(tr('Logo, letterhead and business details')) + '</button></div></div></div>' +
    '<div class="dsg-seg" id="dsgOnly"></div><div class="dsg-bar"><button class="btn btn-ghost" type="button" id="dsgOld">' + esc(tr('Put the old one back')) + '</button><button class="btn btn-primary" type="button" id="dsgUse">' + esc(tr('Use this design')) + '</button></div>');
  ov.querySelector('.sheet').classList.add('dsg-wide'); Z.ov = ov; var $ = function(s){ return ov.querySelector(s); };
  function mine(patch){ if(Z.d.id === 'classic' && !patch.head && !patch.table && !patch.total && patch.main) patch = Object.assign({ head:'line', total:'fill' }, patch); Z.d = dsgClean(Object.assign({}, Z.d, patch, 'note' in patch && Object.keys(patch).length === 1 ? {} : { id:'mine', name:tr('My design') })); Z.dirty = true; dsgPaint(); }
  function seg(id, f){ $(id).addEventListener('click', function(e){ var b = e.target.closest('button'); if(b) f(b.getAttribute('data-v')); }); }
  seg('#dsgKind', function(v){ Z.kind = v; if(v === 'invoice') Z.only = false; if(!Z.dirty) Z.d = dsgNow(v); dsgPaint(); });
  seg('#dsgHead', function(v){ mine({ head:v }); }); seg('#dsgTable', function(v){ mine({ table:v }); }); seg('#dsgTotal', function(v){ mine({ total:v }); }); seg('#dsgOnly', function(v){ Z.only = v === 'one'; dsgPaint(true); });
  $('#dsgCol').addEventListener('click', function(e){ var b = e.target.closest('button'); if(b) mine({ main:b.getAttribute('data-c'), accent:dsgOf(pdMix(hexToRgb(b.getAttribute('data-c')), [255, 255, 255], 0.45)) }); });
  $('#dsgHex').addEventListener('change', function(){ mine({ main:this.value, accent:dsgOf(pdMix(hexToRgb(this.value), [255, 255, 255], 0.45)) }); });
  $('#dsgNote').addEventListener('change', function(){ mine({ note:this.value.trim() }); });
  $('#dsgList').addEventListener('click', function(e){ var b = e.target.closest('.dsg-t'), d = b && dsgAll().filter(function(x){ return x.id === b.getAttribute('data-id'); })[0]; if(d){ Z.d = d; Z.dirty = true; dsgSay(''); dsgPaint(); } });
  $('#dsgGroup').addEventListener('click', function(e){ var b = e.target.closest('button'); if(!b) return; Z.group = b.getAttribute('data-g'); ov.querySelectorAll('#dsgGroup button').forEach(function(x){ x.classList.toggle('on', x === b); }); $('#dsgList').scrollLeft = 0; dsgList(); });
  function ask(q){ q = String(q || '').trim(); if(!q){ $('#dsgQ').focus(); return; } dsgBlaze(q, false); }
  $('#dsgGo').addEventListener('click', function(){ ask($('#dsgQ').value); }); $('#dsgQ').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); ask(this.value); } });
  $('#dsgQuick').addEventListener('click', function(e){ var b = e.target.closest('button'); if(b) ask(b.getAttribute('data-q')); });
  $('#dsgUse').addEventListener('click', function(){ if(dsgUse(Z.d, Z.only ? Z.kind : 'all')){ Z.dirty = false; dsgSay(Z.d.name + ': ' + tr('installed and in use. New documents, and old ones you print again, now look like this. No amounts were changed.')); dsgPaint(true); dsgList(); ov.querySelector('.sheet').scrollTop = 0; } });
  $('#dsgOld').addEventListener('click', function(){ if(dsgBack()){ Z.d = dsgNow(Z.kind); Z.dirty = false; dsgSay(tr('Your old design is back.')); dsgPaint(); ov.querySelector('.sheet').scrollTop = 0; } });
  $('#dsgBig').addEventListener('click', function(){ dsgDoc(Z.kind, Z.d).then(function(doc){ if(doc) return saveGeneratedPdf(doc, 'pesa-sample-' + Z.kind + '.pdf'); toast(tr('Couldn’t load the PDF engine, check your connection and try again')); }); });
  $('#dsgBrand').addEventListener('click', function(){ dsgOpenBrand(); });
  dsgPaint(); dsgList(); dsgLoad().then(function(l){ if(_dsg !== Z || !document.contains(ov)) return; $('#dsgNet').textContent = l.length ? '' : tr('Connect to the internet to see more designs from Pesa.'); dsgList(); });
  return ov;
}
function dsgOpenBrand(){ closeModal(); openSettingsSheet(); var g = document.getElementById('stContact'); g = g && g.closest('details'); if(g){ g.open = true; setTimeout(function(){ g.scrollIntoView({ block:'start' }); }, 80); } }
/* shows the choice on the buttons and draws the document again. Only the newest drawing is shown */
function dsgPaint(still){
  var Z = _dsg, ov = Z && Z.ov; if(!ov || !document.contains(ov)) return Promise.resolve(); var $ = function(s){ return ov.querySelector(s); }, d = Z.d;
  [['#dsgKind', Z.kind], ['#dsgHead', d.head], ['#dsgTable', d.table], ['#dsgTotal', d.total]].forEach(function(x){ ov.querySelectorAll(x[0] + ' button').forEach(function(b){ var on = b.getAttribute('data-v') === x[1]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); });
  ov.querySelectorAll('.dsg-t').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-id') === d.id); }); ov.querySelectorAll('#dsgCol button').forEach(function(b){ b.classList.toggle('on', dsgDark(b.getAttribute('data-c')) === d.main); });
  $('#dsgHex').value = d.main.toLowerCase(); if(document.activeElement !== $('#dsgNote')) $('#dsgNote').value = d.note || dsgTpl(d).defaultNote;
  $('#dsgOnly').innerHTML = Z.kind === 'invoice' ? '' : '<button type="button" data-v="all"' + (Z.only ? '' : ' class="on"') + '>' + esc(tr('For all my documents')) + '</button><button type="button" data-v="one"' + (Z.only ? ' class="on"' : '') + '>' + esc(tr({ quote:'Only for quotes', receipt:'Only for receipts', statement:'Only for statements' }[Z.kind])) + '</button>';
  var D = State.settings.docDesign || {}, own = DSG_KINDS.some(function(k){ return D[k]; }), used = JSON.stringify(dsgNow(Z.kind)) === JSON.stringify(dsgClean(d)) && (Z.kind === 'invoice' ? !own : Z.only === !!D[Z.kind]);
  $('#dsgUse').textContent = tr(used ? 'In use' : 'Use this design'); $('#dsgUse').disabled = used; $('#dsgOld').style.display = State.settings.docDesignOld ? '' : 'none';
  if(still) return Promise.resolve();
  var n = ++Z.n; $('#dsgPv').classList.toggle('r', Z.kind === 'receipt');
  return dsgPicture(Z.kind, d, Z.kind === 'receipt' ? 8 : 4).then(function(c){ if(n !== Z.n || !document.contains(ov)) return; var v = $('#dsgPv'); v.innerHTML = ''; if(c) v.appendChild(c); else v.textContent = tr('The preview could not be drawn. You can still carry on.'); }, function(){ if(n === Z.n) $('#dsgPv').textContent = tr('The preview could not be drawn. You can still carry on.'); });
}
/* the list by kind of business, so a long list stays short */
var DSG_GROUPS = [['all', 'All', ''], ['food', 'Food and drink', 'restaurant takeaway bakery cafe coffee bar shebeen food kitchen butchery liquor'], ['shop', 'Shops', 'retail grocery supermarket minimarket electronics cellphone computer hardware fashion boutique store'], ['beauty', 'Beauty and health', 'salon hair beauty nails spa barber clinic medical dental pharmacy gym'], ['trade', 'Building and repairs', 'construction builder plumber electrician welding workshop mechanic garage carpenter furniture'], ['travel', 'Travel and transport', 'lodge guesthouse safari tourism hotel taxi transport courier'], ['office', 'Office and school', 'lawyer accountant consulting office insurance property government tender school creche church'], ['event', 'Events and creative', 'wedding events photo music creative studio flowers jewellery'], ['farm', 'Farm and garden', 'farm agriculture garden nursery'], ['ink', 'Saves ink', 'ink']];
function dsgIn(d, g){ var x = DSG_GROUPS.filter(function(y){ return y[0] === g; })[0]; if(!x || !x[2]) return true; var w = x[2].split(' '); return d.tags.some(function(t){ return w.indexOf(t) > -1; }); }
/* small pictures of every design, one after the other so the page never waits for them */
function dsgList(){
  var Z = _dsg, box = Z && Z.ov && Z.ov.querySelector('#dsgList'); if(!box) return; var g = Z.group || 'all', l = dsgAll().filter(function(d){ return dsgIn(d, g); }), run = Z.run = (Z.run || 0) + 1; Z.pics = Z.pics || {};
  box.innerHTML = l.map(function(d){ return '<button type="button" class="dsg-t' + (d.id === Z.d.id ? ' on' : '') + '" data-id="' + esc(d.id) + '"><i></i>' + esc(DOC_TEMPLATES[d.id] ? tr(d.name) : d.name) + '<small>' + esc(tr(d.id === dsgNow().id ? 'In use' : dsgHave(d.id) ? 'Installed' : 'Tap to try')) + '</small></button>'; }).join('');
  (async function(){ for(var i = 0; i < l.length; i++){ var k = JSON.stringify(l[i]), c = Z.pics[k]; if(!c){ await new Promise(function(r){ setTimeout(r, 15); }); if(Z.run !== run || !document.contains(box)) return; try{ c = Z.pics[k] = await dsgPicture('invoice', l[i], 1.2); }catch(e){} } if(Z.run !== run) return; var b = box.children[i]; if(c && b) b.firstChild.appendChild(c); } })();
}

/* ---- Blaze ---- finds it, downloads it and shows it. save: he was asked in his own bar or page, so he also puts it on; one tap puts the old one back */
async function dsgBlaze(q, save, another){
  var w = typeof q === 'string' ? dsgWish(q) : q, Z = _dsg;
  if(!Z || !Z.ov || !document.contains(Z.ov)){ openDocDesign({ kind:w.kind }); Z = _dsg; } else if(w.kind || save){ Z.kind = w.kind || 'invoice'; Z.only = !!w.kind; }
  dsgSay(tr('Blaze is looking for the right design.'));
  if(!another) _dsgTold = {}; _dsgTold[dsgNow(Z.kind).id] = 1; _dsgTold[Z.d.id] = 1;
  var f = await dsgFind(w, _dsgTold); if(_dsg !== Z || !document.contains(Z.ov)) return null;
  if(!f.d){ _dsgTold = {}; dsgSay(tr('Those were all the designs. Tap one you like, or choose your own colour.')); return null; }
  _dsgTold[f.d.id] = 1; Z.d = f.d; Z.dirty = true; Z.wish = w; if(w.shop.length || !w.any) Z.why = 1;
  var had = dsgHave(f.d.id), did = save ? dsgUse(f.d, Z.only ? Z.kind : w.keep ? 'main' : 'all') : false; if(did) Z.dirty = false;
  var t = f.d.name + ': ' + (did ? tr(had || !f.lib ? 'Blaze put this design on for you.' : 'Blaze downloaded this design, installed it and put it on for you.') + ' ' + tr('No amounts were changed.') : tr('This one fits what you asked. Tap Use this design to keep it.'));
  if(f.nologo) t = tr('You have no logo yet, so I cannot take its colours.') + ' ' + t; if(!f.lib) t += ' ' + tr('Connect to the internet to see more designs from Pesa.');
  if(save && document.getElementById('bzMsg')) try{ var more = tr('Another one'), back = tr('Put the old one back'); agDock(t, null, null, null, [more, back], function(x){ agDockSay(x === back ? 'put my old document design back' : 'another document design'); }); }catch(e){}
  dsgSay(t); var s = Z.ov.querySelector('.sheet'); if(s) s.scrollTop = 0; await dsgPaint(); dsgList(); return f.d;
}
var DSG_DOC_RE = /\b(?:invoices?|quotes?|quotations?|receipts?|slips?|statements?|documents?|papers?|faktuur|fakture|kwotasies?|dokumente?|rechnung(?:en|svorlagen?)?)\b/, DSG_LOOK_RE = /\b(?:templates?|designs?|layouts?|looks?|styles?|themes?|colou?rs?|sjablo(?:on|ne)|ontwerpe?|styl|vorlagen?|kleure?|farben?)\b|vorlage/;
function dsgAsk(text){
  var q = String(text || '').toLowerCase().replace(/[?!.]+$/, '').replace(/^(?:(?:hey|hi|please|blaze|ok(?:ay)?|can you|could you|i want|i need|i would like|give me|get me)[\s,]+)+/, '').trim();
  if(!q || q.length > 160 || /\b(?:poster|price tags?|labels?|dashboard|app|csv|import|customers?|stock|e-?mail|whatsapp|financial|income|bank|vat|slides?|course|website|page)\b/.test(q)) return null;
  var doc = DSG_DOC_RE.test(q), look = DSG_LOOK_RE.test(q), w = dsgWish(q);
  if(!(doc && look) && !(doc && w.any && !/\d/.test(q) && /^(?:make|turn|change|design|style|colou?r|maak|verander)\b.*\b(?:my|our|the|all|every)\b/.test(q) && !/\bfor\s+(?!(?:a|an|my|our|the)\b)[a-z]/.test(q))) return null;
  if(/\b(?:logo|letterhead)\b/.test(q) && !w.logo) return null;
  if(!isManagerOrOwner() || isRestricted()) return { text:'Only the owner or a manager can change the look of the documents.' };
  var go = function(f){ f._paSelf = true; return f; };
  if(/\b(?:old|previous|last|original|undo|go back|put back|terug|zur[uü]ck)\b/.test(q) && !w.cols.length) return State.settings.docDesignOld ? { text:tr('I am putting your old design back.'), open:true, run:go(function(){ dsgBack(); openDocDesign({ kind:w.kind }); dsgSay(tr('Your old design is back.')); }) } : { text:tr('There is no older design to go back to. Here are your designs.'), open:true, run:go(function(){ openDocDesign({ kind:w.kind }); }) };
  if(/\b(?:another|other|different|next|ander)\b/.test(q) && !w.any) return { text:tr('Let me find you another one. You see it on the page, and one tap puts the old one back.'), open:true, run:go(function(){ return dsgBlaze(Object.assign({}, _dsg && _dsg.wish || w, { kind:w.kind || (_dsg && _dsg.wish || w).kind }), true, true); }) };
  if(!w.any && /^(?:show|open|see|list|browse|view|which|what|where|wys|zeig)\b/.test(q)) return { text:tr('Here are the designs for your documents. Tap one to see it on your own invoice.'), open:true, run:go(function(){ openDocDesign({ kind:w.kind }); }) };
  return { text:tr('I am looking for the design that fits, and I put it on your documents. You see it on the page, and one tap puts the old one back.'), open:true, run:go(function(){ return dsgBlaze(w, true); }) };
}
