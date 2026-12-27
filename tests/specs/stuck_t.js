// An item that is not in stock must never trap the owner: Blaze asks what to do with it and understands normal answers (owner, 2026-12-27).
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{ const b=await chromium.launch(); const errs=[];
 const ASK=/zorblax is not in your stock list\. What must I do/, DET=/A few details for the/;
 const open=async()=>{ const p=await (await b.newContext({viewport:{width:900,height:690},serviceWorkers:'block'})).newPage(); p.on('pageerror',e=>errs.push(e.message)); await require('./biz_boot.js')(p,{demo:true}); await p.evaluate(()=>window.__t.closeModal());
  p.msg=()=>p.evaluate(()=>{ const m=document.querySelector('#bzMsg'); return m?m.innerText.replace(/\n+/g,' / '):''; }); p.btns=()=>p.$$eval('#bzBtns button',e=>e.map(x=>x.innerText.trim()));
  p.ready=async()=>{ await p.waitForTimeout(120); await p.waitForFunction(()=>!document.querySelector('#bzMsg .bz-think'),null,{timeout:5000}); return p.msg(); };
  p.say=async t=>{ await p.evaluate(t=>window.__t.agDockSay(t),t); return p.ready(); }; p.tap=async t=>{ await p.locator('#bzBtns button',{hasText:t}).first().click(); return p.ready(); };
  p.fresh=async(t)=>{ await p.say('cancel'); return p.say(t||'make an invoice for John for 2 brown bread and 3 zorblax'); }; return p; };
 const [p,q,s]=await Promise.all([open(),open(),open()]);
 const one=async()=>{
  let m=await p.fresh(); ck('he says which item and asks what to do', ASK.test(m)&&/On it so far: 2 brown bread/i.test(m), m); let bt=await p.btns(); ck('with buttons for every way out', ['Put it on','Leave it out','Add it to stock','Cancel'].every(x=>bt.includes(x)), bt);
  for(const t of ['leave it out','Leave it out.','skip','skip it','no','remove it','leave zorblax out','without zorblax','remove zorblax','forget it','carry on','ok, leave it','brown bread only','just the brown bread','los dit uit','sonder zorblax','nein']){ await p.fresh(); m=await p.say(t); ck('leaves it out: '+t, DET.test(m)&&/2 x Brown Bread/.test(m)&&/Total N\$30\.00/.test(m)&&!/zorblax/i.test(m), m); }
  for(const [t,tot] of [['20','90.00'],['N$20','90.00'],['20 each','90.00'],['at 20.50','91.50'],['the price is 20','90.00'],['3 zorblax at 20','90.00'],['put it on at 20','90.00']]){ await p.fresh(); m=await p.say(t); ck('takes a price: '+t, DET.test(m)&&/3 x Zorblax/.test(m)&&m.includes('Total N$'+tot), m); }
  for(const [t,re] of [['2 rice',/2 x Rice 2kg/],['rice',/3 x Rice 2kg/],['use rice instead',/3 x Rice 2kg/],['make it 4 cooking oil',/4 x Cooking Oil/],['1 rice and 2 cooking oil',/1 x Rice 2kg.*2 x Cooking Oil/]]){ await p.fresh(); m=await p.say(t); ck('takes another product: '+t, DET.test(m)&&re.test(m)&&/2 x Brown Bread/.test(m), m); }
 };
 const two=async()=>{
  let m; for(const [t,re] of [['what did I sell today',/Sales for today/],['who owes me',/owe/i],['thank you',/pleasure|welcome|glad/i],['how do I add a product',/product/i]]){ await q.fresh(); m=await q.say(t); ck('something else gets its own answer: '+t, re.test(m)&&!/thank you.*not in your stock|today.*not in your stock/i.test(m), m); const bt=await q.btns(); ck('and one tap goes back to the invoice', bt.includes('Back to the invoice'), bt); if(bt.includes('Back to the invoice')){ m=await q.tap('Back to the invoice'); ck('where he left off', ASK.test(m)&&/2 brown bread/i.test(m), m); } }
  await q.fresh(); m=await q.say('blah blah wugga'); ck('words he does not know: he says so and asks again, no new item', /I did not get that/.test(m)&&ASK.test(m)&&!/wugga/.test(m), m);
  m=await q.say('are you there'); ck('are you there still works in between', /here/i.test(m)&&ASK.test(m), m);
  m=await q.say('cancel'); ck('cancel ends it', /Cancelled/.test(m), m); await q.fresh(); m=await q.tap('Cancel'); ck('the Cancel button too', /Cancelled/.test(m), m);
  await q.fresh(); await q.fill('#bzMsg [data-bzf]','25'); m=await q.tap('Put it on'); ck('the price box puts it on', /3 x Zorblax at N\$25\.00/.test(m)&&/Total N\$105\.00/.test(m), m); await q.fresh(); m=await q.tap('Put it on'); ck('an empty price asks again', /Please give a price/.test(m)&&ASK.test(m), m);
  m=await q.fresh('make an invoice for John for 1 zorblax and 2 quibble'); m=await q.tap('Leave it out'); ck('two unknown items are asked one by one', /quibble is not in your stock/.test(m), m); m=await q.tap('Leave it out'); ck('nothing left: he asks what must go on it', /What must go on the invoice for John/.test(m), m); m=await q.say('2 rice'); ck('and goes on from there', DET.test(m)&&/Rice/.test(m), m);
  // the item in the owner's picture, and a near name
  m=await q.fresh('make an invoice for John for 2 brown bred'); ck('a spelling mistake offers the right product', (await q.btns()).includes('Brown Bread'), await q.btns()); m=await q.tap('Brown Bread'); ck('one tap uses it', /2 x Brown Bread/.test(m), m);
  // details: a product is a product, not the customer's contact
  m=await q.say('3 rice'); ck('a product named while he asks for details goes on the invoice', /3 x Rice 2kg/.test(m)&&/Customer contact/.test(m), m); m=await q.say('0812345678'); ck('a phone number is still the contact', !/Customer contact/.test(m), m);
  m=await q.say('Skip the rest'); ck('to Confirm', (await q.btns()).some(x=>/Confirm/.test(x)), m); m=await q.say('looks good'); ck('"looks good" is not a product', !/not in your stock/.test(m), m); m=await q.say('and 2 milk stout'); ck('and an extra item can still be asked about', /milk stout is not in your stock/.test(m), m);
 };
 const three=async()=>{
  let m=await s.fresh(); m=await s.tap('Add it to stock'); await s.waitForSelector('#pfName'); ck('Add product opens with the name in it', await s.inputValue('#pfName')==='Zorblax'); m=await s.tap('Carry on'); ck('carry on before saving: he says he cannot find it yet', /I still cannot find it/.test(m), m);
  await s.evaluate(async()=>{ const d=window.__t.refs.products.doc(); await d.set({name:'Zorblax',sellPrice:12,costPrice:5,stockQty:9,createdAt:new Date().toISOString()}); }); await s.waitForTimeout(400); m=await s.say('try again'); ck('after it is in stock the invoice goes on', /3 x Zorblax at N\$12\.00/.test(m)&&/Total N\$66\.00/.test(m), m);
  // which one, supplier orders, quotes
  await s.evaluate(async()=>{ const r=window.__t.refs, iso=new Date().toISOString(); await r.products.doc().set({name:'White Bread',sellPrice:14,costPrice:9,stockQty:9,createdAt:iso}); await r.suppliers.doc().set({name:'Namib Foods',createdAt:iso}); }); await s.waitForTimeout(400);
  m=await s.fresh('make a quote for Ann for 2 bread and 1 milk'); ck('two breads: he asks which one', /Which bread do you mean/.test(m), m); m=await s.say('the white one'); ck('"the white one"', /2 x White Bread/.test(m)&&/1 x Milk/.test(m), m); await s.fresh('make a quote for Ann for 2 bread and 1 milk'); m=await s.say('leave it out'); ck('or leave it out', /1 x Milk/.test(m)&&!/Bread/.test(m), m); await s.fresh('make a quote for Ann for 2 bread and 1 milk'); m=await s.tap('Brown Bread'); ck('or tap it', /2 x Brown Bread/.test(m), m);
  await s.say('cancel'); m=await s.say('make a purchase order for Namib Foods'); ck('an order asks for items', /What must be on the order for Namib Foods/.test(m), m); m=await s.say('10 quibble and 5 milk'); ck('an order asks about an unknown item too', /quibble is not in your stock list/.test(m)&&/5 milk/i.test(m), m); m=await s.say('hello'); ck('and is not a trap either', !/hello.*not in/i.test(m), m); m=await s.say('leave it out'); ck('the order goes on without it', !/quibble/.test(m)&&/order/i.test(m), m);
 };
 await Promise.all([one(),two(),three()]);
 ck('no page errors', errs.length===0, errs); await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0); })().catch(e=>{ console.log('FAIL',e.message.slice(0,600)); process.exit(1); });
