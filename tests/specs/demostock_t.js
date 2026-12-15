// Demo stock for testing: Blaze adds any number of demo products at once and removes them again.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:false});
 const r=await p.evaluate(async()=>{ const t=window.__t; const before=t.State.products.length;
   const a=t.docsAiParse('generate 100 demo products'), no=t.docsAiParse('how do I add demo products'), real=t.docsAiParse('add stock'), rm0=t.docsAiParse('remove the demo stock');
   const msg=await a.confirm(); await new Promise(r=>setTimeout(r,300));
   const demo=t.State.products.filter(p=>p.demo===true), names=new Set(demo.map(p=>p.name)), codes=new Set(demo.map(p=>p.barcode));
   const again=await t.docsAiParse('add 100 demo products').confirm();
   const more=await t.docsAiParse('add 130 demo products').confirm(); await new Promise(r=>setTimeout(r,300));
   const rm=t.docsAiParse('delete the demo stock');
   return { before, asks:a.text.slice(0,40), confirm:!!a.confirm, no:!!no, real:!!(real&&real.confirm&&/demo/.test(real.text)), rm0:rm0&&rm0.text, msg, n:demo.length, uniq:names.size, codes:codes.size, zero:demo.filter(p=>p.stockQty===0).length, low:demo.filter(p=>p.stockQty>0&&p.stockQty<=5).length, bad:demo.filter(p=>!(p.sellPrice>p.costPrice)||!p.name||!p.barcode).length, again, more, total:t.State.products.filter(p=>p.demo).length, rmOpen:!!(rm&&rm.open) }; });
 ck('"generate 100 demo products" asks first', r.confirm&&/^Add 100 demo products/.test(r.asks), r);
 ck('a how question or plain "add stock" is left alone', !r.no&&!r.real, r);
 ck('removing with none there says so', /no demo stock/.test(r.rm0), r.rm0);
 ck('100 demo products are added with unique names and barcodes', r.n===100&&r.uniq===100&&r.codes===100&&/100 demo products added/.test(r.msg), r);
 ck('they have prices above cost, some low stock and some at zero', r.bad===0&&r.zero>0&&r.low>0, r);
 ck('adding again keeps them and a bigger number adds only the new ones', /already/.test(r.again)&&/30 demo products added/.test(r.more)&&r.total===130, r);
 ck('removing opens the manager approval', r.rmOpen, r);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
