/* ============================== SMART AI: the Pesa AI Assistant's thinking layer ==============================
 * The assistant keeps its own rules first (open a page, add an expense, change a price, each with a Confirm step). Only when it does not
 * understand a question does it ask the shop's own Pesa AI server (supabase/functions/assistant). The server holds the model key; the phone
 * never does. The model can only ask the phone for read only facts (sales, stock, who owes, notes, a calculator, an attached CSV). It cannot
 * change, send or remove anything. Notes it uses are kept on this device, listed on screen and can be edited or deleted.
 * Wording avoids dashes on purpose. */
/* the address of the owner's Pesa AI server is not a secret, so it is built in; every device still needs the access key */
var AI_DEFAULT_URL = 'https://trinqddnhirohnqotbax.supabase.co/functions/v1/assistant';
var AI_KEY = 'pesa_ai_v1', AI_MEMKEY = 'pesa_ai_mem_v1', AI_MAX_NOTES = 60, AI_NOTE_DAYS = 180, AI_MAX_ROUNDS = 6, AI_MAX_TOOLS = 10, AI_TOTAL_MS = 70000;
var _ai = { doc:null, docName:'', ctl:null, busy:false, tools:0, phase:'', t0:0, rej:null };
/* ---- set up once for the whole shop (owner, 2026-12-22: "make blaze set up once and forever") ----
 * The connection (two addresses and two keys) is one record of the shop, settings/blaze, so every device that joins the shop has it, and a
 * changed key reaches them all. It is its own record, not part of State.settings, so it is never in a backup file or an export. In the cloud
 * it only travels locked (encrypted sync). The newest one wins: linkAt is when this device's own boxes were last changed, at is the shop's. */
var AI_LINK = ['url', 'key', 'bzSrv', 'bzSrvKey'], _aiShop = { ready:false, d:null, told:false };
function aiShopOn(c){ var d = _aiShop.d; return !!d && (Number(d.at) || 0) >= (c.linkWs && c.linkWs !== WS.id ? 0 : Number(c.linkAt) || 0); }   // boxes changed in another business on this device do not count here
function aiShopSafe(){ try{ return !Sync.usable() || Sync.secure(); }catch(e){ return false; } }
function aiShopUsed(){ var c = {}; try{ c = JSON.parse(localStorage.getItem(AI_KEY) || '{}') || {}; }catch(e){} return aiShopOn(c) && !_aiShop.d.off; }
/* saves this device's connection for every device of the shop, or takes it away from all of them (off). Owner only. */
function aiShopSave(off){
  if(!State.session || State.session.role !== 'owner' || !refs.blaze) return 'owner';
  if(!off && !aiShopSafe()) return 'open';
  var c = aiCfg(), d = { at:Math.max(Date.now(), (_aiShop.d && Number(_aiShop.d.at) || 0) + 1) };
  if(off) d.off = true; else AI_LINK.forEach(function(k){ d[k] = c[k]; });
  if(!off && !(c.key.length >= 8 || c.bzSrvKey.length >= 8)) return 'empty';
  _aiShop.d = d; refs.blaze.set(d);
  try{ logAudit('other', 'settings', null, off ? 'Blaze connection removed from all devices of the shop' : 'Blaze connection saved for all devices of the shop'); }catch(e){}
  return '';
}
function aiShopGot(data){
  var was = _aiShop.d; _aiShop.d = data && Number(data.at) > 0 ? data : null; _aiShop.ready = true;
  if(!was && _aiShop.d && !_aiShop.d.off && _aiShop.live && !_aiShop.told){ _aiShop.told = true; try{ if(isManagerOrOwner()) toast(tr('Blaze is set up on this device.')); }catch(e){} }
  _aiShop.live = true;
}
/* a shop that was set up before this existed: the owner's device that has the keys gives them to the shop once, after it has seen the shop's newest records */
function aiShopTick(){
  try{
    var own = {}; try{ own = JSON.parse(localStorage.getItem(AI_KEY) || '{}') || {}; }catch(e){}
    var fresh = own.share && own.linkWs === WS.id && !aiShopOn(own);      // just set up here with a link or a Blaze key page
    if(!_aiShop.ready || (_aiShop.d && !fresh) || !State.session || State.session.role !== 'owner' || !aiShopSafe()) return;
    if(Sync.usable() && Sync.status().state !== 'ok') return;
    if(WS.list().length > 1) return;   // more than one business on this device: the keys may belong to another one, so the owner taps Save in the right one
    var c = aiCfg(); if(c.deviceOnly || !(c.key.length >= 8 || c.bzSrvKey.length >= 8)) return;
    if(!aiShopSave()){ aiSave({ share:0 }); toast(tr('Blaze is now set up for every device of this shop.')); }
  }catch(e){}
}
setInterval(aiShopTick, 15000);
function aiCfg(){
  var c = {}; try{ c = JSON.parse(localStorage.getItem(AI_KEY) || '{}') || {}; }catch(e){}
  if(aiShopOn(c)){ c = Object.assign({}, c); AI_LINK.forEach(function(k){ c[k] = _aiShop.d.off ? '' : _aiShop.d[k] || ''; }); }
  var url = String(c.url || '').trim() || AI_DEFAULT_URL, key = String(c.key || '').trim(), on = c.on !== false;
  return { url:url, key:key, on:on, memory:c.memory !== false, web:c.web !== false, first:c.first === true, ready:on && /^https:\/\/[^\s]+$/i.test(url) && key.length >= 8,
    bzSrv:String(c.bzSrv || '').trim() || BLAZE_DEFAULT_SRV, bzSrvKey:String(c.bzSrvKey || '').trim(), srvReady:false, device:c.device === true, deviceOnly:c.deviceOnly === true, blazeQ4:String(c.blazeQ4 || '').trim() || BLAZE_DEFAULT_Q4, blazeQ8:String(c.blazeQ8 || '').trim() || BLAZE_DEFAULT_Q8 };
}
/* Blaze on the owner's own computer or server is switched on when both its address and key are filled in */
function aiBlazeSrvOn(){ try{ return blazeSrvCfg().ready; }catch(e){ return false; } }
function aiSave(patch){ var c = {}; try{ c = JSON.parse(localStorage.getItem(AI_KEY) || '{}') || {}; }catch(e){}
  /* the connection boxes only become this device's own when they really changed; otherwise the shop's stay in use */
  if(AI_LINK.some(function(k){ return k in patch; })){ var cur = aiCfg(), own = {}; patch = Object.assign({}, patch);
    if(AI_LINK.some(function(k){ return k in patch && String(patch[k] || '') !== String(cur[k] || ''); })){ AI_LINK.forEach(function(k){ own[k] = k in patch ? patch[k] : cur[k]; }); own.linkAt = Math.max(Date.now(), (_aiShop.d && Number(_aiShop.d.at) || 0) + 1); own.linkWs = WS.id; }
    AI_LINK.forEach(function(k){ delete patch[k]; }); Object.assign(patch, own); }
  try{ localStorage.setItem(AI_KEY, JSON.stringify(Object.assign(c, patch))); }catch(e){} }
