// Everyday questions with no AI switched on: answered from the shop's own records, exact, offline. Also the ones that used to open a wrong page.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,420):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
 await require('./biz_boot.js')(p,{demo:true});
 const say=(q)=>p.evaluate(q=>{ const r=window.__t.docSmartParse(q); return { t:r.text||'', l:(r.lines||[]).join(' | '), c:!!r.confirm, page:r.page||'', open:!!r.open, go:!!r.go }; },q);
 // an empty shop first: honest answers, nothing invented
 let r=await say('did we do better than last week'); ck('no sales yet: says it cannot compare',/cannot compare yet/.test(r.t),r);
 r=await say('how much is in the till now'); ck('no till open is said',/No till is open/.test(r.t),r);
 r=await say('is there anything I should worry about'); ck('it does not open About Pesa',!/About Pesa/.test(r.t)&&!r.open,r);
 // a shop with made up trade: today 100 card (Anna) + 45 cash (Ben), yesterday 60 cash, last week 50; Maria owes 200; Rice finished
 await p.evaluate(async()=>{ const T=window.__t,R=T.refs,day=864e5,n=new Date(); const noon=k=>{ const d=new Date(n.getFullYear(),n.getMonth(),n.getDate()-k,12); return new Date(k===0?Math.min(d.getTime(),n.getTime()):d.getTime()).toISOString(); };
  const sale=(o)=>R.sales.doc().set(Object.assign({items:[{name:'Milk 1L',qty:1,price:o.total}],cost:o.total/2,status:'completed'},o));
  await sale({total:100,paymentMethod:'card',cashierName:'Anna',createdAt:noon(0)}); await sale({total:45,paymentMethod:'cash',cashierName:'Ben',createdAt:noon(0)});
  await sale({total:60,paymentMethod:'cash',cashierName:'Ben',createdAt:noon(1)}); await R.customers.doc().set({name:'Maria',balance:200,createdAt:noon(3)});
  const rice=T.State.products.find(x=>/^Rice/.test(x.name)); await R.products.doc(rice.id).set(Object.assign({},rice,{stockQty:0})); });
 await p.waitForTimeout(900);
 r=await say('who hasnt paid me yet'); ck('who has not paid',/200/.test(r.t+r.l)&&/Maria/.test(r.t+r.l),r);
 r=await say('how much does Maria still owe'); ck('one customer, with the word still',/200/.test(r.t+r.l)&&!/could not find/.test(r.t),r);
 r=await say('whats finished on the shelf'); ck('finished goods',/Rice 2kg/.test(r.t)&&/^1 product is/.test(r.t),r);
 r=await say('do we still have milk'); ck('do we still have milk',/^Yes\. Milk 1L: \d+ in stock/.test(r.t)&&/21\.99/.test(r.l),r);
 r=await say('do we have rice'); ck('a finished product says No',/^No\. Rice 2kg is finished/.test(r.t),r);
 r=await say('het ons nog melk'); ck('the same in Afrikaans',/Milk 1L/.test(r.t),r);
 r=await say('do we have caviar'); ck('a product that is not there is said, not guessed',/do not see "caviar"/.test(r.t),r);
 r=await say('price of rice 2kg?'); ck('price of a product',/45\.00/.test(r.t),r);
 r=await say('who sold the most today'); ck('best seller among staff',/^Anna sold the most today: N\$100\.00/.test(r.t)&&/Ben: N\$45\.00/.test(r.l),r);
 r=await say('how many people paid by card this week'); ck('card payments',/^1 sale this week was paid by card/.test(r.t)&&/N\$100\.00/.test(r.t),r);
 r=await say('how was business yesterday'); ck('yesterday',/N\$60\.00 yesterday, from 1 sale\b/.test(r.t),r);
 r=await say('any refunds today'); ck('no refunds',/No refunds/.test(r.t),r);
 r=await say('is there anything I should worry about'); ck('what needs attention: stock and debt',/Rice 2kg/.test(r.l)&&/N\$200\.00/.test(r.l),r);
 r=await say('am i making money this month'); ck('making money means profit',!/not sure|did not understand/.test(r.t)&&/profit/i.test(r.t+r.l),r);
 for(const [q,a] of [['what is 15% of 2340','351'],['830 + 18','848'],['what is 12 x 4.5','54'],['calculate 1,200 / 4','300'],['0.1 + 0.2','0.3']]){ r=await say(q); ck('sum: '+q,new RegExp('(is|=) '+a.replace('.','\\.')+'\\.?$').test(r.t),r); }
 r=await say('2026-12-01'); ck('a date is not a sum',!/=/.test(r.t),r);
 r=await say('tell me a joke'); ck('a joke',/till/.test(r.t),r);
 r=await say('goeie more, hoe gaan dit'); ck('an Afrikaans greeting',/Goeie dag/.test(r.t),r);
 r=await say('what can you do for me'); ck('what he can do',/confirm before anything/.test(r.l),r);
 r=await say('how do i make my customers happier'); ck('advice, not the Sell page',!r.open&&/three things/i.test(r.t),r);
 r=await say('Maria paid me 200 cash'); ck('a payment waits for Confirm',r.c&&/200/.test(r.t)&&/Maria/.test(r.t),r);
 r=await say('i paid 350 for petrol today, write it down'); ck('an expense, without the extra words',r.c&&/350/.test(r.t)&&!/write it down/.test(r.t),r);
 r=await say('throw away 3 milk, they are sour'); ck('wastage finds Milk 1L, sees it is spoilage and opens the filled in form',/3 x Milk 1L \(spoilage\)/.test(r.t),r);
 r=await say('maak n faktuur vir Maria vir 5 brood'); ck('an Afrikaans invoice with an Afrikaans product word',r.c&&/5 x Brown Bread/.test(r.t+r.l),r);
 r=await say('Lukas paid me 200 cash'); ck('a payer who is not a customer is said',/could not find a customer called Lukas/.test(r.t)&&!r.c,r);
 await p.evaluate(()=>window.__t.aiSave({web:false}));   // with the web on, a price that is not on the list goes to the web
 r=await say('price of sugar 2kg?'); ck('a price for something not on the list',/do not see "sugar 2kg"/.test(r.t),r);
 // what worked before must still work
 for(const [q,re] of [['make an invoice for Maria for 3 bread',/Brown Bread/],['add 20 bread to stock',/40 to 60/],['how much did I sell today',/145/],['who owes me',/Maria|200/],['add expense 150 for transport',/150/]]){ r=await say(q); ck('still works: '+q,re.test(r.t+r.l),r); }
 // staff who may not see the figures do not get them this way
 const st=await p.evaluate(async()=>{ const T=window.__t; await T.refs.users.doc('u9').set({name:'Sam',role:'cashier',active:true,createdAt:new Date().toISOString()}); await new Promise(r=>setTimeout(r,400)); const o=T.State.session; T.State.session=Object.assign({},o,{userId:'u9',role:'cashier',name:'Sam'}); const x={}; for(const q of ['who sold the most today','how was business yesterday','is there anything i should worry about']){ try{ const a=T.docSmartParse(q); x[q]=(a.text||'')+(a.lines||[]).join(' '); }catch(e){ x[q]='err '+e.message; } } T.State.session=o; return x; }); ck('a cashier does not get the figures',!/N\$\s?\d*[1-9]/.test(JSON.stringify(st)),st);
 ck('no page errors',errs.length===0,errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})().catch(e=>{ console.log('  FAIL',e.message.slice(0,400)); process.exit(1); });
