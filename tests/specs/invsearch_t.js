// Invoice: one place to pick stock (Pick items from stock). Search by name or barcode, Enter on a barcode ticks the product, Add selected fills lines.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const info=await p.evaluate(()=>{ const ps=window.__t.State.products; ps[1].barcode='9990001112223'; return { name:ps[0].name, other:ps[1].name, bc:ps[1].barcode }; });
 await p.evaluate(()=>window.__t.openInvoiceSheet()); await p.waitForSelector('#invPickBtn');
 ck('no second stock list on the line', (await p.$('[data-ifstock]'))===null && (await p.$('[data-ifpick]'))===null);
 await p.click('#invPickBtn'); await p.waitForSelector('[data-spks]');
 await p.fill('[data-spks]', '99900011'); await p.waitForTimeout(400);
 const nr=await p.evaluate(()=>[...document.querySelectorAll('[data-spkrow] b')].map(x=>x.textContent)); ck('a part of a barcode finds the product', nr.length===1, [nr, info.other]);
 await p.fill('[data-spks]', info.bc); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
 ck('Enter on a barcode ticks it', (await p.evaluate(()=>document.querySelector('[data-spkn]').textContent))==='1');
 await p.click('[data-spkadd]'); await p.waitForTimeout(300);
 const d=await p.evaluate(()=>[...document.querySelectorAll('[data-if="desc"]')].map(x=>x.value));
 ck('Add selected puts the product on the invoice', d.indexOf(info.other)>-1, d);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