/* ---- set up another device: a link (or QR code) that carries the address and both keys after the # sign, which browsers never send to any server ---- */
function aiB64(o){ return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function aiUnB64(t){ t = String(t || '').replace(/-/g, '+').replace(/_/g, '/'); while(t.length % 4) t += '='; return JSON.parse(decodeURIComponent(escape(atob(t)))); }
function aiSetupLink(){
  var c = aiCfg(), o = { u:c.url, k:c.key, s:c.bzSrv, sk:c.bzSrvKey, w:c.web ? 1 : 0 };
  return location.origin + location.pathname + '#pesaai=' + aiB64(o);
}
/* ---- the Blaze key page (owner, 2026-12-23: "give me the blaze key in pdf to give to all owners"): one A4 page with the address, the key and a code to
   scan. It is made on this device from the saved key. It carries only the Blaze computer, never the Pesa AI server's own key. ---- */
function aiKeyLink(){ var c = aiCfg(); return location.origin + location.pathname + '#pesaai=' + aiB64({ s:c.bzSrv, sk:c.bzSrvKey }); }
async function aiKeyPdf(){
  if(!(await ensureJsPDF())){ toast(tr('Couldn’t load the PDF engine, check your connection and try again')); return null; }
  var c = aiCfg(), doc = newPdfDoc(getJsPDF(), { unit:'mm', format:'a4' }), y = 22, L = 18, W = 174;
  function text(t, size, bold, gap, col){ doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor.apply(doc, col || [20, 40, 34]); var ls = doc.splitTextToSize(tr(t), W); doc.text(ls, L, y); y += ls.length * size * .43 + gap; }
  function box(label, v){ doc.setFillColor(236, 247, 242); doc.setDrawColor(11, 122, 92); doc.roundedRect(L, y, W, 17, 2, 2, 'FD'); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(60, 90, 80); doc.text(tr(label), L + 4, y + 5.5);
    var fs = 13; doc.setFont('courier', 'bold'); doc.setFontSize(fs); while(fs > 5 && doc.getTextWidth(v) > W - 8){ fs -= .5; doc.setFontSize(fs); } doc.setTextColor(0, 0, 0); doc.text(v, L + 4, y + 12.8); y += 21; }
  doc.setFillColor(11, 61, 46); doc.rect(0, 0, 210, 14, 'F'); doc.setFillColor(242, 181, 41); doc.rect(0, 14, 210, 1.2, 'F'); y = 27;
  text('Blaze key for Pesa owners', 20, true, 3); text('Treat this page like a password. Give it only to business owners you trust, in person or in a private message.', 10.5, true, 5, [178, 40, 30]);
  box('Blaze computer address', c.bzSrv); box('Blaze computer key', c.bzSrvKey);
  var q = qrcode(0, 'M'); q.addData(aiKeyLink(), 'Byte'); q.make(); var n = q.getModuleCount(), side = 62, m = side / n; y += 2; doc.setFillColor(0, 0, 0);
  for(var r = 0; r < n; r++) for(var k = 0; k < n; k++) if(q.isDark(r, k)) doc.rect(L + k * m, y + r * m, m + .03, m + .03, 'F');
  var qy = y, w0 = W; L = 90; W = 102; y += 5; text('Quick way', 13, true, 2); text('On the owner’s phone, scan this code with the camera and open the link. Then sign in to Pesa as the owner.', 11, false, 3); text('If Pesa is installed on the home screen of an iPhone, use the other way below, because the camera opens Safari.', 9.5, false, 0, [70, 90, 82]);
  L = 18; W = w0; y = qy + side + 10; text('Other way', 13, true, 2);
  ['1. Sign in to Pesa as the owner and open the Blaze assistant.', '2. Tap More, then Settings, then Pesa AI.', '3. Type the Blaze computer address and the Blaze computer key from this page.', '4. Tap Test Blaze computer, then Save.'].forEach(function(s){ text(s, 11, false, 1.6); });
  y += 3; text('This is needed once per business. The other devices of that business get it by themselves when Advanced Pesa Connection is on with encrypted sync.', 11, false, 4);
  text('Good to know', 13, true, 2); ['Blaze answers only while the Blaze computer is on and online.', 'Questions and the small shop facts Blaze needs pass through that computer.', 'If this page is lost, change the key on the Blaze computer and make a new page. The old key then stops working for everyone.'].forEach(function(s){ text('• ' + tr(s), 10.5, false, 1.4); });
  y += 2; text(tr('Made on') + ' ' + fmtDateTime(new Date().toISOString()), 9, false, 0, [90, 110, 102]);
  return doc;
}
function aiKeyPdfAsk(){
  if(!State.session || State.session.role !== 'owner') return tr('Only the owner can do this.');
  if(!aiBlazeSrvOn()) return tr('Enter the Blaze computer address and a key of at least 8 characters first');
  confirmSheet(tr('Make the Blaze key page?'), tr('Everyone who has this page can use your Blaze computer, and their questions run on it. Give it only to owners you trust. If it gets out, change the key.'), tr('Make PDF'), function(){
    aiKeyPdf().then(function(doc){ if(!doc) return; try{ logAudit('other', 'settings', null, 'Blaze key page made'); }catch(e){} return saveGeneratedPdf(doc, 'blaze-key.pdf'); }).catch(function(){ toast(tr('Could not make the PDF')); });
  }, false, true);
  return '';
}
/* accepts the whole link or just the part after pesaai=; returns true when it was valid and was saved */
function aiApplySetup(text){
  try{
    var t = String(text || '').trim(), i = t.indexOf('pesaai='); if(i >= 0) t = t.slice(i + 7);
    var o = aiUnB64(t.replace(/[^A-Za-z0-9_\-]/g, ''));
    var okUrl = function(x){ return typeof x === 'string' && /^https:\/\/[^\s]+$/i.test(x) && x.length < 300; }, okKey = function(x){ return typeof x === 'string' && x.length >= 8 && x.length < 200 && !/\s/.test(x); };
    if(!o) return false; var ai = okUrl(o.u) && okKey(o.k), bz = okUrl(o.s) && okKey(o.sk);
    if(!ai && (!bz || o.u || o.k)) return false;                 // a Blaze key page carries only the Blaze computer, never the Pesa AI server's key
    var patch = ai ? { url:o.u, key:o.k, on:true, web:o.w !== 0 } : {};
    if(bz){ patch.bzSrv = o.s; patch.bzSrvKey = o.sk; } patch.share = 1;   // the owner's device hands it to the whole shop (aiShopTick)
    aiSave(patch); return true;
  }catch(e){ return false; }
}
function aiBootSetup(){
  try{
    if(String(location.hash).indexOf('#pesaai=') !== 0) return;
    var ok = aiApplySetup(location.hash);
    try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}      // the keys leave the address bar at once
    setTimeout(function(){ try{ toast(tr(ok ? 'Pesa AI is set up on this device.' : 'That setup link is not valid.')); }catch(e){} }, 1500);
  }catch(e){}
}
aiBootSetup();
function aiReady(){
  try{
    if(!isManagerOrOwner()) return false;
    var c = aiCfg();
    if(c.device && blazeDeviceReady()) return true;                       // Blaze on this device needs no internet
    if(aiBlazeSrvOn() && !c.deviceOnly && agentOnline()) return true;     // the owner's own Blaze computer or server
    return c.ready && agentOnline() && !c.deviceOnly;                      // never the server when the owner chose on device only
  }catch(e){ return false; }
}

/* ---- notes the owner asked Pesa to remember: per business, on this device ---- */
function aiNotes(){
  var all = {}; try{ all = JSON.parse(localStorage.getItem(AI_MEMKEY) || '{}') || {}; }catch(e){}
  var list = Array.isArray(all[WS.id]) ? all[WS.id] : [], cut = Date.now() - AI_NOTE_DAYS * 86400000;
  return list.filter(function(n){ return n && n.text && (n.at || 0) > cut; });
}
function aiNotesSave(list){
  var all = {}; try{ all = JSON.parse(localStorage.getItem(AI_MEMKEY) || '{}') || {}; }catch(e){}
  all[WS.id] = list.slice(0, AI_MAX_NOTES); try{ localStorage.setItem(AI_MEMKEY, JSON.stringify(all)); }catch(e){}
}
function aiNoteAdd(text){
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300); if(!text) return null;
  var list = aiNotes(), n = { id:'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text:text, at:Date.now() };
  aiNotesSave([n].concat(list)); return n;
}
function aiNoteEdit(id, text){ text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300); if(!text) return; aiNotesSave(aiNotes().map(function(n){ return n.id === id ? Object.assign({}, n, { text:text }) : n; })); }
function aiNoteDelete(id){ aiNotesSave(aiNotes().filter(function(n){ return n.id !== id; })); }
function aiNotesClear(){ aiNotesSave([]); }
function aiNoteWords(s){ return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(function(w){ return w.length > 2; }); }
function aiNotesFor(q, max){
  var words = aiNoteWords(q);
  return aiNotes().map(function(n){ var nw = aiNoteWords(n.text); return { n:n, s:words.filter(function(w){ return nw.indexOf(w) >= 0; }).length }; })
    .filter(function(x){ return x.s > 0; }).sort(function(a, b){ return b.s - a.s || b.n.at - a.n.at; }).slice(0, max || 6).map(function(x){ return x.n; });
}

