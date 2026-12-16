// Invoice line: a search box and a tick button above the stock list find a product by name or barcode and fill the line.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const info=await p.evaluate(()=>{ const t=window.__t; const ps=t.State.products; ps[1].barcode='6001234567890'; return { n:ps.length, name:ps[0].name, other:ps[1].name, bc:ps[1].barcode }; });
 await p.evaluate(()=>window.__t.openInvoiceSheet()); await p.waitForSelector('[data-ifpick]'); await p.click('[data-ifpick]'); await p.waitForSelector('[data-ifsearch]',{state:'visible'});
 const opts0=await p.evaluate(()=>document.querySelectorAll('[data-ifitem]').length);
 await p.fill('[data-ifsearch]', info.name.slice(0,4)); await p.waitForTimeout(200);
 const opts1=await p.evaluate(()=>document.querySelectorAll('[data-ifitem]').length);
 ck('the search sits inside the list and narrows it', opts1>=1 && opts1<opts0, [opts0,opts1]);
 await p.click('[data-ifok]'); await p.waitForTimeout(200);
 const a=await p.evaluate(()=>({d:document.querySelector('[data-if="desc"]').value, pr:document.querySelector('[data-if="unitPrice"]').value, s:document.querySelector('[data-ifsearch]').value}));
 ck('the tick button fills the line from the first match', a.d && a.pr && a.s==='', a);
 await p.click('[data-ifpick]'); await p.fill('[data-ifsearch]', info.bc); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
 const c=await p.evaluate(()=>document.querySelector('[data-if="desc"]').value);
 ck('a barcode finds the exact product with Enter', c===info.other, [c,info.other]);
 await p.click('[data-ifpick]'); await p.fill('[data-ifsearch]', 'zzzz-none'); await p.click('[data-ifok]'); await p.waitForTimeout(200);
 ck('nothing found changes nothing', (await p.evaluate(()=>document.querySelector('[data-if="desc"]').value))===info.other);
 ck('the picked product shows on the button', /Demo|demo|,/.test(await p.evaluate(()=>document.querySelector('[data-ifpicklbl]').textContent)));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
