/* Oshiwambo and English word book (owner, 2026-12-27: "a native Oshiwambo book, translate from and to English, embedded into Pesa").
   No translation service supports Oshindonga or Oshikwanyama (checked 2026-12-27), and printed dictionaries are copyright, so Pesa keeps its own
   word list, offline, on this device:
   - the Oshindonga words already in Pesa's screens (LANGS.osh), shown as Not checked,
   - words a native speaker fills in on the word file (English, Oshindonga, Oshikwanyama, Checked by) and the owner imports,
   - words the owner or a manager adds or corrects by hand.
   A word is only marked Checked when a named speaker checked it. Blaze can try a full sentence, always labelled as an AI guess.
   Spec wbook_t. */
var WB_KEY = 'pesa_wordbook_v1';
var WB_DIAL = { ndo:'Oshindonga', kua:'Oshikwanyama' };
/* English shop words for the speaker file: only the English is written here; a speaker fills in the Oshiwambo */
var WB_SHOP_EN = [
  'Good morning','Good afternoon','Good evening','Welcome','Thank you','Please','Sorry','Goodbye','Yes','No','How are you?','I am fine',
  'Shop','Customer','Cashier','Owner','Price','How much is it?','Total','Change','Money','Cash','Card','Receipt','Discount','Special offer',
  'Pay','Paid','Pay later','Credit','You owe','Debt','Sell','Buy','Stock','Out of stock','It is finished','We will have it tomorrow','Come back tomorrow',
  'Open','Closed','We are closed','What do you need?','How many?','Anything else?','Here you are','Wait a moment','Bag','Small','Big','Cheap','Expensive',
  'Bread','Milk','Sugar','Salt','Rice','Maize meal','Mahangu flour','Bread flour','Cooking oil','Tea','Coffee','Eggs','Meat','Chicken','Fish','Beans',
  'Tomatoes','Onions','Potatoes','Apples','Bananas','Oranges','Biscuits','Sweets','Cool drink','Water','Juice','Beer','Soap','Washing powder','Toothpaste',
  'Candles','Matches','Paraffin','Airtime','Electricity','Nappies','Peanut butter','Jam','Margarine','Tinned fish','Macaroni','Spices',
  'One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Twenty','Fifty','Hundred','Thousand',
  'Today','Yesterday','Tomorrow','Week','Month','Morning','Evening'
];
function wbNorm(s){ return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function wbLoad(){ try{ var a = JSON.parse(localStorage.getItem(WB_KEY) || '[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function wbStore(list){ try{ localStorage.setItem(WB_KEY, JSON.stringify(list)); return true; }catch(e){ toast(tr('Could not save the words on this device')); return false; } }
function wbId(){ return 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function wbCanEdit(){ try{ return isManagerOrOwner(); }catch(e){ return false; } }
/* Pesa's own screen words in Oshindonga (built in, never marked checked here; a speaker file can confirm them) */
function wbBuiltIn(){
  var o = (typeof LANGS !== 'undefined' && LANGS.osh && LANGS.osh.strings) || {}, extra = {};
  try{ extra = lxLoad('osh') || {}; }catch(e){}
  return Object.keys(o).filter(function(k){ return !extra[k] && o[k] && k.length < 60; }).map(function(k){ return { id:'p:' + k, en:k, ndo:o[k], kua:'', src:'pesa', checked:false }; });
}
/* the word book: the shop's own words first; a built in word is hidden once the shop has its own entry for the same English */
function wbAll(){
  var own = wbLoad(), have = {};
  own.forEach(function(w){ have[wbNorm(w.en)] = 1; });
  return own.concat(wbBuiltIn().filter(function(w){ return !have[wbNorm(w.en)]; }));
}
/* search both ways: English to Oshiwambo and Oshiwambo to English; exact first, then words that start with it, then words that contain it */
function wbSearch(q, list){
  q = wbNorm(q); list = list || wbAll(); if(!q) return list.slice().sort(function(a, b){ return wbNorm(a.en) < wbNorm(b.en) ? -1 : 1; });
  var out = [];
  list.forEach(function(w){
    var best = 9;
    [['en', w.en], ['ndo', w.ndo], ['kua', w.kua]].forEach(function(f){
      var v = wbNorm(f[1]); if(!v) return;
      var r = v === q ? 0 : v.indexOf(q) === 0 ? 1 : (' ' + v).indexOf(' ' + q) > -1 ? 2 : v.indexOf(q) > -1 ? 3 : 9;
      if(r < best) best = r;
    });
    if(best < 9) out.push({ w:w, r:best + (w.checked ? 0 : 0.5) });
  });
  return out.sort(function(a, b){ return a.r - b.r || (wbNorm(a.w.en) < wbNorm(b.w.en) ? -1 : 1); }).map(function(x){ return x.w; });
}
function wbSave(w){
  var list = wbLoad(), en = String(w.en || '').trim(), ndo = String(w.ndo || '').trim(), kua = String(w.kua || '').trim();
  if(!en || !(ndo || kua)) return null;
  var i = w.id ? list.findIndex(function(x){ return x.id === w.id; }) : -1;
  if(i < 0) i = list.findIndex(function(x){ return wbNorm(x.en) === wbNorm(en); });
  var by = String(w.by || '').trim(), old = i > -1 ? list[i] : {};
  var rec = { id:old.id || wbId(), en:en, ndo:ndo, kua:kua, note:String(w.note || '').trim().slice(0, 200), src:w.src || old.src || 'shop',
    checked:!!(w.checked && by), by:w.checked && by ? by.slice(0, 80) : '', at:new Date().toISOString() };
  if(i > -1) list[i] = rec; else list.push(rec);
  return wbStore(list) ? rec : null;
}
function wbDelete(id){ var list = wbLoad().filter(function(x){ return x.id !== id; }); return wbStore(list); }
/* the speaker file: English, Oshindonga, Oshikwanyama, Checked by, Note */
function wbFileRows(){
  var all = wbAll(), seen = {}, rows = [['English', 'Oshindonga', 'Oshikwanyama', 'Checked by (speaker name)', 'Note']];
  all.forEach(function(w){ seen[wbNorm(w.en)] = 1; rows.push([w.en, w.ndo || '', w.kua || '', w.checked ? (w.by || '') : '', w.note || '']); });
  WB_SHOP_EN.forEach(function(e){ if(!seen[wbNorm(e)]){ seen[wbNorm(e)] = 1; rows.push([e, '', '', '', '']); } });
  return rows;
}
function wbExport(){ downloadTextFile('pesa-oshiwambo-words.csv', '\ufeff' + lxCsv(wbFileRows())); toast(tr('Word file downloaded')); }
/* import a filled in file: a row needs English and at least one Oshiwambo word; a name under Checked by marks the row checked */
function wbImport(text){
  var rows = lxParse(text); if(!rows.length) return { added:0, checked:0 };
  var head = rows[0].map(wbNorm), col = function(re, d){ var i = head.findIndex(function(h){ return re.test(h); }); return i > -1 ? i : d; };
  var cE = col(/^english/, 0), cN = col(/ndonga/, 1), cK = col(/kwanyama|kuanyama/, 2), cB = col(/checked/, 3), cT = col(/^note/, 4);
  var start = /english/.test(head[cE] || '') ? 1 : 0, builtIn = {}, n = 0, c = 0;
  wbBuiltIn().forEach(function(w){ builtIn[wbNorm(w.en)] = w; });
  rows.slice(start).forEach(function(r){
    var en = String(r[cE] || '').trim(), ndo = String(r[cN] || '').trim(), kua = String(r[cK] || '').trim(), by = String(r[cB] || '').trim();
    if(!en || !(ndo || kua)) return;
    var b = builtIn[wbNorm(en)], own = wbLoad().find(function(x){ return wbNorm(x.en) === wbNorm(en); });
    if(!own && b && b.ndo === ndo && !kua && !by) return;    // an unchanged built in word, nothing new
    if(own && own.ndo === ndo && own.kua === kua && !by) return;
    if(wbSave({ id:own && own.id, en:en, ndo:ndo, kua:kua, note:r[cT], src:'speaker', checked:!!by, by:by })){ n++; if(by) c++; }
  });
  return { added:n, checked:c };
}
function wbBadge(w){
  return w.checked ? '<span class="wb-ok">' + esc(tr('Checked by') + ' ' + w.by) + '</span>' : '<span class="wb-no">' + esc(tr('Not checked')) + '</span>';
}
function wbRowHtml(w){
  var line = function(k){ return w[k] ? '<div class="wb-l"><span class="wb-d">' + esc(tr(WB_DIAL[k])) + '</span><b>' + esc(w[k]) + '</b></div>' : ''; };
  return '<div class="wb-row card" data-wb="' + esc(w.id) + '"><div class="wb-en">' + esc(w.en) + '</div>' + line('ndo') + line('kua') +
    (w.note ? '<div class="wb-note">' + esc(w.note) + '</div>' : '') +
    '<div class="wb-foot">' + wbBadge(w) + (w.src === 'pesa' ? '<span class="wb-src">' + esc(tr('From Pesa\'s own screens')) + '</span>' : '') +
    '<span class="wb-acts"><button type="button" class="btn btn-ghost wb-copy" data-wbc="' + esc(w.id) + '">' + esc(tr('Copy')) + '</button>' +
    (wbCanEdit() ? '<button type="button" class="btn btn-ghost wb-edit" data-wbe="' + esc(w.id) + '">' + esc(tr('Edit')) + '</button>' : '') + '</span></div></div>';
}
function wbStyle(){
  if(document.getElementById('wbStyle')) return;
  var s = document.createElement('style'); s.id = 'wbStyle';
  s.textContent = '.wb-row{padding:10px 12px;margin:8px 0;border-radius:12px;}.wb-en{font-weight:700;font-size:16px;}.wb-l{margin-top:4px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;}' +
    '.wb-d{font-size:12px;opacity:.75;min-width:96px;}.wb-note{font-size:12px;opacity:.8;margin-top:4px;}.wb-foot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;font-size:12px;}' +
    '.wb-ok{background:#1f7a4d;color:#fff;border-radius:10px;padding:2px 8px;}.wb-no{background:#b7791f;color:#fff;border-radius:10px;padding:2px 8px;}.wb-src{opacity:.75;}' +
    '.wb-acts{margin-left:auto;display:flex;gap:6px;}.wb-acts .btn{padding:4px 10px;min-height:0;font-size:12px;background:#0b3d2c;color:#fff;}' +
    '.wb-ai{padding:10px 12px;border-radius:12px;margin:8px 0;border:1px dashed #b7791f;}.wb-ai b{display:block;font-size:16px;margin:4px 0;}' +
    '.wb-top .btn{background:#0b3d2c;color:#fff;}';
  document.head.appendChild(s);
}
function openWordBook(q){
  wbStyle();
  var edit = wbCanEdit(), all = wbAll(), nChecked = all.filter(function(w){ return w.checked; }).length;
  var html = '<div class="sheet-head"><h2>' + esc(tr('Oshiwambo language translation')) + '</h2></div>' +
    '<p class="note">' + esc(tr('English to Oshiwambo and Oshiwambo to English. Works without internet. Words marked Not checked have not been checked by a native speaker yet, so check them before using them with customers.')) + '</p>' +
    '<p class="note" id="wbCount">' + esc(all.length + ' ' + tr('words') + ', ' + nChecked + ' ' + tr('checked by a speaker')) + '</p>' +
    '<div class="field"><input id="wbQ" type="search" autocomplete="off" placeholder="' + esc(tr('Type a word in English or Oshiwambo')) + '" value="' + esc(q || '') + '"></div>' +
    '<div id="wbAi"></div><div id="wbList"></div>' +
    '<div class="actions wb-top" style="flex-wrap:wrap;">' +
      (edit ? '<button class="btn btn-block" id="wbAdd" type="button">' + esc(tr('Add a word')) + '</button>' : '') +
      (edit ? '<button class="btn btn-block" id="wbDown" type="button">' + esc(tr('Download the word file for a speaker')) + '</button>' : '') +
      (edit ? '<button class="btn btn-block" id="wbUp" type="button">' + esc(tr('Import the checked word file')) + '</button>' : '') +
    '</div>' + (edit ? '<input type="file" id="wbFile" accept=".csv,.txt,text/csv" hidden>' : '') +
    (edit ? '<p class="note">' + esc(tr('The word file has Pesa\'s words and common shop words in English. A native speaker fills in Oshindonga and Oshikwanyama, writes their name under Checked by, and you import it. Words stay on this device.')) + '</p>' : '');
  var ov = openSheet(html), qi = ov.querySelector('#wbQ'), listEl = ov.querySelector('#wbList'), aiEl = ov.querySelector('#wbAi');
  function draw(){
    var res = wbSearch(qi.value), shown = res.slice(0, 80);
    listEl.innerHTML = (shown.length ? shown.map(wbRowHtml).join('') : '<p class="note">' + esc(tr('That word is not in the word book yet.')) + '</p>') +
      (res.length > shown.length ? '<p class="note">' + esc((res.length - shown.length) + ' ' + tr('more. Type more letters to narrow it down.')) + '</p>' : '');
    var canAi = false; try{ canAi = aiReady(); }catch(e){}
    aiEl.innerHTML = canAi && wbNorm(qi.value).split(' ').length > 1 ? '<button class="btn btn-ghost btn-block" id="wbAsk" type="button">' + esc(tr('Ask Blaze to try the whole sentence')) + '</button>' : '';
    var a = aiEl.querySelector('#wbAsk'); if(a) a.addEventListener('click', function(){ wbAskBlaze(qi.value, aiEl); });
    listEl.querySelectorAll('[data-wbc]').forEach(function(b){ b.addEventListener('click', function(){ var w = wbAll().find(function(x){ return x.id === b.getAttribute('data-wbc'); }); if(w) copyText(w.en + ' = ' + [w.ndo, w.kua].filter(Boolean).join(' / '), tr('Copied')); }); });
    listEl.querySelectorAll('[data-wbe]').forEach(function(b){ b.addEventListener('click', function(){ var w = wbAll().find(function(x){ return x.id === b.getAttribute('data-wbe'); }); openWordEdit(w, qi.value); }); });
  }
  qi.addEventListener('input', draw); draw();
  if(edit){
    ov.querySelector('#wbAdd').addEventListener('click', function(){ openWordEdit({ en:/[a-z]/i.test(qi.value) ? qi.value : '' }, qi.value); });
    ov.querySelector('#wbDown').addEventListener('click', wbExport);
    var f = ov.querySelector('#wbFile');
    ov.querySelector('#wbUp').addEventListener('click', function(){ f.click(); });
    f.addEventListener('change', function(){ var file = f.files && f.files[0]; if(!file) return; var r = new FileReader();
      r.onload = function(){ var x = wbImport(String(r.result || '')); f.value = ''; toast(x.added ? x.added + ' ' + tr('words added') + ', ' + x.checked + ' ' + tr('checked by a speaker') : tr('No new words found in that file')); closeModal(); openWordBook(qi.value); };
      r.readAsText(file); });
  }
  return ov;
}
function openWordEdit(w, backQ){
  if(!wbCanEdit()){ toast(tr('Only the owner or a manager can change words.')); return; }
  w = w || {}; var isPesa = w.src === 'pesa', own = !isPesa && w.id;
  var html = '<div class="sheet-head"><h2>' + esc(tr(own ? 'Edit word' : 'Add a word')) + '</h2></div>' +
    '<div class="field"><label>English</label><input id="weEn" value="' + esc(w.en || '') + '"></div>' +
    '<div class="field"><label>Oshindonga</label><input id="weNdo" value="' + esc(w.ndo || '') + '"></div>' +
    '<div class="field"><label>Oshikwanyama</label><input id="weKua" value="' + esc(w.kua || '') + '"></div>' +
    '<div class="field"><label>' + esc(tr('Note (optional)')) + '</label><input id="weNote" value="' + esc(w.note || '') + '"></div>' +
    '<label class="check"><input type="checkbox" id="weChk"' + (w.checked ? ' checked' : '') + '> ' + esc(tr('A native speaker checked this word')) + '</label>' +
    '<div class="field"><label>' + esc(tr('Speaker\'s name')) + '</label><input id="weBy" value="' + esc(w.by || '') + '"></div>' +
    '<div class="actions"><button class="btn btn-primary btn-block" id="weSave" type="button">' + esc(tr('Save')) + '</button>' +
    (own ? '<button class="btn btn-danger btn-block" id="weDel" type="button">' + esc(tr('Delete')) + '</button>' : '') +
    '<button class="btn btn-ghost btn-block" id="weBack" type="button">' + esc(tr('Back')) + '</button></div>';
  var ov = openSheet(html), g = function(id){ return ov.querySelector('#' + id); };
  g('weSave').addEventListener('click', function(){
    var chk = g('weChk').checked, by = g('weBy').value.trim();
    if(!g('weEn').value.trim() || !(g('weNdo').value.trim() || g('weKua').value.trim())){ toast(tr('Type the English and at least one Oshiwambo word')); return; }
    if(chk && !by){ toast(tr('Type the name of the speaker who checked it')); return; }
    if(wbSave({ id:own ? w.id : '', en:g('weEn').value, ndo:g('weNdo').value, kua:g('weKua').value, note:g('weNote').value, src:own ? w.src : 'shop', checked:chk, by:by })){ toast(tr('Word saved')); closeModal(); openWordBook(backQ); }
  });
  if(own) g('weDel').addEventListener('click', function(){ wbDelete(w.id); toast(tr('Word deleted')); closeModal(); openWordBook(backQ); });
  g('weBack').addEventListener('click', function(){ closeModal(); openWordBook(backQ); });
}
/* Blaze tries a whole sentence; the answer is always shown as an AI guess, with the checked words it was given */
function wbAskBlaze(text, el){
  text = String(text || '').trim().slice(0, 300); if(!text) return;
  var toOsh = /[a-z]/i.test(text) && !wbSearch(text).some(function(w){ return wbNorm(w.ndo) === wbNorm(text) || wbNorm(w.kua) === wbNorm(text); });
  var words = wbNorm(text).split(' '), gloss = wbAll().filter(function(w){ return w.checked && words.some(function(x){ return x.length > 2 && (wbNorm(w.en).indexOf(x) > -1 || wbNorm(w.ndo).indexOf(x) > -1); }); }).slice(0, 30)
    .map(function(w){ return w.en + ' = ' + [w.ndo, w.kua].filter(Boolean).join(' / '); });
  el.innerHTML = '<div class="wb-ai">' + esc(tr('Blaze is thinking')) + '...</div>';
  var ask = (toOsh ? 'Translate this from English into Oshindonga (Oshiwambo, Namibia). ' : 'Translate this from Oshiwambo (Oshindonga or Oshikwanyama, Namibia) into English. ') +
    'Reply with the translation only, no notes. If you are not sure, still give your best attempt.' + (gloss.length ? ' Use these words checked by a native speaker: ' + gloss.join('; ') + '.' : '') + ' Text: ' + text;
  aiAsk(ask).then(function(a){
    var t = String(a && a.text || '').trim().slice(0, 600);
    el.innerHTML = '<div class="wb-ai"><span class="wb-no">' + esc(tr('AI guess, not checked')) + '</span><b>' + esc(t || tr('Blaze gave no answer')) + '</b>' +
      '<div class="note">' + esc(tr('Blaze can make mistakes in Oshiwambo. Ask a native speaker before using this with customers.')) + '</div></div>';
  }, function(){ el.innerHTML = '<div class="wb-ai">' + esc(tr('Blaze could not answer just now.')) + '</div>'; });
}
/* "translate bread to oshiwambo", "what is bread in oshiwambo", "oshiwambo for bread", "words", "oshiwambo dictionary" open the word book */
function wbParse(raw){
  var q = String(raw || '').trim().toLowerCase().replace(/[?!.]+$/, ''), L = '(?:oshiwambo|oshindonga|oshikwanyama|ndonga|kwanyama|owambo|english)';
  if(/\b(document|doc|file|attachment|attached|letter|email|post)\b/.test(q)) return null;
  if(new RegExp('^(?:open |show )?(?:the |my )?(?:' + L + ' )?(?:words?|word book|dictionary)(?: (?:page|book))?$').test(q) && /oshi|ndonga|kwanyama|owambo|dictionary|word book/.test(q)) return { text:'Opening the Oshiwambo word book.', run:function(){ openWordBook(''); } };
  var m = q.match(new RegExp('^(?:please )?translate (.{1,120}?) (?:to|into) ' + L + '$')) || q.match(new RegExp('^what is (.{1,120}?) in ' + L + '$')) ||
    q.match(new RegExp('^(?:how do (?:you|i) say )(.{1,120}?) in ' + L + '$')) || q.match(new RegExp('^' + L + ' (?:for|word for) (.{1,120})$'));
  if(!m) return null;
  var term = m[1].replace(/^["'“]|["'”]$/g, '').trim(), hit = wbSearch(term)[0];
  var lines = hit ? [hit.en + ': ' + [hit.ndo && 'Oshindonga ' + hit.ndo, hit.kua && 'Oshikwanyama ' + hit.kua].filter(Boolean).join(', ') + (hit.checked ? ' (checked by ' + hit.by + ')' : ' (not checked by a speaker yet)')] : [];
  return { text:hit ? 'From the Oshiwambo word book:' : 'That is not in the word book yet. Opening it so you can add it or ask Blaze for a guess.', lines:lines, run:function(){ openWordBook(term); } };
}
try{ if(typeof agentParse === 'function'){ var wbAP = agentParse; agentParse = function(raw){ var r = null; try{ r = wbParse(raw); }catch(e){ r = null; } return r || wbAP.apply(this, arguments); }; } }catch(e){}