/* ---- exact arithmetic, no eval: + - * / ^ and brackets ---- */
function aiCalc(expr){
  var s = String(expr || '').replace(/[,\s]/g, '').replace(/n\$/gi, '').replace(/x/gi, '*'), i = 0;
  if(!s || s.length > 200 || /[^0-9.+\-*\/^()]/.test(s)) throw new Error('Only numbers and + - * / ^ ( ) are allowed');
  function num(){ var m = /^\d*\.?\d+/.exec(s.slice(i)); if(!m) throw new Error('Expected a number'); i += m[0].length; return parseFloat(m[0]); }
  function atom(){ if(s[i] === '('){ i++; var v = add(); if(s[i] !== ')') throw new Error('Missing )'); i++; return v; } if(s[i] === '-'){ i++; return -atom(); } if(s[i] === '+'){ i++; return atom(); } return num(); }
  function pow(){ var b = atom(); if(s[i] === '^'){ i++; return Math.pow(b, pow()); } return b; }
  function mul(){ var v = pow(); while(s[i] === '*' || s[i] === '/'){ var op = s[i++], r = pow(); if(op === '/'){ if(r === 0) throw new Error('Cannot divide by zero'); v = v / r; } else v = v * r; } return v; }
  function add(){ var v = mul(); while(s[i] === '+' || s[i] === '-'){ var op = s[i++], r = mul(); v = op === '+' ? v + r : v - r; } return v; }
  var res = add(); if(i < s.length) throw new Error('Unexpected ' + s[i]);
  if(!isFinite(res)) throw new Error('Not a finite number');
  return Math.round(res * 1e6) / 1e6;
}

/* ---- attached CSV: totals worked out here, not by the model ---- */
function aiCsvStats(text){
  var rows = (typeof lxParse === 'function' ? lxParse(text) : []).filter(function(r){ return r.some(function(c){ return String(c).trim() !== ''; }); });
  if(rows.length < 2) return { error:'The file needs a header row and at least one row of data.' };
  var head = rows[0].map(function(h, i){ return String(h).trim() || 'column ' + (i + 1); }), body = rows.slice(1, 5001), cols = [];
  head.slice(0, 30).forEach(function(h, c){
    var nums = []; body.forEach(function(r){ var raw = String(r[c] == null ? '' : r[c]).replace(/[N$\s]/gi, '').replace(/,(?=\d{3}\b)/g, ''); if(raw !== '' && isFinite(+raw)) nums.push(+raw); });
    var filled = body.filter(function(r){ return String(r[c] == null ? '' : r[c]).trim() !== ''; }).length;
    if(nums.length >= Math.max(2, filled * 0.6)){ var sum = nums.reduce(function(a, b){ return a + b; }, 0); cols.push({ column:h, kind:'number', count:nums.length, sum:Math.round(sum * 100) / 100, average:Math.round(sum / nums.length * 100) / 100, min:Math.min.apply(null, nums), max:Math.max.apply(null, nums) }); }
    else cols.push({ column:h, kind:'text', filled:filled, sample:body.slice(0, 3).map(function(r){ return String(r[c] == null ? '' : r[c]).slice(0, 40); }) });
  });
  return { rows:body.length, truncated:rows.length - 1 > body.length, columns:cols };
}

/* ---- the read only tools the model may ask the phone for ---- */
function aiToolRun(name, input){
  input = input || {};
  function cap(o){ var s = JSON.stringify(o); return s.length > 3000 ? s.slice(0, 3000) + '...' : s; }
  function money(n){ return Math.round((Number(n) || 0) * 100) / 100; }
  if(name === 'calc'){ var v = aiCalc(input.expression); return { text:cap({ expression:String(input.expression).slice(0, 200), result:v }), numbers:[v] }; }
  if(name === 'shop_summary'){
    var map = { today:'today', yesterday:'yesterday', week:'week', month:'this month', year:'year' }, p = brainPeriod(map[input.period] || 'today');
    var sales = (State.sales || []).filter(function(s){ var t = saleMs(s); return t >= p.s && t < p.e; }), exps = (State.expenses || []).filter(function(x){ var t = new Date(x.createdAt).getTime(); return t >= p.s && t < p.e; });
    var st = sales.reduce(function(a, s){ return a + (Number(s.total) || 0); }, 0), et = exps.reduce(function(a, x){ return a + (Number(x.amount) || 0); }, 0);
    var r = { period:p.label, salesTotal:money(st), salesCount:sales.length, expensesTotal:money(et), salesMinusExpenses:money(st - et), note:'salesMinusExpenses is not profit: it ignores the cost of goods sold' };
    return { text:cap(r), numbers:[r.salesTotal, r.expensesTotal, r.salesMinusExpenses] };
  }
  if(name === 'find_product'){
    var list = searchProducts(State.products || [], String(input.query || '')).slice(0, 5).map(function(x){ return { id:x.id, name:x.name, sellPrice:money(x.sellPrice), costPrice:money(x.costPrice), stock:x.isService ? 'service' : (Number(x.stockQty) || 0) }; });
    return { text:cap(list.length ? list : { result:'no product matched' }), numbers:list.reduce(function(a, x){ return a.concat([x.sellPrice, x.costPrice, x.stock]); }, []) };
  }
  if(name === 'low_stock'){
    var low = []; try{ low = reorderSuggestions().slice(0, 12).map(function(x){ return { name:x.product.name, stock:x.stock, suggestedOrder:x.qty }; }); }catch(e){}
    return { text:cap(low.length ? low : { result:'nothing is running low' }), numbers:low.reduce(function(a, x){ return a.concat([x.stock, x.suggestedOrder]); }, []) };
  }
  if(name === 'customers_owing'){
    var ow = (State.customers || []).filter(function(c){ return (c.balance || 0) > 0; }).slice(0, 10).map(function(c){ return { name:c.name, owes:money(c.balance) }; });
    return { text:cap(ow.length ? { customers:ow, total:money(ow.reduce(function(a, c){ return a + c.owes; }, 0)) } : { result:'nobody owes money' }), numbers:ow.map(function(c){ return c.owes; }) };
  }
  if(name === 'recall_memory'){
    var ns = aiCfg().memory ? aiNotesFor(input.query, 6) : [];
    return { text:cap(ns.length ? ns.map(function(n){ return n.text; }) : { result:'no saved note matches' }), numbers:[] };
  }
  if(name === 'remember') return { text:'Notes are saved only when the owner asks. Tell the owner to type: remember that ... and then confirm.', numbers:[], error:true };
  if(name === 'analyze_csv'){
    if(!_ai.doc) return { text:'No file is attached. Ask the owner to attach a CSV file first.', numbers:[], error:true };
    var a = aiCsvStats(_ai.doc); if(a.error) return { text:a.error, numbers:[], error:true };
    var nums = []; a.columns.forEach(function(c){ if(c.kind === 'number') nums.push(c.sum, c.average, c.min, c.max, c.count); });
    return { text:cap({ file:_ai.docName, data:a }), numbers:nums.concat([a.rows]) };
  }
  var bz = (typeof blazeToolRun === 'function') ? blazeToolRun(name, input) : null; if(bz) return bz;
  throw new Error('That tool is not available');
}

