// Product pictures (PRODPICS), checked in Node with no browser and no internet: node tests/pics_unit_t.js
// Runs tools/product_pics.js with the app's helpers stubbed and a pretend picture database, and checks the matching rules.
process.chdir(require('path').join(__dirname, '..'));
const fs = require('fs'), vm = require('vm');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 500) : '')); if(!c) fail++; };
const updates = [];
const State = { session:{ userId:'u1' }, products:[
  { id:'a', name:'Coca-Cola 2L', barcode:'5449000000439' },
  { id:'b', name:'Tastic Rice 2kg', barcode:'2000000000015' },
  { id:'c', name:'Bread', barcode:'' },
  { id:'d', name:'Lucky Star Pilchards in Tomato Sauce 400g' },
  { id:'e', name:'Demo soap', demo:true },
  { id:'f', name:'Sunlight Dishwashing Liquid 750ml', picOff:true }
] };
const DB = {
  '5449000000439': { status:1, product:{ product_name:'Coca-Cola', brands:'Coca-Cola', quantity:'2 l', image_front_url:'https://images.openfoodfacts.org/x/front.400.jpg' } }
};
const calls = [];
function fetchStub(url){
  calls.push(url);
  let body = { status:0 };
  const m = url.match(/\/api\/v2\/product\/(\d+)\.json/);
  if(m && url.indexOf('openfoodfacts') > -1) body = DB[m[1]] || { status:0 };
  else if(url.indexOf('search.openfoodfacts.org/search') > -1){
    const q = decodeURIComponent(url.split('q=')[1].split('&')[0]);
    body = /pilchard/.test(q) ? { hits:[ { code:'6001115000011', product_name:'Pilchards in Tomato Sauce', brands:['Lucky Star'], quantity:'400 g', countries_tags:['en:south-africa'], image_front_url:'https://images.openfoodfacts.org/y/front.400.jpg' },
      { code:'1', product_name:'Pilchards in Chilli Sauce', brands:['Glenryck'], quantity:'155 g', image_front_url:'https://images.openfoodfacts.org/z.jpg' } ] }
      : /bread/.test(q) ? { hits:[ { code:'2', product_name:'White Bread', brands:['Albany'], image_front_url:'https://images.openfoodfacts.org/b.jpg' } ] } : { hits:[] };
  }
  return Promise.resolve({ ok:true, json:() => Promise.resolve(body), blob:() => Promise.resolve(null) });
}
const ctx = { console, Math, JSON, Date, Number, String, Object, Array, RegExp, Promise, Uint8Array, Int32Array, parseFloat, parseInt, isNaN, encodeURIComponent, decodeURIComponent,
  setTimeout:(f) => { f(); return 0; }, clearTimeout:() => {}, State, tr:k => k, esc:s => String(s), toast:() => {}, renderSoon:() => {}, isManagerOrOwner:() => true,
  fetch:fetchStub, refs:{ products:{ doc:id => ({ update:d => updates.push([id, d]) }) } }, localStorage:{ getItem:() => null, setItem:() => {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('tools/product_pics.js', 'utf8') + '\n;this.T = { ppSize, ppTokens, ppScore, ppBarcodeOk, ppTodo, ppByBarcode, ppByName, ppFindOne, PP };', ctx);
// the picture itself is made in a browser; here it stands in as the address it came from
vm.runInContext('ppMakePic = function(url){ return Promise.resolve(url); };', ctx);
const T = ctx.T;
(async () => {
  ck('sizes are read in ml and g', T.ppSize('Coke 2L').v === 2000 && T.ppSize('Rice 500 g').v === 500 && T.ppSize('2,5kg').v === 2500 && T.ppSize('Bread') === null);
  ck('words leave out sizes, plain numbers and filler', JSON.stringify(T.ppTokens('Lucky Star Pilchards in Tomato Sauce 400g x6')) === '["lucky","star","pilchard","tomato","sauce"]', T.ppTokens('Lucky Star Pilchards in Tomato Sauce 400g x6'));
  ck('own in store codes and bad codes are not looked up', T.ppBarcodeOk('2000000000015') === '' && T.ppBarcodeOk('12ab') === '' && T.ppBarcodeOk('5449000000439') === '5449000000439' && T.ppBarcodeOk('12345678') === '12345678');
  const s1 = T.ppScore('Lucky Star Pilchards in Tomato Sauce 400g', { name:'Pilchards in Tomato Sauce', brands:'Lucky Star', quantity:'400 g' });
  ck('name and brand that match closely are sure', s1.sure && s1.score > 0.9, s1);
  const s2 = T.ppScore('Lucky Star Pilchards in Tomato Sauce 400g', { name:'Pilchards in Chilli Sauce', brands:'Glenryck', quantity:'155 g' });
  ck('another brand and size is not sure', !s2.sure, s2);
  const s3 = T.ppScore('Bread', { name:'White Bread', brands:'Albany' });
  ck('one word names are never put on by themselves', !s3.sure, s3);
  const s4 = T.ppScore('Coca-Cola 2L', { name:'Coca-Cola', brands:'Coca-Cola', quantity:'330 ml' });
  ck('a clash in size is not sure', !s4.sure && s4.clash, s4);
  const todo = T.ppTodo(false).map(p => p.id);
  ck('demo and removed products are left alone, barcodes first', todo[0] === 'a' && todo.indexOf('e') < 0 && todo.indexOf('f') < 0 && todo.length === 4, todo);
  const ok1 = await T.ppFindOne(State.products[0]);
  const u1 = updates.find(u => u[0] === 'a');
  ck('a barcode match is put on with its source, licence and how it matched', ok1 && u1 && u1[1].picMatch === 'barcode' && u1[1].picSrc === 'Open Food Facts' && u1[1].picLic === 'CC BY-SA' && /openfoodfacts\.org\/product\/5449000000439/.test(u1[1].picPage), u1);
  const ok2 = await T.ppFindOne(State.products[3]);
  const u2 = updates.find(u => u[0] === 'd');
  ck('a close name and brand match is put on', ok2 && u2 && u2[1].picMatch === 'name' && /y\/front/.test(u2[1].pic), u2);
  const ok3 = await T.ppFindOne(State.products[2]);
  const u3 = updates.find(u => u[0] === 'c');
  ck('no sure match: no picture, and it is marked as looked for', !ok3 && u3 && u3[1].picTried && !u3[1].pic, u3);
  const ok4 = await T.ppFindOne(State.products[1]);
  ck('an in store code goes to the name search only', !ok4 && !calls.some(c => /2000000000015/.test(c)));
  console.log(fail ? fail + ' FAILED' : 'ALL OK');
  process.exit(fail ? 1 : 0);
})();
