// "sell 20 products": Blaze marks that many products and records one sale.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State;
   await t.docsAiParse('add 100 demo products').confirm(); await new Promise(r=>setTimeout(r,400));
   const salesBefore=S.sales.length, stockBefore=S.products.reduce((s,x)=>s+(x.stockQty||0),0);
   const a=t.docsAiParse('sell 20 products');
   const none=t.docsAiParse('sell 2 bread'), how=t.docsAiParse('how do I sell 20 products');
   await a.confirm(); await new Promise(r=>setTimeout(r,1200));
   const s=S.sales[S.sales.length-1]||S.sales[0];
   const mine=S.sales.length>salesBefore? S.sales.filter(x=>x.items&&x.items.length===20)[0]:null;
   return { text:a.text, lines:a.lines.length, none:!!(none&&none.confirm&&/^Sell \d+ /.test(none.text)), how:!!(how&&how.confirm), added:S.sales.length-salesBefore, items:mine&&mine.items.length, method:mine&&mine.paymentMethod, qtyOk:mine&&mine.items.every(i=>i.qty===1), uniq:mine&&new Set(mine.items.map(i=>i.productId)).size, cart:S.cart.length, stockDrop:stockBefore-S.products.reduce((s,x)=>s+(x.stockQty||0),0), total:mine&&mine.total }; });
 ck('"sell 20 products" asks first with a list and the total', /^Sell 20 (demo )?products/.test(r.text)&&r.lines===7, r);
 ck('"sell 2 bread" and a how question are not taken', !r.none&&!r.how, r);
 ck('one sale with 20 different products, one of each, is recorded', r.added===1&&r.items===20&&r.qtyOk&&r.uniq===20&&r.method==='cash', r);
 ck('the cart is empty afterwards and 20 units came off the stock', r.cart===0&&r.stockDrop===20, r);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
