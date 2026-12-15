// Blaze more: summary, expense, customers, margins, cashier watch, change log, customer messages.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  const day=n=>{ const d=new Date(); d.setHours(11,0,0,0); d.setDate(d.getDate()+n); return d.toISOString(); };
  const A=S.products.filter(x=>x.sellPrice>0)[0], B=S.products.filter(x=>x.sellPrice>0)[1];
  S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0812222222',balance:0},{id:'c2',name:'Peter Nghi',phone:'0813333333',balance:0}];
  const mk=(n,c,tot,cash,extra)=>Object.assign({id:'m'+n+c+tot,createdAt:day(n),total:tot,profit:tot*0.3,customerId:c.id,customerName:c.name,cashierName:cash,items:[{productId:A.id,name:A.name,qty:1,unitPrice:tot,lineTotal:tot}]},extra||{});
  S.sales=[mk(-1,S.customers[0],100,'Anna'),mk(-2,S.customers[0],60,'Anna'),mk(-60,S.customers[1],80,'Bob'),mk(-3,S.customers[0],20,'Bob',{refundOf:'x',type:'refund'}),mk(-4,S.customers[0],30,'Bob',{discount:{amount:5}})];
  S.expenses=[{id:'e1',amount:50,category:'Rent',createdAt:day(-1)}];
  o.sum=P('weekly summary'); o.mon=P('monthly summary');
  o.ex=P('record expense 450 for electricity from bank'); o.ex2=P('I paid N$120 for transport'); o.ex0=P('record expense 0 for nothing');
  o.best=P('who are my best customers'); o.lap=P('customers who stopped buying'); o.lapC=!!(o.lap&&o.lap.confirm);
  A.costPrice=10; A.sellPrice=9; B.costPrice=100; B.sellPrice=105; o.mg=P('check my margins');
  o.cw=P('cashier watch');
  S.auditLog=[{id:'a1',action:'update',entityType:'product',summary:'Price of '+A.name+' changed to 9',userName:'Anna',createdAt:day(0)}];
  o.cl=P('who changed the price of '+A.name.toLowerCase()); o.cl2=P('what changed today');
  o.cm=P('message all customers about we are open on Saturday'); o.cm2=P('message my best customers about a new product');
  if(o.cm&&o.cm.confirm){ o.cm.confirm(); await z(900); o.cmSheet=document.querySelector('#dsT0')&&document.querySelector('#dsT0').value; document.querySelector('#dsX')&&document.querySelector('#dsX').click(); }
  if(o.ex&&o.ex.confirm){ o.ex.confirm(); await z(700); } o.expAdded=S.expenses.filter(e=>e.note==='electricity').length;
  o.eod=P('end of day'); return o; });
 ck('weekly and monthly summaries have sales, profit, expenses and an honest note', r.sum&&/Your week/.test(r.sum.text)&&r.sum.lines.some(l=>/Expenses recorded: N\$50/.test(l))&&r.sum.lines.some(l=>/not an accounting statement/.test(l))&&r.mon&&/This month/.test(r.mon.text), r.sum);
 ck('expenses by voice ask first, map the category, and save on confirm', /N\$450/.test(r.ex.text)&&/Electricity/.test(r.ex.text)&&/bank/.test(r.ex.text)&&r.ex2&&/Transport/.test(r.ex2.text)&&!r.ex0&&r.expAdded===1, [r.ex&&r.ex.text,r.ex2&&r.ex2.text,r.ex0,r.expAdded]);
 ck('best customers ranked, lapsed customers found with a message option', r.best&&/Maria/.test(r.best.text)&&r.lap&&/1 customer/.test(r.lap.text)&&r.lapC, [r.best&&r.best.text,r.lap&&r.lap.text]);
 ck('margin check finds below cost and thin margin', r.mg&&/1 product\(s\) sell at or below cost and 1/.test(r.mg.text), r.mg&&r.mg.text);
 ck('cashier watch gives counts and says it proves nothing', r.cw&&r.cw.lines.some(l=>/^Bob: 1 sale\(s\), 1 refund/.test(l))&&/not proof/.test(r.cw.text), r.cw);
 ck('change log answers who changed a price and what changed today', r.cl&&/Anna/.test(r.cl.text+r.cl.lines.join())&&r.cl2&&/1 change/.test(r.cl2.text), [r.cl,r.cl2]);
 ck('customer messages open one editable message per customer with a phone', r.cm&&/2 message/.test(r.cm.text)&&/Maria|Hello/.test(r.cmSheet)&&/open on Saturday/.test(r.cmSheet)&&r.cm2&&/1 message|message\(s\)/.test(r.cm2.text), [r.cm&&r.cm.text,r.cmSheet]);
 ck('end of day report lists sales, payments and expenses', r.eod&&/End of day/.test(r.eod.text)&&r.eod.lines.some(l=>/Expenses recorded today/.test(l)), r.eod);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
