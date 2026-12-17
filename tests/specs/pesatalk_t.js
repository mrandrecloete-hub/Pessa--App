// Pesa tells Blaze what needs attention; Blaze shows it and helps with a tap, sending and saving nothing by itself.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:780},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(async()=>{ const t=window.__t; await t.refs.suppliers.doc('s1').set({name:'Namib Mills'}); await t.refs.products.doc('low1').set({name:'Sugar 1kg',sellPrice:25,costPrice:18,stockQty:0,lowStock:5,supplierId:'s1'}); await t.refs.customers.doc('o1').set({name:'Petrus',phone:'0810000000',balance:500,creditLimit:100}); });
 await p.waitForTimeout(600);
 const msg=()=>p.textContent('#bzMsg'), count=()=>p.evaluate(()=>(window.__t.State.purchaseOrders||[]).length+'/'+(window.__t.State.messages||[]).length);
 const before=await count();
 await p.evaluate(()=>window.__t.agPesaCheck(true)); await p.waitForTimeout(600);
 ck('Pesa tells Blaze and he shows it', await p.isVisible('#bzDock') && /restocking/.test(await msg()), await p.$('#bzDock') ? await msg() : 'no dock');
 await p.locator('.bz-opt',{hasText:'restocking'}).click(); await p.waitForTimeout(900);
 ck('he drafts a purchase order', await p.isVisible('#poSupplier') && /Sugar/.test(await p.textContent('#poLines')), await msg());
 await p.fill('#bzIn','what needs my attention'); await p.click('#bzGo'); await p.waitForTimeout(700);
 ck('asking shows the news again', /need your attention/.test(await msg()), await msg());
 const o=p.locator('.bz-opt',{hasText:/credit limit|late/});
 if(await o.count()){ await o.first().click(); await p.waitForTimeout(900); ck('he prepares a reminder', /reminder for Petrus/.test(await msg()) && !!(await p.$('#sdPhone')), await msg()); }
 else ck('credit alert offered', false, await msg());
 ck('nothing saved or sent', await count()===before, [before, await count()]);
 ck('no page errors', errs.length===0, errs); await b.close(); process.exit(fail?1:0); })();
