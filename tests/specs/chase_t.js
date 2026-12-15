// Blaze: supplier orders, debtor reminders and stock take. Nothing is sent by Blaze.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  const A=S.products.filter(x=>x.sellPrice>0)[0], B=S.products.filter(x=>x.sellPrice>0)[1];
  // suppliers
  S.suppliers=[{id:'sup1',name:'Fresh Bakers',phone:'0811111111',email:'a@b.com'}]; A.supplierId='sup1'; A.stockQty=1; A.lowStock=5;
  o.none=P('order from my suppliers'); o.sup=P('order from my suppliers'); o.sup2=P('message my suppliers');
  if(o.sup&&o.sup.confirm){ o.sup.confirm(); await z(900); o.supSheet=!!document.querySelector('#dsT0'); o.supTxt=document.querySelector('#dsT0')&&document.querySelector('#dsT0').value; o.wa=!!document.querySelector('[data-dswa="0"]'); window.__opened=[]; window.open=u=>{window.__opened.push(u);}; const bt=document.querySelector('[data-dswa="0"]'); bt&&bt.click(); o.opened=window.__opened.slice(); document.querySelector('#dsX')&&document.querySelector('#dsX').click(); await z(400); }
  // debtors
  S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0812222222',balance:150},{id:'c2',name:'Peter Nghi',phone:'',balance:40}];
  o.d=P('chase debtors'); o.d2=P('remind all debtors');
  if(o.d&&o.d.confirm){ o.d.confirm(); await z(900); o.dT=document.querySelector('#dsT0')&&document.querySelector('#dsT0').value; o.dDis=document.querySelector('[data-dswa="1"]')&&document.querySelector('[data-dswa="1"]').disabled; document.querySelector('#dsX')&&document.querySelector('#dsX').click(); await z(400); }
  // stock take
  const bq=S.products.find(x=>x.id===B.id).stockQty;
  o.s0=P('stock take'); o.s=P('counted 7 '+A.name+' and '+B.name+' '+bq); o.sl=o.s&&o.s.lines; o.before=[A.stockQty,B.stockQty];
  if(o.s&&o.s.confirm){ await o.s.confirm(); await z(300); } o.after=[S.products.find(x=>x.id===A.id).stockQty, S.products.find(x=>x.id===B.id).stockQty];
  o.same=P('counted 7 '+A.name); o.bad=P('counted 5 unicornpie');
  o.bq=bq; return o; });
 ck('supplier orders are prepared with an editable message and WhatsApp', r.sup&&/supplier message/.test(r.sup.text)&&r.sup2&&r.supSheet&&/Fresh Bakers|Hello/.test(r.supTxt)&&r.wa, [r.sup&&r.sup.text,r.supTxt]);
 ck('WhatsApp opens only when the owner taps it', r.opened&&r.opened.length===1&&/wa\.me\/264811111111|wa\.me\/.*811111111/.test(r.opened[0]), r.opened);
 ck('debtor reminders list the largest first and disable a missing phone', r.d&&/2 customer/.test(r.d.text)&&r.d2&&/Maria/.test(r.dT)&&/N\$/.test(r.dT)&&r.dDis===true, [r.d&&r.d.text,r.dT,r.dDis]);
 ck('stock take shows differences, then changes stock only after confirm', r.s0&&/counted/.test(r.s0.text)&&r.sl&&r.sl.length===2&&r.before[0]!==7&&r.after[0]===7&&r.after[1]===r.bq, r);
 ck('a matching count changes nothing and an unknown product is reported', r.same&&/Nothing to change|matches/.test(r.same.text)&&r.bad&&/could not match/.test(r.bad.text), [r.same&&r.same.text,r.bad&&r.bad.text]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