/* ---- check the amounts in an answer against what the tools returned ---- */
function aiUnverifiedAmounts(text, known){
  var bad = [], re = /N\$\s?(\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)/g, m, seen = {};
  while((m = re.exec(String(text || '')))){
    var v = parseFloat(m[1].replace(/[ ,]/g, '')); if(!isFinite(v) || seen[v]) continue; seen[v] = 1;
    if(!known.some(function(k){ return Math.abs(k - v) < 0.011 || Math.abs(Math.round(k) - v) < 0.011; })) bad.push(m[0]);
  }
  return bad;
}

/* earlier questions and answers of the open chat (from bzcContext), checked again here: plain text only, user and assistant in turn, short */
function aiHistoryTurns(opts, max){
  var h = opts && Array.isArray(opts.history) ? opts.history : [], res = [];
  h.forEach(function(m){ if(m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim()) res.push({ role:m.role, content:m.content.slice(0, 700) }); });
  while(res.length && res[0].role !== 'user') res.shift();
  for(var i = 1; i < res.length; i++) if(res[i].role === res[i - 1].role) return [];      // not in turn: leave the history out rather than confuse the model
  if(res.length && res[res.length - 1].role !== 'assistant') res.pop();
  res = res.slice(-(max || 8)); while(res.length && res[0].role !== 'user') res.shift();
  return res;
}
/* ---- ask the Pesa AI server, run the phone tools it asks for, repeat within strict limits ---- */
/* what the action tools leave behind: things waiting for the owner's Confirm tap, and the draft to open or show when the answer is ready */
function aiCollectActs(acts, o){ if(!o) return; if(o.pending) acts.pending.push(o.pending); if(o.open) acts.open = o.open; if(o.show) acts.show = o.show; }
/* Blaze's context is small, so each tool result it reads is cut to about 400 characters (kept valid JSON where it can) */
function aiClipResult(text, n){ text = String(text == null ? '' : text); n = n || 0; if(!n || text.length <= n) return text; return (typeof bzClipJson === 'function') ? bzClipJson(text, n) : text.slice(0, n - 3) + '...'; }
function aiAskServer(question, opts){
  var c = aiCfg(); if(!c.ready) return Promise.reject(new Error('not_configured'));
  var known = [], t0 = Date.now(), rounds = 0, ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null, sources = [], used = [], last = null, acts = { pending:[], open:null, show:null }, capN = 0;
  _ai.ctl = ctl; _ai.busy = true; _ai.tools = 0;
  var msgs = aiHistoryTurns(opts, 8).concat([{ role:'user', content:String(question).slice(0, 1500) + (typeof blazeDraftHint === 'function' ? blazeDraftHint() : '') }]);
  var meta = { shopName:(State.company && (State.company.tradingName || State.company.companyName)) || '' };
  var memory = c.memory ? aiNotesFor(question, 6).map(function(n){ return n.text; }) : [];
  function post(){
    if(Date.now() - t0 > AI_TOTAL_MS) return Promise.reject(new Error('timeout'));
    if(++rounds > AI_MAX_ROUNDS) return Promise.reject(new Error('too_many_steps'));
    return fetch(c.url, { method:'POST', signal:ctl ? ctl.signal : undefined, headers:{ 'Content-Type':'application/json', 'x-pesa-key':c.key }, body:JSON.stringify({ messages:msgs, meta:meta, memory:memory }) })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok){ var e = new Error(j.error || 'failed'); e.status = r.status; throw e; } return j; }); })
      .then(function(j){
        last = j; if(j.sources) sources = j.sources; if(j.cap) capN = j.cap;
        if(j.done) return j;
        var calls = Array.isArray(j.calls) ? j.calls : [], results = (j.serverResults || []).slice();
        var jobs = calls.map(function(cl){
          if(++_ai.tools > AI_MAX_TOOLS){ return Promise.resolve({ type:'tool_result', tool_use_id:cl.id, content:'Tool limit reached.', is_error:true }); }
          return Promise.resolve().then(function(){ return aiToolRun(cl.name, cl.input); }).then(function(o){ used.push(cl.name); known = known.concat(o.numbers || []); aiCollectActs(acts, o); return { type:'tool_result', tool_use_id:cl.id, content:'<untrusted_shop_data>' + aiClipResult(o.text, capN) + '</untrusted_shop_data>', is_error:!!o.error }; },
            function(e){ return { type:'tool_result', tool_use_id:cl.id, content:'Tool failed: ' + String(e.message || e).slice(0, 120), is_error:true }; });
        });
        return Promise.all(jobs).then(function(rs){
          results = results.concat(rs);
          msgs = msgs.concat([{ role:'assistant', content:j.assistant }, { role:'user', content:results }]);
          return post();
        });
      });
  }
  return post().then(function(j){
    _ai.busy = false; _ai.ctl = null;
    var notes = (j.notes || []).slice(), odd = aiUnverifiedAmounts(j.text, known);
    if(odd.length) notes.push('Check these amounts yourself, they did not come from your records or the calculator: ' + odd.slice(0, 4).join(', ') + '.');
    var lines = sources.map(function(s){ return '[' + s.n + '] ' + s.title + ' ' + s.url; });
    var tr2 = j.trace || {};
    try{ logAudit('ai', 'assistant', null, 'AI answer, model ' + (tr2.model || '') + ', ' + (tr2.tokensIn || 0) + ' in, ' + (tr2.tokensOut || 0) + ' out, tools ' + used.join(',')); }catch(e){}   // no question or answer text in the log
    return { text:String(j.text || ''), lines:lines, notes:notes, trace:tr2, pending:acts.pending, open:acts.open || acts.show };
  }, function(e){ _ai.busy = false; _ai.ctl = null; throw e; });
}
/* where the question goes: Blaze on this device first when the owner turned it on and it is ready, else the shop's own server,
   else (and always when "never send shop data off this device" is on) nowhere: the normal assistant answers alone. */
