// Blaze answers best sellers, out of stock and expiring soon, and opens a WhatsApp reminder for one customer.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(()=>{ const t=window.__t,S=t.State,o={}; S.customers=[{id:'c1',name:'Jane Store',phone:'0811111111',balance:120},{id:'c2',name:'Maria',phone:'',balance:50},{id:'c3',name:'Paid Up',phone:'081',balance:0}];
  const pr=S.products; pr[0].stockQty=0; pr[0].demo=false; pr[1].expiryDate=t.todayKey(new Date(Date.now()+5*86400000)); pr[1].stockQty=4;
  S.sales=[{id:'s1',createdAt:new Date().toISOString(),total:90,items:[{productId:pr[2].id,name:pr[2].name,qty:6,unitPrice:10,lineTotal:60},{productId:pr[3].id,name:pr[3].name,qty:2,unitPrice:15,lineTotal:30}]}];
  const g=q=>{ const a=t.docsAiParse(q); return a?{text:a.text,lines:a.lines||[],c:!!a.confirm}:null; };
  o.best=g('best selling products'); o.best2=g('top 3 products this week'); o.best3=g('what sells best');
  o.out=g('which products are out of stock'); o.out2=g('what is out of stock');
  o.exp=g('what is expiring soon'); o.exp2=g('products expiring this week');
  o.wa=g('send WhatsApp to Jane Store about payment'); o.wa2=g('remind Jane Store to pay'); o.nophone=g('send WhatsApp to Maria about payment'); o.paid=g('send WhatsApp to Paid Up about payment');
  return JSON.parse(JSON.stringify(o)); });
 ck('best sellers by number sold', r.best&&/best sellers/.test(r.best.text)&&/^1\. /.test(r.best.lines[0])&&/6 sold/.test(r.best.lines[0]), r.best);
 ck('top 3 this week and what sells best', r.best2&&r.best2.lines.length<=3&&r.best2.lines.length>0&&r.best3&&/sellers/i.test(r.best3.text), [r.best2,r.best3]);
 ck('out of stock list', r.out&&/out of stock/.test(r.out.text)&&r.out.lines.length>=1&&r.out2&&r.out2.lines.length>=1, [r.out,r.out2]);
 ck('expiring soon', r.exp&&/expire/.test(r.exp.text)&&r.exp.lines.length>=1&&r.exp2&&r.exp2.lines.length>=1, [r.exp,r.exp2]);
 ck('WhatsApp reminder for one customer asks first', r.wa&&r.wa.c&&/Jane Store/.test(r.wa.text)&&/N\$120/.test(r.wa.lines[0])&&r.wa2&&r.wa2.c, [r.wa,r.wa2]);
 ck('no phone or nothing owed is said plainly', r.nophone&&/no phone number/.test(r.nophone.text)&&r.paid&&/does not owe/.test(r.paid.text), [r.nophone,r.paid]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
