// Every employee can ask Blaze: taught answers, prices, stock, own sales and hours. Never the shop's money, other people's records or a change.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(c?'':'  -> '+JSON.stringify(x||'').slice(0,400))); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})).newPage(); p.setDefaultTimeout(8000); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await boot(p,{demo:true});
 await p.evaluate(async()=>{ const T=window.__t,R=T.refs,n=new Date().toISOString();
  await R.products.doc('sug').set({name:'Sugar 1kg',sellPrice:25,costPrice:18,stockQty:3,lowStock:5,createdAt:n}); await R.customers.doc('o1').set({name:'Petrus Nel',phone:'0810000000',balance:512,createdAt:n});
  for(const [id,role] of [['c','cashier'],['s','stockclerk'],['h','hr'],['f','finance'],['a','accountant']]) await R.users.doc('j_'+id).set({name:'J '+id,role,active:true,consentAt:n,createdAt:n,passHash:'x'});
  for(const [k,who,v] of [['s1','J c',40],['s2','Founder',777]]) await R.sales.doc(k).set({receiptNo:k,cashierName:who,items:[{productId:'sug',name:'Sugar 1kg',qty:1,unitPrice:v,cost:5,lineTotal:v}],subtotal:v,total:v,paymentMethod:'cash',amountTendered:v,change:0,createdAt:n});
  await R.clockLogs.doc('cl').set({userId:'j_c',userName:'J c',inAt:new Date(Date.now()-60000).toISOString(),outAt:null,createdAt:n});
  for(const q of ['when I ask what time do we open, say 8 in the morning','when I ask who has the shop key, say Anna']){ const r=T.docSmartParse(q); if(q.includes('key')) window._line=r.lines.join(' '); await r.confirm(); }
  await T.docSmartParse('the takings thing means the same as how much did I sell today').confirm(); });
 await p.waitForTimeout(500);
 ck('the owner is told that everyone can ask it', /Everyone who works in this shop/.test(await p.evaluate(()=>window._line)));
 await p.evaluate(()=>window.__t.pcBlaze('who owes me money')); await p.evaluate(()=>{ const T=window.__t; T.pcBzTalk().push({id:'x',bz:1,body:'OWNER SECRET',fromId:'pesa-ai',to:'me',createdAt:new Date().toISOString(),readBy:{}}); });
 const as=async(id,role)=>{ await p.evaluate(([id,role])=>{ document.querySelectorAll('.overlay,.drawer-overlay').forEach(o=>o.remove()); const T=window.__t; T.State.session={userId:'j_'+id,name:'J '+id,role}; T.saveSessionLocal('j_'+id); T.State.tab='me'; T.checkAuthAndRoute(); },[id,role]); await p.waitForTimeout(500);
  if(await p.$('#cnAgree')){ await p.evaluate(()=>{ const g=document.querySelector('#cnAgree'); if(!g.checked) g.click(); document.querySelector('#cnAccept').click(); }); await p.waitForTimeout(400); } await p.evaluate(()=>window.__t.setTab('me')); await p.waitForTimeout(300); };
 const A=q=>p.evaluate(q=>{ const r=window.__t.pcBlaze(q); return r.text+(r.run?' RUN':'')+(r.confirm?' CONFIRM':''); },q);
 const T=async(who,q,re,no)=>{ const r=await A(q); ck(who+': '+q, re.test(r)&&!(no&&no.test(r)), r); };
 await as('c','cashier');
 for(const [q,re,no] of [['what time do we open?',/^8 in the morning$/],['do you know who has the shop key',/^Anna$/],['price of sugar',/Sugar 1kg: N\$25/],['what is running low',/Sugar 1kg: 3/],['my sales today',/today: 1, N\$40\.00/,/777|817/],['how much did I sell today',/N\$40\.00/,/777|817/],['the takings thing',/N\$40\.00|Only the owner/,/777|817/],['my hours',/clocked in since/],['2.5 x 4',/= 10$/],['1,000 x 5',/= 5000$/],['change for 85 from 100',/N\$15/],['how do I give a discount',/manager or the owner must approve|cart first/],['the customer wants his money back',/manager or the owner|no sale/i],['hello',/I am here/],['open till',/Opening Till.*RUN/],
  ['who owes me money',/Only the owner/,/Petrus|512/],['how much does Petrus owe',/Only the owner/,/512/],['what is my profit',/Only the owner/],['total sales today',/Only the owner/,/777|817/],['how much is payroll',/Only the owner/],['add 20 sugar to stock',/cannot change records/,/CONFIRM/],['Petrus paid 200',/./,/CONFIRM|512/],['change price of sugar to 1',/cannot change records/],['phone number of Petrus',/./,/0810000000/],['when I ask who is boss, say me',/./,/CONFIRM|remember this/i],['what did I teach you',/./,/shop key/],['book a room for Maria',/do not know/]]) await T('cashier',q,re,no);
 await as('s','stockclerk'); await T('stock clerk','what is running low',/Sugar/); await T('stock clerk','open stock',/Opening Stock.*RUN/); await T('stock clerk','open sell',/./,/Opening Sell/); await T('stock clerk','what time do we open',/^8 in/);
 await as('h','hr'); await T('HR','what time do we open',/^8 in/); await T('HR','who worked today',/Only the owner|own dashboard/); await T('HR','what is the profit',/Only the owner/); await T('HR','my leave',/Opening My leave.*RUN/);
 await as('f','finance'); await T('finance','what is the profit',/own dashboard.*RUN/); await as('a','accountant'); await T('accountant','how much vat must we pay',/own dashboard.*RUN/);
 // on the screen, for each job
 for(const [id,role] of [['c','cashier'],['s','stockclerk'],['h','hr'],['f','finance'],['a','accountant']]){ await as(id,role); ck(role+': the Blaze button is on the dashboard', await p.isVisible('#content [data-me="blaze"]')); }
 await as('c','cashier'); if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'1.png'}); await p.click('#content [data-me="blaze"]'); await p.waitForSelector('#mvText');
 ck('the owner\'s talk with Blaze is not shown to the next person', !(await p.innerText('.overlay >> nth=-1')).includes('OWNER SECRET'));
 await p.fill('#mvText','what time do we open'); await p.press('#mvText','Enter'); await p.waitForTimeout(400); if(!/8 in the morning/.test(await p.innerText('.overlay >> nth=-1'))){ await p.locator('#mvSend').click().catch(()=>{}); await p.waitForTimeout(400); }
 ck('he answers on the screen', /8 in the morning/.test(await p.innerText('.overlay >> nth=-1'))); if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'2.png'});
 await p.fill('#mvText','open till'); await p.press('#mvText','Enter'); await p.waitForTimeout(300); if(await p.$('#mvSend')) await p.click('#mvSend').catch(()=>{}); await p.waitForTimeout(1300); ck('he opens the page he names', await p.evaluate(()=>window.__t.State.tab)==='till', await p.evaluate(()=>window.__t.State.tab));
 await p.evaluate(async()=>{ await window.__t.refs.settings.set({agentOff:true},{merge:true}); window.__t.State.settings.agentOff=true; window.__t.setTab('me'); }); await p.waitForTimeout(300); ck('switched off by the owner: no button for staff either', !(await p.$('#content [data-me="blaze"]')));
 ck('no page errors', !errs.length, errs); console.log(fail?fail+' FAILED':'ALL PASS'); await b.close(); process.exit(fail?1:0); })().catch(e=>{ console.log('FAIL crash', e.message.slice(0,500), (e.stack||'').match(/_t.js:\d+:\d+/)); process.exit(1); });