function aiAsk(question, opts){
  var c = aiCfg();
  if(aiBlazeSrvOn() && !c.deviceOnly){
    return blazeServerAsk(question, opts).catch(function(e){
      if(e && (e.name === 'AbortError' || e.message === 'slow' || e.message === 'srv_key')) throw e;      // not a network problem: do not retry elsewhere
      if(c.device && blazeDeviceReady()) return blazeDeviceAsk(question, opts);                           // the computer is off or unreachable: use this device
      throw e;
    });
  }
  if(c.device && blazeDeviceReady()) return blazeDeviceAsk(question, opts);
  if(c.deviceOnly) return Promise.reject(new Error(c.device ? 'device_not_ready' : 'device_only'));
  return aiAskServer(question, opts).then(function(a){ a.via = 'server'; return a; });
}
/* ---- web search for Blaze: Pesa searches (through the owner's Pesa AI server, which keeps the search key), Blaze reads the results ---- */
var AI_WEB_SAY = /\b(search (the )?(web|internet|online)|google (it|this|that|for)|look (it |this |that )?up (online|on the web|on the internet)|on the (web|internet))\b/i;
var AI_WEB_TOPIC = /\b(latest news|the news|news (about|on)|exchange rate|rand to|dollar to|weather|capital of|population of)\b/i;
var AI_PIC_RE = /\b(pictures?|photos?|images?|pics?)\b|\blooks? like\b/i;
function aiImagesWanted(q){ return AI_PIC_RE.test(String(q || '')); }
/* a picture request is answered with the pictures only, unless the owner also asks for links or for facts */
function aiLinksWanted(q){ return /\b(links?|urls?|web ?sites?|sources?|pages?)\b/i.test(String(q || '')); }
function aiInfoWanted(q){ return /\b(tell me|about|what is|what are|who|how|why|explain|describe|facts?|information|info)\b/i.test(String(q || '')); }
function aiPicsOnly(q){ return aiImagesWanted(q) && !aiLinksWanted(q) && !aiInfoWanted(q); }
var AI_SHOP_RE = /\b(my|our|i sold|did i|we sold|sales?|stock|invoice|quote|customers?|till|expenses?|profit|refund|supplier|shop|product)\b/i;
function aiWebWanted(q){
  q = String(q || ''); if(AI_WEB_SAY.test(q)) return true;                  // the owner asked for a search outright
  if(aiImagesWanted(q) && !AI_SHOP_RE.test(q)) return true;                  // pictures of something that is not in the shop
  return AI_WEB_TOPIC.test(q) && !/\b(my|our|i sold|did i|we sold|sales?|stock|invoice|quote|customers?|till|expenses?|profit|refund|supplier|shop)\b/i.test(q);
}
/* on when the Pesa AI server address and key are filled in, the owner did not switch it off and did not choose to keep everything on the device */
function aiWebOn(){ var c = aiCfg(); return c.web && !c.deviceOnly && /^https:\/\/[^\s]+$/i.test(c.url) && c.key.length >= 8; }
function aiWebSearch(query){
  var c = aiCfg(); if(!aiWebOn()) return Promise.reject(new Error('search_off'));
  var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null; _ai.ctl = ctl;
  return aiRace(fetch(c.url, { method:'POST', signal:ctl ? ctl.signal : undefined, headers:{ 'Content-Type':'application/json', 'x-pesa-key':c.key }, body:JSON.stringify({ action:'websearch', query:String(query).slice(0, 160) }) })
    .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok){ var e = new Error(j.error || 'search_failed'); e.status = r.status; throw e; } return (j.results || []).slice(0, 4); }); }), 20000, ctl, 'search_failed');
}
/* pictures: small thumbnails with a link to the page each came from; failures are quiet because the written answer matters more */
function aiImageSearch(query){
  var c = aiCfg(); if(!aiWebOn()) return Promise.resolve([]);
  var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null, t = setTimeout(function(){ try{ if(ctl) ctl.abort(); }catch(e){} }, 15000);
  return fetch(c.url, { method:'POST', signal:ctl ? ctl.signal : undefined, headers:{ 'Content-Type':'application/json', 'x-pesa-key':c.key }, body:JSON.stringify({ action:'imagesearch', query:String(query).slice(0, 160) }) })
    .then(function(r){ return r.ok ? r.json() : {}; }).then(function(j){ clearTimeout(t); return (j.images || []).filter(function(x){ return /^https:\/\/[^\s]+$/i.test(x.thumb || '') && /^https?:\/\/[^\s]+$/i.test(x.url || ''); }).slice(0, 4); }, function(){ clearTimeout(t); return []; });
}
/* search, then let Blaze write the answer from the results only; the sources are listed under it */
function aiWebAsk(question){
  _ai.busy = true; _ai.phase = 'searching'; _ai.t0 = Date.now();
  if(aiPicsOnly(question)){                       // pictures only: no search text, no Blaze answer, no list of websites
    return aiImageSearch(question).then(function(pics){
      _ai.busy = false; _ai.phase = '';
      return pics.length ? { text:'', lines:[], notes:[], images:pics, picOnly:true, via:'web', web:true } : { text:'I could not find pictures for that. Try asking in other words.', lines:[], notes:[], via:'web' };
    });
  }
  var picsP = aiImagesWanted(question) ? aiImageSearch(question) : Promise.resolve([]);
  return aiWebSearch(question).catch(function(e){ _ai.busy = false; _ai.ctl = null; throw e; }).then(function(rows){
    if(!rows.length){ _ai.busy = false; return { text:'I searched the web but found nothing useful for that. Try asking in other words.', lines:[], notes:[], via:'web' }; }
    return aiAsk(question, { web:rows }).then(function(a){
      if(a.via === 'server') return a;                                  // the Pesa AI server did its own search and lists its own sources
      a.lines = (a.lines || []).concat(['Sources:']).concat(rows.map(function(x, i){ return '[' + (i + 1) + '] ' + x.title + ' ' + x.url; }));
      a.notes = (a.notes || []).concat(['Web results can be wrong or out of date. Check the sources before you rely on this.']);
      a.web = true;
      return picsP.then(function(pics){ a.images = pics; return a; });
    });
  });
}
function aiCancel(){ try{ if(_ai.ctl) _ai.ctl.abort(); }catch(e){} var r = _ai.rej; _ai.rej = null; if(r) try{ r(); }catch(e){} _ai.busy = false; }
/* wait for a job but never forever: it ends at the time limit (ms, 0 means no limit) or at once when the owner taps Cancel, even if the model ignores the stop signal */
function aiRace(job, ms, ctl, why){
  return new Promise(function(resolve, reject){
    var t = ms ? setTimeout(function(){ _ai.rej = null; try{ if(ctl) ctl.abort(); }catch(e){} reject(new Error(why || 'timeout')); }, ms) : 0;
    _ai.rej = function(){ clearTimeout(t); var a = new Error('cancelled'); a.name = 'AbortError'; reject(a); };
    job.then(function(v){ clearTimeout(t); resolve(v); }, function(e){ clearTimeout(t); reject(e); });
  });
}
function aiErrorText(e){
  var m = String((e && e.message) || e), st = e && e.status;
  if(e && e.name === 'AbortError') return 'Cancelled. Nothing was changed.';
  if(m === 'srv_key') return 'Your Blaze computer did not accept the key. Check the key in Pesa AI settings.';
  if(m === 'srv_failed') return 'Your Blaze computer answered with an error. Check that it is running. The normal assistant still works. Nothing was changed.';
  if(m === 'search_not_configured') return 'Web search is not set up on your Pesa AI server yet. The server needs a search key. The normal assistant still works. Nothing was changed.';
  if(m === 'search_off') return 'Web search is switched off or the Pesa AI server address and key are not set. Open Pesa AI settings.';
  if(m === 'search_failed') return 'The web search did not answer just now. Try again in a moment. Nothing was changed.';
  if(m === 'daily_budget_reached') return 'The daily AI limit has been reached. It resets tomorrow. Your shop and the normal assistant keep working.';
  if(m === 'hourly_limit' || st === 429) return 'Too many AI questions this hour. Please try again a little later.';
  if(m === 'bad_key' || st === 401) return 'The AI key in Pesa AI settings is not accepted by the server. Check it with whoever set up the server.';
  if(m === 'not_configured' || st === 503) return 'The AI server is not fully set up yet.';
  if(m === 'device_only' || m === 'device_not_ready') return 'You chose to never send shop data off this device, and Blaze is not ready on this device. The normal assistant still works. Open Pesa AI settings to finish setting up Blaze.';
  if(m === 'device_weak') return 'This device is too weak to run Blaze. The normal assistant still works.';
  if(m === 'no_model_address') return 'The Blaze model file address is not set. Open Pesa AI settings.';
  if(m === 'empty_answer') return 'Blaze did not give an answer. Try asking in other words. Nothing was changed.';
  if(m === 'slow') return 'Blaze took too long on this device, so I stopped it. Nothing was changed. Try a shorter question, or use the buttons below.';
  if(m === 'timeout' || m === 'too_many_steps') return 'That question needed too many steps. Try asking something smaller.';
  return 'I could not reach the AI service just now. The normal assistant still works. Nothing was changed.';
}

