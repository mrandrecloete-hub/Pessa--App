// Blaze does the job from natural wording: stock in, one price, selling one product, to a customer, receiving a payment.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t,S=t.State,o={}, z=ms=>new Promise(r=>setTimeout(r,ms)); S.customers=[{id:'c1',name:'Jane Store',phone:'0811111111',balance:120}];
  const pr=S.products.find(x=>x.sellPrice>0&&x.stockQty>5), nm=pr.name, w=nm.split(' ')[0].toLowerCase(), q0=pr.stockQty;
  for(const q of ['add 10 '+w+' to stock','received 10 '+w,'restock '+w+' 10']){ const a=t.docsAiParse(q); o['st:'+q]=a&&a.confirm?a.text:('NO '+(a&&a.text)); }
  const a=t.docsAiParse('add 10 '+w+' to stock'); o.w=w; if(a&&a.confirm) a.confirm(); await z(500); o.after=(S.products.find(x=>x.id===pr.id)||{}).stockQty; o.before=q0;
  const pc=t.docsAiParse('change price of '+w+' to 77'); o.pc=pc&&pc.confirm?pc.text:('NO '+(pc&&pc.text)); if(pc&&pc.confirm) pc.confirm(); await z(500); o.price=(S.products.find(x=>x.id===pr.id)||{}).sellPrice;
  const pc2=t.docsAiParse('set '+w+' price 80'); o.pc2=pc2&&pc2.confirm?'ok':('NO '+(pc2&&pc2.text));
  const s1=t.docsAiParse('sell 2 '+w+' to Jane Store'); o.s1=s1&&s1.confirm?s1.text:('NO '+(s1&&s1.text));
  const s2=t.docsAiParse('sell '+w+' x 3 cash'); o.s2=s2&&s2.confirm?s2.text:('NO '+(s2&&s2.text));
  const s3=t.docsAiParse('sell 2 '+w+' to Jane Store on account'); o.s3=s3&&s3.confirm?s3.text:('NO '+(s3&&s3.text));
  const py=t.docsAiParse('receive payment 100 from Jane Store'); o.py=py&&py.confirm?py.text:('NO '+(py&&py.text));
  const n0=(S.sales||[]).length; if(s1&&s1.confirm) s1.confirm(); await z(1500); o.sold=(t.State.sales||[]).length-n0; o.cust=((t.State.sales||[])[0]||{}).customerId;
  return JSON.parse(JSON.stringify(o)); });
 ck('three ways to add stock are understood', Object.keys(r).filter(k=>/^st:/.test(k)).every(k=>/^Add 10 x /.test(r[k])), r);
 ck('confirming adds the stock', r.after===r.before+10, [r.before,r.after]);
 ck('change price of X to N', /Change the selling price/.test(r.pc)&&r.price===77, [r.pc,r.price]);
 ck('set X price N', r.pc2==='ok', r.pc2);
 ck('sell one product to a customer is understood', /Sell and charge 2 x .*sale to Jane Store/.test(r.s1), r.s1);
 ck('sell X x 3 cash', /Sell and charge 3 x /.test(r.s2), r.s2);
 ck('sell on account', /on account|Sell and charge 2 x .*credit.*Jane Store/.test(r.s3), r.s3);
 ck('receive payment 100 from Jane Store', /Record a payment of N\$100.00 from Jane Store/.test(r.py), r.py);
 ck('the sale is recorded with the customer', r.sold===1 && r.cust==='c1', [r.sold,r.cust]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
