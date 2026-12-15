// Blaze: cash up the till, birthdays, loyalty, profit and loss in plain words.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,600):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  const A=S.products.filter(x=>x.sellPrice>0)[0];
  const savedTill=S.till.current; S.till.current=null; o.no=P('close my till');
  S.till.current={id:'tt1',openingFloat:100,cashierName:'Owner',openedAt:new Date().toISOString()};
  S.sales=[{id:'s1',tillId:'tt1',total:200,paymentMethod:'cash',createdAt:new Date().toISOString(),items:[{productId:A.id,name:A.name,qty:1,unitPrice:200,lineTotal:200}]},{id:'s2',tillId:'tt1',total:50,paymentMethod:'card',createdAt:new Date().toISOString(),items:[{productId:A.id,name:A.name,qty:1,unitPrice:50,lineTotal:50}]}];
  o.ask=P('cash up'); o.exact=P('counted 300 in the drawer'); o.short=P('counted 280 in the till'); o.over=P('i counted 310 in the drawer and paid out 10');
  o.short.confirm(); await z(1200); o.opened=!!document.getElementById('tcCounted'); o.filled=document.getElementById('tcCounted')&&document.getElementById('tcCounted').value; o.res=document.getElementById('tcResult')&&document.getElementById('tcResult').textContent; o.closed=S.till.current&&S.till.current.status;
  try{ document.querySelector('.modal-bg,.sheet-bg')&&0; closeModal(); }catch(e){} await z(300);
  S.customers=[{id:'c1',name:'Maria Shikongo',phone:'0812222222',balance:0,points:600,pointsEarnedTotal:600},{id:'c2',name:'Peter Nghi',phone:'',balance:0,points:20,pointsEarnedTotal:20}];
  const td=new Date(), mon=['January','February','March','April','May','June','July','August','September','October','November','December'][td.getMonth()];
  o.bd0=P('birthday messages'); o.bd=P('Maria Shikongo birthday is '+td.getDate()+' '+mon); o.bdText=o.bd&&o.bd.text; if(o.bd&&o.bd.confirm) o.bd.confirm();
  o.bd1=P('birthdays today'); if(o.bd1&&o.bd1.confirm){ o.bd1.confirm(); await z(900); o.bdSheet=document.querySelector('#dsT0')&&document.querySelector('#dsT0').value; document.querySelector('#dsX')&&document.querySelector('#dsX').click(); }
  o.bdBad=P('Maria Shikongo birthday is soon');
  o.ly=P('loyalty'); o.gold=P('silver customers');
  const pl=P('did i make a profit this month'); o.pl=pl&&pl.text; if(pl&&pl.confirm){ o.plRes=await pl.confirm(); o.plSheet=!!document.querySelector('.sheet,.modal,[id^=df]'); }
  S.till.current=savedTill; return o; });
 ck('no open till is said plainly', r.no&&/No till is open/.test(r.no.text), r.no);
 ck('cash up tells the expected cash', r.ask&&/should hold N\$300\.00/.test(r.ask.text), r.ask);
 ck('variances: balanced, short and over with a payout', /It balances/.test(r.exact.text)&&/short by N\$20\.00/.test(r.short.text)&&/over by N\$20\.00/.test(r.over.text), [r.exact.text,r.short.text,r.over.text]);
 ck('the close screen opens with the count filled in and the till is NOT closed', r.opened&&r.filled==='280'&&/short|Cash is/i.test(r.res||'')&&r.closed!=='closed', [r.opened,r.filled,r.res,r.closed]);
 ck('a birthday is saved only after confirm, then listed and written', /personal details/.test(r.bdText)&&r.bd1&&/Maria Shikongo/.test(r.bd1.text)&&/Happy birthday Maria/.test(r.bdSheet), [r.bdText,r.bd1&&r.bd1.text,r.bdSheet]);
 ck('a bad birthday date is refused and no birthdays says how to add', r.bdBad&&/did not understand the date/.test(r.bdBad.text)&&r.bd0&&/No birthdays are saved|No customer birthday/.test(r.bd0.text), [r.bdBad,r.bd0]);
 ck('loyalty leaderboard and tier list', r.ly&&/Maria Shikongo has the most points: 600 \(Silver\)/.test(r.ly.text)&&r.gold&&/Maria/.test(r.gold.text), [r.ly&&r.ly.text,r.gold&&r.gold.text]);
 ck('plain profit and loss asks first and answers in plain words or says it could not read the books', r.pl&&/plain words/.test(r.pl)&&typeof r.plRes==='string'&&/(You made a (profit|loss)|could not read the books)/.test(r.plRes), [r.pl,r.plRes]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
