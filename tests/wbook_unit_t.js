// Node check of the Oshiwambo word book (tools/word_book.js) without a browser: node tests/wbook_unit_t.js
// Loads the block with the real csv helpers from app.js and Pesa's real Oshindonga screen words (LANGS.osh).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 400) : '')); if (!c) fail++; };
function fn(name) { const i = app.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('missing ' + name); let d = 0, j = app.indexOf('{', i); for (; j < app.length; j++) { if (app[j] === '{') d++; else if (app[j] === '}' && --d === 0) break; } return app.slice(i, j + 1); }
const oshStart = app.indexOf("osh: { name:'Oshiwambo (Oshindonga)'"), oshEnd = app.indexOf('\n  }},', oshStart);
const store = {};
const ctx = { console, Date, Math, JSON, String, Array, Object, Number, RegExp, isNaN,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  toast: () => {}, tr: s => s, esc: s => String(s), isManagerOrOwner: () => true, downloadTextFile: () => {}, document: {} };
vm.createContext(ctx);
vm.runInContext('var LANGS = { ' + app.slice(oshStart, oshEnd) + '\n  }} };\n' + ['csvGuard', 'lxKey', 'lxLoad', 'lxCsv', 'lxParse'].map(fn).join('\n') +
  '\nvar _askedParse = 0; function agentParse(raw){ _askedParse++; return { text:"base" }; }\n' + fs.readFileSync(path.join(root, 'tools', 'word_book.js'), 'utf8'), ctx);
const t = ctx;
const all = t.wbAll();
ck('Pesa\'s own Oshindonga screen words are in the book, none checked', all.length > 50 && all.every(w => !w.checked && w.src === 'pesa'), all.length);
ck('search works both ways (Sell gives Landitha, landitha gives Sell)', (t.wbSearch('Sell')[0] || {}).ndo === 'Landitha' && (t.wbSearch('landitha')[0] || {}).en === 'Sell');
ck('search ignores case and accents', (t.wbSearch('  LANDÍTHA ')[0] || {}).en === 'Sell');
const rows = t.wbFileRows();
ck('the speaker file has the columns and blank English shop words', /^English\|Oshindonga\|Oshikwanyama\|Checked by/.test(rows[0].join('|')) && rows.some(r => r[0] === 'Bread' && r[1] === '') && rows.length > 150, rows.length);
const csv = t.lxCsv(rows);
ck('the file reads back the same', JSON.stringify(t.lxParse(csv)) === JSON.stringify(rows));
const imp = t.wbImport('\ufeffEnglish,Oshindonga,Oshikwanyama,Checked by (speaker name),Note\r\nBread,TESTNDO1,TESTKUA1,Speaker A,\r\nSugar,TESTNDO2,,,\r\nSell,Landitha,,,\r\nMilk,,,,\r\n');
ck('import adds 2 words, 1 checked by the named speaker, and skips unchanged and empty rows', imp.added === 2 && imp.checked === 1, imp);
const br = t.wbSearch('bread')[0], su = t.wbSearch('sugar')[0];
ck('a signed word keeps both dialects and the speaker; an unsigned one stays Not checked', br.ndo === 'TESTNDO1' && br.kua === 'TESTKUA1' && br.checked && br.by === 'Speaker A' && !su.checked, { br, su });
ck('Oshikwanyama finds the English too, and a word appears once', (t.wbSearch('testkua1')[0] || {}).en === 'Bread' && t.wbAll().filter(w => w.en === 'Bread').length === 1);
ck('a word cannot be marked checked without the speaker\'s name', t.wbSave({ en: 'Salt', ndo: 'TESTNDO3', checked: true, by: '' }).checked === false);
ck('a word needs English and an Oshiwambo word', t.wbSave({ en: 'Rice', ndo: '', kua: '' }) === null && t.wbSave({ en: '', ndo: 'x' }) === null);
t.wbImport('English,Oshindonga,Oshikwanyama,Checked by,Note\nSell,Landitha,,Speaker B,\n');
const sell = t.wbSearch('sell')[0];
ck('a speaker can confirm a built in word, which then replaces the built in one', sell.checked && sell.by === 'Speaker B' && t.wbAll().filter(w => w.en === 'Sell').length === 1, sell);
const own = t.wbSearch('sugar')[0]; t.wbDelete(own.id);
ck('an own word can be deleted', !t.wbAll().some(w => w.en === 'Sugar'));
const bz = t.wbParse('translate bread to oshiwambo');
ck('Blaze answers "translate bread to oshiwambo" from the book and says who checked it', /word book/.test(bz.text) && /TESTNDO1/.test(bz.lines.join(' ')) && /checked by Speaker A/.test(bz.lines.join(' ')) && typeof bz.run === 'function', bz);
ck('Blaze says when a word is not checked yet', /not checked/.test(t.wbParse('what is dashboard in oshiwambo').lines.join(' ')));
ck('Blaze opens the book for a word it does not have', /not in the word book/.test(t.wbParse('how do you say xyzzy in oshikwanyama').text));
ck('"oshiwambo dictionary" opens the book', /Opening/.test((t.wbParse('oshiwambo dictionary') || {}).text || ''));
ck('translating an attached document is left to the document job', t.wbParse('translate the attached document to oshiwambo') === null);
ck('other questions go on to Blaze as before', t.agentParse('how much did I sell today').text === 'base' && /word book/.test(t.agentParse('what is bread in oshiwambo').text));
// the page itself, with a small stand in for the screen: it opens, lists words, and the search box redraws
function el(){ const e = { _h:'', value:'', checked:false, l:{}, kids:{}, addEventListener(n, f){ this.l[n] = f; }, querySelector(sel){ return this.kids[sel] || (this.kids[sel] = el()); }, querySelectorAll(){ return []; } };
  Object.defineProperty(e, 'innerHTML', { get(){ return this._h; }, set(v){ this._h = String(v); } }); return e; }
let sheet = null; t.openSheet = function(h){ sheet = el(); sheet.html = h; return sheet; }; t.aiReady = () => false; t.copyText = () => {}; t.closeModal = () => {};
t.document = { getElementById: () => null, createElement: () => ({}), head: { appendChild(){} } };
t.openWordBook('bread');
sheet.querySelector('#wbQ').value = 'bread'; sheet.querySelector('#wbQ').l.input();   // a real page takes this from value="bread"; the stand in does not
const list = sheet.querySelector('#wbList').innerHTML;
ck('the page opens with the search filled in and shows Bread with its speaker', /Oshiwambo language translation/.test(sheet.html) && /value="bread"/.test(sheet.html) && /TESTNDO1/.test(list) && /Checked by Speaker A/.test(list), list.slice(0, 300));
ck('owners get Add a word, the speaker file and the import', /wbAdd/.test(sheet.html) && /wbDown/.test(sheet.html) && /wbUp/.test(sheet.html));
const q = sheet.querySelector('#wbQ'); q.value = 'dashboard'; q.l.input();
ck('typing redraws the list, and a built in word says Not checked', /Not checked/.test(sheet.querySelector('#wbList').innerHTML) && /Pesa's own screens/.test(sheet.querySelector('#wbList').innerHTML));
t.isManagerOrOwner = () => false; t.openWordBook('');
ck('cashiers can look words up but not change them', !/wbAdd/.test(sheet.html) && !/data-wbe/.test(sheet.querySelector('#wbList').innerHTML) && /data-wbc/.test(sheet.querySelector('#wbList').innerHTML));
console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
