// Watch Blaze work: with the switch on, Blaze does a sale on the real Sell screen with a caption and a ring, and Stop ends it.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.click('.ag-more > summary'); await p.waitForSelector('#agWatch');
 await p.check('#agWatch'); ck('the switch is saved', await p.evaluate(()=>JSON.parse(localStorage.getItem('pesa_ai_v1')||'{}').watch===true));
 const info=await p.evaluate(()=>{ const t=window.__t, S=t.State, ps=S.products.filter(x=>x.sellPrice>0&&x.stockQty>3); window.__A=ps[0]; window.__B=ps[1]; window.__sb=S.sales.length; window.__q0=S.sales.length;
   const r=t.docsAiParse('sell 1 '+ps[0].name.toLowerCase()+' and 2 '+ps[1].name.toLowerCase()+' cash'); window.__r=r; return r.text; });
 await p.evaluate(()=>window.__r.confirm()); 
 await p.waitForSelector('#agWatchOv',{timeout:3000,state:'attached'});
 const seen=new Set(); let ring=false;
 for(let i=0;i<60;i++){ const s=await p.evaluate(()=>{ const o=document.getElementById('agWatchSay'); const r=document.getElementById('agWatchRing'); return [o&&o.textContent, r&&r.style.display==='block']; }); if(s[0]) seen.add(s[0]); if(s[1]) ring=true; if(!(await p.$('#agWatchOv'))) break; await p.waitForTimeout(250); }
 await p.waitForTimeout(500);
 const res=await p.evaluate(()=>{ const S=window.__t.State, last=S.sales.slice().sort((a,b)=>a.createdAt<b.createdAt?1:-1)[0]; return { sold:S.sales.length-window.__sb, items:last&&last.items.map(i=>i.qty).join(), method:last&&last.paymentMethod, cart:S.cart.length, tab:S.tab, ov:!!document.getElementById('agWatchOv') }; });
 ck('captions show each step (Sell, picking, cart, charge, confirm)', [...seen].some(x=>/Opening Sell/.test(x))&&[...seen].some(x=>/^Picking /.test(x))&&[...seen].some(x=>/Opening the cart/.test(x))&&[...seen].some(x=>/Confirming the sale/.test(x)), [...seen]);
 ck('a ring is shown around what Blaze taps', ring);
 ck('Blaze opens the receipt preview step so the owner can confirm', [...seen].some(x=>/receipt preview/.test(x)), [...seen]);
 ck('the sale was recorded through the real screens, 1 and 2 of two products, cash', res.sold===1&&res.items==='1,2'||res.items==='2,1', res);
 ck('the overlay is gone and the cart is empty afterwards', !res.ov&&res.cart===0, res);
 // stop
 const s2=await p.evaluate(async()=>{ const t=window.__t, S=t.State; window.__r2=t.docsAiParse('sell 20 products'); await window.__r2.confirm(); return S.sales.length; });
 await p.waitForSelector('#agWatchStop'); await p.click('#agWatchStop'); await p.waitForTimeout(2500);
 const s3=await p.evaluate(()=>({ ov:!!document.getElementById('agWatchOv'), sales:window.__t.State.sales.length }));
 ck('Stop ends it before the sale is charged', !s3.ov&&s3.sales===s2, [s2,s3]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