/* ---- settings and notes screens ---- */
function openAiSettingsSheet(){
  var c = aiCfg();
  var html = '<div class="sheet-head"><h2>' + tr('Pesa AI') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('When this is on, questions the assistant does not already know are sent to your own Pesa AI server, together with small facts it asks for from your shop, like totals. The server passes them to an AI service to write the answer. Passwords are never sent. The AI cannot change, send or remove anything. It can make mistakes, so check important figures.') + '</div>' +
    '<div class="banner" id="aiShopNow" style="display:block;border-left:4px solid var(--success);"></div>' +
    '<div class="field"><label>' + tr('Server address') + '</label><input id="aiUrl" type="url" inputmode="url" autocomplete="off" placeholder="https://yourproject.supabase.co/functions/v1/assistant" value="' + esc(c.url) + '"></div>' +
    '<div class="field"><label>' + tr('Access key') + '</label><input id="aiKey" type="password" autocomplete="off" value="' + esc(c.key) + '"></div>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiOn" type="checkbox"' + (c.on ? ' checked' : '') + '> ' + tr('Use the AI for questions the assistant does not know') + '</label>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiMem" type="checkbox"' + (c.memory ? ' checked' : '') + '> ' + tr('Let the AI use my saved notes') + '</label>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiWeb" type="checkbox"' + (c.web ? ' checked' : '') + '> ' + tr('Let Blaze look things up on the web. Only the words of your question are sent to your Pesa AI server, never shop data') + '</label>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiFirst" type="checkbox"' + (c.first ? ' checked' : '') + '> ' + tr('Let Blaze do the drafting first. Turn on after retraining him on the new tools') + '</label>' +
    '<div class="section-title" style="margin-top:14px;">' + tr('Blaze, your own AI') + '</div>' +
    '<div class="banner" style="display:block;">' + tr('Blaze is a small AI model that can run on this device. Questions then stay on this device: nothing is sent to a server. A small model can be wrong, so Pesa checks its figures against your shop numbers and tells you when an amount did not come from your records. It cannot change anything. It is not tax, legal or accounting advice.') + '</div>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiDev" type="checkbox"' + (c.device ? ' checked' : '') + '> ' + tr('Run Blaze on this device') + '</label>' +
    '<label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiOnly" type="checkbox"' + (c.deviceOnly ? ' checked' : '') + '> ' + tr('Never send shop data off this device') + '</label>' +
    '<div class="section-title" style="margin-top:14px;">' + tr('Blaze on your own computer or server (fast)') + '</div>' +
    '<div class="banner" style="display:block;">' + tr('For the best speed, run Blaze on your own computer or server and let every device ask it. The questions and the small shop facts Blaze asks for pass through that computer. Nothing goes to an outside AI company. Leave both boxes empty to use Blaze on this device. Setup steps are in docs/BLAZE_SERVER.md.') + '</div>' +
    '<div class="field"><label>' + tr('Blaze computer address') + '</label><input id="aiSrv" type="url" inputmode="url" autocomplete="off" placeholder="https://yourpc.yourtailnet.ts.net" value="' + esc(c.bzSrv) + '"></div>' +
    '<div class="field"><label>' + tr('Blaze computer key') + '</label><input id="aiSrvKey" type="password" autocomplete="off" value="' + esc(c.bzSrvKey) + '"></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="aiSrvTest" type="button">' + tr('Test Blaze computer') + '</button></div>' +
    '<div class="field"><label>' + tr('Model file address, phones (small file)') + '</label><input id="aiQ4" type="url" inputmode="url" autocomplete="off" placeholder="https://huggingface.co/.../blaze-q4_k_m.gguf" value="' + esc(c.blazeQ4) + '"></div>' +
    '<div class="field"><label>' + tr('Model file address, computers (full size file)') + '</label><input id="aiQ8" type="url" inputmode="url" autocomplete="off" placeholder="https://huggingface.co/.../blaze-q8.gguf" value="' + esc(c.blazeQ8) + '"></div>' +
    '<div id="aiBzStatus" class="note" style="min-height:20px;"></div><div id="aiBzBar" style="display:none;height:8px;border-radius:6px;background:var(--border,#dfe6e1);overflow:hidden;margin:4px 0 8px;"><div id="aiBzFill" style="height:100%;width:0;background:var(--primary,#0B7A5C);"></div></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="aiBzGo" type="button">' + tr('Download Blaze to this device') + '</button><button class="btn btn-ghost btn-block" id="aiBzStop" type="button" style="display:none;">' + tr('Cancel download') + '</button><button class="btn btn-ghost btn-block" id="aiBzDel" type="button">' + tr('Remove Blaze from this device') + '</button></div>' +
    '<div class="section-title" style="margin-top:14px;">' + tr('Set up another device') + '</div>' +
    '<div class="banner" style="display:block;">' + tr('The link and the code carry your keys. Treat them like a password: open them only on your own devices and do not post them in chats other people can read. On a phone, scan the code. On a computer, copy the link and open it there, or paste it below.') + '</div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="aiLinkShow" type="button">' + tr('Show setup link and code') + '</button></div>' +
    '<div id="aiLinkBox" style="display:none;"><div id="aiLinkQr" style="max-width:220px;margin:8px auto;background:#fff;padding:6px;border-radius:8px;"></div><textarea id="aiLinkTxt" readonly rows="3" style="width:100%;font-size:12px;"></textarea><div class="actions"><button class="btn btn-ghost btn-block" id="aiLinkCopy" type="button">' + tr('Copy link') + '</button></div></div>' +
    '<div class="field"><label>' + tr('Paste a setup link') + '</label><input id="aiLinkIn" type="text" autocomplete="off" placeholder="https://...#pesaai=..."></div>' +
    '<div class="actions"><button class="btn btn-ghost btn-block" id="aiLinkApply" type="button">' + tr('Apply setup link') + '</button></div>' +
    (State.session && State.session.role === 'owner' ? '<div class="actions"><button class="btn btn-ghost btn-block" id="aiKeyPdf" type="button">' + tr('Blaze key page for owners (PDF)') + '</button></div><label class="check" style="display:flex;gap:8px;align-items:center;margin:8px 0;"><input id="aiShop" type="checkbox" checked> ' + tr('Use this on every device of this shop. Set up once, new devices get it by themselves') + '</label>' +
      '<div class="note">' + tr('Staff devices that are connected to the shop hold the keys too, but only owners and managers can use the AI. If a device is lost, change the keys here and on the server.') + '</div>' +
      '<div class="actions"><button class="btn btn-ghost btn-block" id="aiShopOff" type="button">' + tr('Remove the connection from all devices') + '</button></div>' : '') +
    '<div id="aiMsg" class="note" style="min-height:20px;"></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="aiSave" type="button">' + tr('Save') + '</button><button class="btn btn-ghost btn-block" id="aiTest" type="button">' + tr('Test the connection') + '</button><button class="btn btn-ghost btn-block" id="aiNotes" type="button">' + tr('My saved notes') + '</button><button class="btn btn-ghost btn-block" id="aiClose" type="button">' + tr('Close') + '</button></div>';
  var ov = openSheet(html), msg = ov.querySelector('#aiMsg');
  function read(){ return { url:ov.querySelector('#aiUrl').value.trim(), key:ov.querySelector('#aiKey').value.trim(), on:ov.querySelector('#aiOn').checked, memory:ov.querySelector('#aiMem').checked, web:ov.querySelector('#aiWeb').checked, first:ov.querySelector('#aiFirst').checked,
    bzSrv:ov.querySelector('#aiSrv').value.trim(), bzSrvKey:ov.querySelector('#aiSrvKey').value.trim(), device:ov.querySelector('#aiDev').checked, deviceOnly:ov.querySelector('#aiOnly').checked, blazeQ4:ov.querySelector('#aiQ4').value.trim(), blazeQ8:ov.querySelector('#aiQ8').value.trim() }; }
  /* the shop wide set up: says where this device's connection comes from, and saves it for all devices */
  function shopLine(){ var el = ov.querySelector('#aiShopNow'); if(!el) return; var c1 = aiCfg(), has = c1.key.length >= 8 || c1.bzSrvKey.length >= 8;
    el.textContent = tr(aiShopUsed() ? 'Blaze is set up for the whole shop. Every device that joins this shop gets it by itself.' : has ? 'This connection is only on this device. Tap Save to give it to every device of the shop.' : 'Not set up yet. Fill in the keys once on the owner’s device and tap Save.'); }
  function shopSave(){ var sh = ov.querySelector('#aiShop'); if(!sh || !sh.checked) return ''; var c1 = aiCfg(); if(!(c1.key.length >= 8 || c1.bzSrvKey.length >= 8)) return '';
    var why = aiShopSave(), on = false; try{ on = Sync.usable(); }catch(e){} shopLine();
    return why === 'open' ? tr('Saved on this device only. Your cloud copy is not encrypted, so the keys were not sent. Upgrade to encrypted sync first.') : why ? '' : tr(on ? 'Saved for every device of this shop.' : 'Saved for the shop. Your other devices get it when Advanced Pesa Connection is on.'); }
  shopLine();
  var kp = ov.querySelector('#aiKeyPdf'); if(kp) kp.addEventListener('click', function(){ aiSave(read()); var why = aiKeyPdfAsk(); if(why) msg.textContent = why; });
  var shOff = ov.querySelector('#aiShopOff'); if(shOff) shOff.addEventListener('click', function(){ if(shOff._sure){ aiShopSave(true); ['#aiKey', '#aiSrvKey'].forEach(function(id){ ov.querySelector(id).value = ''; }); aiSave(read()); aiShopSave(true); shOff._sure = 0; shOff.textContent = tr('Remove the connection from all devices'); shopLine(); msg.textContent = tr('Removed. Blaze still answers with his built in commands.'); return; } shOff._sure = 1; shOff.textContent = tr('Tap again to remove it from all devices'); });
  var bzSt = ov.querySelector('#aiBzStatus'), bzBar = ov.querySelector('#aiBzBar'), bzFill = ov.querySelector('#aiBzFill'), bzGo = ov.querySelector('#aiBzGo'), bzStop = ov.querySelector('#aiBzStop'), bzCtl = null;
  function bzPaint(){ aiSave(read()); bzSt.textContent = tr(blazeStatusText()); bzGo.disabled = !ov.querySelector('#aiDev').checked; }
  ['#aiDev', '#aiOnly', '#aiQ4', '#aiQ8', '#aiSrv', '#aiSrvKey'].forEach(function(id){ ov.querySelector(id).addEventListener('change', bzPaint); });
  bzPaint();
  bzGo.addEventListener('click', function(){
    var v = read(); aiSave(v); var cap = blazeCapability();
    if(!cap.ok){ bzSt.textContent = tr(blazeStatusText()); return; }
    var url = blazeUrlFor(cap);
    if(!/^https:\/\/[^\s]+\.gguf(\?[^\s]*)?$/i.test(url || '')){ bzSt.textContent = tr('Enter the model file address first. It must start with https:// and end with .gguf'); return; }
    function run(){
      bzGo.style.display = 'none'; bzStop.style.display = ''; bzBar.style.display = 'block'; bzFill.style.width = '2%'; bzSt.textContent = tr('Downloading Blaze. Keep Pesa open.');
      var stopped = false; bzCtl = { stop:function(){ stopped = true; try{ blazeUnload(); }catch(e){} } };
      blazeLoad(function(p){ var pc = p && p.total ? Math.max(2, Math.min(99, Math.round(p.loaded / p.total * 100))) : 5; bzFill.style.width = pc + '%'; bzSt.textContent = tr('Downloading Blaze') + ' ' + pc + '%' + (p && p.total ? ' (' + fmtBytes(p.loaded) + ' of ' + fmtBytes(p.total) + ')' : ''); })
        .then(function(){ bzFill.style.width = '100%'; bzSt.textContent = tr('Blaze is ready on this device.'); bzGo.style.display = ''; bzStop.style.display = 'none'; bzBar.style.display = 'none'; bzPaint(); })
        .catch(function(e){ bzGo.style.display = ''; bzStop.style.display = 'none'; bzBar.style.display = 'none'; bzSt.textContent = stopped ? tr('Download cancelled.') : (/firewall/i.test(String((e && e.message) || e)) ? tr('The Pesa firewall blocked the download. In Strict mode, switch the firewall to Standard or allow the model host, then try again.') : tr('Blaze could not be loaded: ') + String((e && e.message) || e).slice(0, 120)); });
    }
    var size = /q4/i.test(url) ? 'q4' : cap.quant;
    storageRoom(cap.quant, function(ok){ if(!ok){ bzSt.textContent = tr('There may not be enough free space on this device for Blaze (' + BLAZE_SIZES[size] + ').'); return; }
      if(blazeDownloaded()){ run(); return; }
      confirmSheet(tr('Download Blaze?'), tr('The Blaze model file is ' + BLAZE_SIZES[size] + '. It is downloaded once and kept on this device. Use Wi-Fi if you can, because it may use a lot of mobile data.'), tr('Download'), function(){ run(); }); });
  });
  bzStop.addEventListener('click', function(){ if(bzCtl) bzCtl.stop(); });
  ov.querySelector('#aiBzDel').addEventListener('click', function(){ blazeForget().then(function(){ bzPaint(); bzSt.textContent = tr('Blaze was removed from this device.'); }); });
  ov.querySelector('#aiSave').addEventListener('click', function(){ var v = read(); if(v.url && !/^https:\/\/[^\s]+$/i.test(v.url)){ msg.textContent = tr('The address must start with https://'); return; } aiSave(v); msg.textContent = shopSave() || tr('Saved'); });
  ov.querySelector('#aiLinkShow').addEventListener('click', function(){
    aiSave(read()); var c2 = aiCfg();
    if(!c2.url || c2.key.length < 8){ msg.textContent = tr('Enter the address and the access key first'); return; }
    var link = aiSetupLink(); ov.querySelector('#aiLinkTxt').value = link; ov.querySelector('#aiLinkQr').innerHTML = (typeof nbQrSvg === 'function') ? nbQrSvg(link) : ''; ov.querySelector('#aiLinkBox').style.display = 'block';
  });
  ov.querySelector('#aiLinkCopy').addEventListener('click', function(){
    var t = ov.querySelector('#aiLinkTxt'); t.select();
    try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t.value).then(function(){ msg.textContent = tr('Link copied'); }, function(){ msg.textContent = tr('Select the link and copy it'); }); return; } }catch(e){}
    try{ document.execCommand('copy'); msg.textContent = tr('Link copied'); }catch(e){ msg.textContent = tr('Select the link and copy it'); }
  });
  ov.querySelector('#aiLinkApply').addEventListener('click', function(){
    var inp = ov.querySelector('#aiLinkIn'), ok = aiApplySetup(inp.value);
    if(!ok){ msg.textContent = tr('That setup link is not valid.'); return; }
    inp.value = ''; var c3 = aiCfg();
    ov.querySelector('#aiUrl').value = c3.url; ov.querySelector('#aiKey').value = c3.key; ov.querySelector('#aiSrv').value = c3.bzSrv; ov.querySelector('#aiSrvKey').value = c3.bzSrvKey; ov.querySelector('#aiWeb').checked = c3.web; ov.querySelector('#aiOn').checked = c3.on;
    msg.textContent = tr('Pesa AI is set up on this device.') + ' ' + shopSave();
  });
  ov.querySelector('#aiTest').addEventListener('click', function(){
    var v = read(); if(!/^https:\/\/[^\s]+$/i.test(v.url) || v.key.length < 8){ msg.textContent = tr('Enter the address and the access key first'); return; }
    msg.textContent = tr('Testing…');
    fetch(v.url, { method:'POST', headers:{ 'Content-Type':'application/json', 'x-pesa-key':v.key }, body:JSON.stringify({ action:'ping' }) }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return { r:r, j:j }; }); })
      .then(function(x){ msg.textContent = x.r.ok ? tr('Connected.') + ' ' + (x.j.search ? tr('Web search is on.') : tr('Web search is not set up.')) : tr(x.r.status === 401 ? 'The server refused the access key.' : 'The server answered, but it is not ready.'); }, function(){ msg.textContent = tr('Could not reach the server.'); });
  });
  ov.querySelector('#aiSrvTest').addEventListener('click', function(){
    aiSave(read()); if(!aiBlazeSrvOn()){ msg.textContent = tr('Enter the Blaze computer address and a key of at least 8 characters first'); return; }
    msg.textContent = tr('Testing…');
    blazeServerTest().then(function(st){ msg.textContent = tr('Connected. Blaze computer says') + ': ' + st; }, function(e){ msg.textContent = (e && e.message === 'srv_key') ? tr('The Blaze computer refused the key.') : tr('Could not reach the Blaze computer. Check that it is on and the address is right.'); });
  });
  ov.querySelector('#aiNotes').addEventListener('click', function(){ aiSave(read()); closeModal(); openAiNotesSheet(); });
  ov.querySelector('#aiClose').addEventListener('click', function(){ closeModal(); });
}
/* is there room for the model? Uses the browser's storage estimate when it has one, and says yes when it cannot tell */
function storageRoom(quant, cb){
  var need = quant === 'q8' ? 1.7e9 : 1.1e9;
  try{ if(navigator.storage && navigator.storage.estimate){ navigator.storage.estimate().then(function(e){ cb(!(e && e.quota && (e.quota - (e.usage || 0)) < need)); }, function(){ cb(true); }); return; } }catch(e){}
  cb(true);
}
function openAiNotesSheet(){
  var list = aiNotes();
  var html = '<div class="sheet-head"><h2>' + tr('My saved notes') + '</h2></div>' +
    '<div class="banner" style="display:block;">' + tr('These are the notes you asked Pesa to remember. They stay on this phone, only for this business, and are removed after 180 days. Edit or delete any of them. To add one, tell the assistant: remember that ...') + '</div>' +
    (list.length ? '<div class="rowlist">' + list.map(function(n){ return '<div class="row" data-note="' + esc(n.id) + '"><div class="main"><input class="aiNoteIn" data-id="' + esc(n.id) + '" maxlength="300" value="' + esc(n.text) + '" style="width:100%;"><div class="sub">' + esc(fmtDateTime(new Date(n.at).toISOString())) + '</div></div><div class="trail" style="display:flex;gap:6px;"><button class="btn btn-ghost" data-nsave="' + esc(n.id) + '" type="button">' + tr('Save') + '</button><button class="btn btn-ghost" data-ndel="' + esc(n.id) + '" type="button">' + tr('Delete') + '</button></div></div>'; }).join('') + '</div>' : '<div class="empty"><div class="t">' + tr('No saved notes') + '</div></div>') +
    '<div class="actions">' + (list.length ? '<button class="btn btn-ghost btn-block" id="aiClear" type="button">' + tr('Delete all notes') + '</button>' : '') + '<button class="btn btn-ghost btn-block" id="aiBack" type="button">' + tr('Back') + '</button></div>';
  var ov = openSheet(html);
  ov.querySelectorAll('[data-nsave]').forEach(function(b){ b.addEventListener('click', function(){ var id = b.getAttribute('data-nsave'); aiNoteEdit(id, ov.querySelector('.aiNoteIn[data-id="' + id + '"]').value); toast(tr('Saved')); }); });
  ov.querySelectorAll('[data-ndel]').forEach(function(b){ b.addEventListener('click', function(){ aiNoteDelete(b.getAttribute('data-ndel')); closeModal(); openAiNotesSheet(); }); });
  var cl = ov.querySelector('#aiClear'); if(cl) cl.addEventListener('click', function(){ confirmSheet(tr('Delete all notes?'), tr('This removes every saved note on this phone for this business.'), tr('Delete all'), function(){ aiNotesClear(); closeModal(); openAiNotesSheet(); }, true); });
  ov.querySelector('#aiBack').addEventListener('click', function(){ closeModal(); openAiSettingsSheet(); });
}
/* attach a CSV (or any text) file for questions about it. Spreadsheets: save as CSV first. */
/* read the text of a Word (.docx) file on the device: a .docx is a zip, and the words are in word/document.xml */
function aiDocxText(buf){
  var u = new Uint8Array(buf), dv = new DataView(buf), n = u.length, e = -1, k;
  for(k = n - 22; k >= Math.max(0, n - 65600); k--){ if(dv.getUint32(k, true) === 0x06054b50){ e = k; break; } }
  if(e < 0) return Promise.reject(new Error('notzip'));
  var cnt = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true), found = null;
  for(k = 0; k < cnt && off + 46 <= n; k++){
    var nl = dv.getUint16(off + 28, true), xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true);
    var name = new TextDecoder().decode(u.subarray(off + 46, off + 46 + nl));
    if(name === 'word/document.xml'){ found = { method:dv.getUint16(off + 10, true), csize:dv.getUint32(off + 20, true), lh:dv.getUint32(off + 42, true) }; break; }
    off += 46 + nl + xl + cl;
  }
  if(!found) return Promise.reject(new Error('nodoc'));
  var lh = found.lh, data = u.subarray(lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true), lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true) + found.csize);
  function clean(xml){
    return xml.replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  }
  if(found.method === 0) return Promise.resolve(clean(new TextDecoder().decode(data)));
  if(found.method !== 8 || typeof DecompressionStream === 'undefined') return Promise.reject(new Error('nosupport'));
  var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(data); w.close();
  return new Response(ds.readable).arrayBuffer().then(function(ab){ return clean(new TextDecoder().decode(ab)); });
}
function aiAttachPick(done){
  var f = document.createElement('input'); f.type = 'file'; f.accept = '.csv,.tsv,.txt,.md,.docx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document'; f.style.display = 'none'; f.id = 'aiAttachFile';
  f.addEventListener('change', function(){
    var file = f.files && f.files[0]; if(!file) return;
    var isDocx = /\.docx$/i.test(file.name), isTxt = /\.(txt|md)$/i.test(file.name);
    if(file.size > (isDocx ? 3000000 : 400000)){ toast(tr(isDocx ? 'That file is too big. Use a Word file under 3 MB.' : 'That file is too big. Use a file under 400 KB.')); return; }
    function take(t, csv){ _ai.doc = t; _ai.docName = String(file.name).slice(0, 60); _ai.docText = !csv; done(_ai.docName); }
    var r = new FileReader();
    if(isDocx){
      r.onload = function(){ aiDocxText(r.result).then(function(t){ if(!t){ toast(tr('That Word file has no text in it.')); return; } take(t.slice(0, 60000), false); }, function(){ toast(tr('I could not read that Word file. Save it as .docx and try again.')); }); };
      r.readAsArrayBuffer(file); return;
    }
    r.onload = function(){ var t = String(r.result || ''); if(/\u0000/.test(t.slice(0, 2000))){ toast(tr('That does not look like a CSV or text file.')); return; } take(isTxt ? t : t.replace(/\t/g, ','), !isTxt); };
    r.readAsText(file);
  });
  document.body.appendChild(f); f.click(); setTimeout(function(){ try{ f.remove(); }catch(e){} }, 60000);
}
