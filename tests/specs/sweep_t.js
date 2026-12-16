// Blaze understands many natural ways of asking for an invoice, quote, statement, letter and report.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage();
 await require('./biz_boot.js')(p,{demo:true});
 const out=await p.evaluate(()=>{ const t=window.__t,S=t.State; S.customers=[{id:'c1',name:'Jane Store',phone:'0811111111',balance:120},{id:'c2',name:'Maria Shikongo',phone:'0822222222',balance:0}];
  const ps=S.products.map(x=>x.name); const a=ps[0].split(' ')[0], b2=ps[1].split(' ')[0];
  const L=[
   [`create an invoice for Jane Store, with ${a} x 5, ${b2} x 5`,/Create invoice for Jane Store/],[`invoice for Jane Store: 5 ${a} and 3 ${b2}`,/Create invoice/],[`make invoice for Jane Store 2 ${a}`,/Create invoice/],
   [`invoice Jane Store 2 ${a} 3 ${b2}`,/Create invoice/],[`create invoice to Jane Store for 4 ${a}`,/Create invoice/],[`bill Jane Store for 3 ${a}`,/Create invoice/],
   [`new invoice for Jane Store with ${a} 5`,/Create invoice/],[`i want an invoice for Jane Store with ${a} x2 and ${b2} x3 due in 7 days`,/Create invoice/],[`invoice for Jane Store with 5 products`,/Create invoice/],
   [`create a quote for Jane Store with ${a} x 5`,/quote for Jane Store/],[`quotation for Maria: ${a} x2`,/quote for Maria/],[`invoice for Jane Store, ${a} 5, ${b2} 2`,/Create invoice/],
   [`can you do an invoice for jane store with ${a} x 5 please`,/Create invoice for Jane Store/],[`generate invoice for Jane Store ${a} x 5 ${b2} x 2`,/Create invoice/],[`create an invoice for Jane Store with all products`,/Create invoice/],
   [`statement for Jane Store`,/statement of account for Jane Store/],[`send statement to Jane Store`,/statement/],[`account statement Jane Store last 30 days`,/last 30 days/],
   [`reminder for Jane Store`,/payment reminder/],[`letter to Jane Store about the new prices`,/letter to Jane Store/],[`notice to staff about opening hours`,/notice/],
   [`report for this month`,/Make the report/],[`sales report for last month`,/Make the report/],[`make a report for november`,/Make the report/]
  ];
  return L.map(function(x){ let r; try{ r=t.docsAiParse(x[0]); }catch(e){ r={text:'ERR '+e.message}; } return { q:x[0], ok:!!(r&&r.confirm&&x[1].test(r.text||'')), text:r&&r.text }; }); });
 out.forEach(o=>ck(o.q.slice(0,70), o.ok, o.text));
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
