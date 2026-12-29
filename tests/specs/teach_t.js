// The owner teaches Blaze in Pesa: everyday shop words, answers and sentences. Kept with this shop only, Confirm is never skipped, no lodge words.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?'  -> '+JSON.stringify(x||'').slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})).newPage(); p.setDefaultTimeout(9000); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true}); const W=n=>p.waitForTimeout(n||500);
 await p.evaluate(async()=>{ const t=window.__t, at=new Date().toISOString(); await t.refs.suppliers.doc('s1').set({name:'Namib Mills'}); await t.refs.products.doc('low1').set({name:'Sugar 1kg',sellPrice:25,costPrice:18,stockQty:3,lowStock:5,supplierId:'s1'}); await t.refs.products.doc('cc').set({name:'Coca Cola 500ml',sellPrice:15,costPrice:9,stockQty:40,lowStock:5});
  await t.refs.products.doc('wb').set({name:'White Bread',sellPrice:18,costPrice:12,stockQty:6,lowStock:2}); await t.refs.customers.doc('o1').set({name:'Petrus Nel',phone:'0810000000',balance:500,creditLimit:1000}); await t.refs.customers.doc('o2').set({name:'Selma Iita',phone:'',balance:0}); await t.refs.users.doc('u9').set({name:'Anna Haimbodi',role:'cashier',active:true}); await t.refs.clockLogs.doc('c1').set({userId:'u9',userName:'Anna Haimbodi',inAt:at,outAt:null,createdAt:at}); });
 await W(700);
 const say=q=>p.evaluate(q=>{ const t=window.__t; t.docSmartParse('cancel'); const r=t.docSmartParse(q)||{text:'none'}; return [r.text].concat(r.lines||[],(r.choices||[]).map(c=>'<'+c[0]+'>'),r.confirm?'CONFIRM':'',r.run?'RUN':'',r.page||'').join(' | '); },q);
 const T=async(q,re,no)=>{ const r=await say(q); ck(q, re.test(r)&&!(no&&no.test(r)), r); };
 for(const [q,re,no] of [['sugar is finished',/still shows 3.*Set it to 0/,/CONFIRM/],['20 sugar came in',/Add 20 x Sugar.*CONFIRM/],['add 5 to sugar stock',/from 3 to 8.*CONFIRM/],['add 5 to bread stock',/Which product.*Brown Bread.*White Bread/],['someone stole 2 sugar',/theft.*CONFIRM/],['sugar is broken',/How many/],['make sugar cheaper',/new price of Sugar/],['do we still have coke',/Coca Cola 500ml: 40/],
  ['what does Petrus owe us',/Petrus Nel owes you N\$500/],['did Petrus pay',/owes you N\$500/],['is Selma paid up',/owes you nothing/],['Petrus gave me 100 cash',/payment of N\$100.*CONFIRM/],['got 150 from Petrus by card',/payment of N\$150.*CONFIRM/],['Petrus wants to pay',/How much did they pay/],['Petrus wants a statement',/statement of account for Petrus.*CONFIRM/],['remind Petrus to pay',/reminder for Petrus.*CONFIRM/],['phone number of Petrus',/0810000000/],['call Selma',/number/i],['phone number of Selma',/number/i],['Johanna is a new customer',/Add customer Johanna\?.*CONFIRM/],
  ['is the till open',/No till is open/],['who worked today',/Clocked in that day: 1.*Anna/],['is Anna at work',/clocked in since/],['what is my profit',/profit of N\$|Profit/,/You sell for N\$100/],['the internet is down',/keep selling/],['where do I change the logo',/logo/i,/fuel/],['suiker is klaar',/Sugar 1kg/],['wat kos suiker',/N\$25/],['Petrus wil betaal',/How much did they pay/],['wer schuldet mir geld',/owes you N\$500/],['add product brood price 18',/Add product Brood/]]) await T(q,re,no);
 // questions are never an action, and lodge words are not Pesa's
 for(const q of ['is the sugar finished','did Petrus pay','which rooms are free tonight','book a room for Maria','check in Hans','the shower is broken']){ const r=await say(q); ck('nothing to confirm: '+q, !/CONFIRM/.test(r)&&!/check in|occupancy|guest/i.test(r), r); }
 // teaching on his page
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForSelector('#agQ'); await W(500);
 const ask=async q=>{ await p.fill('#agQ',q); await p.click('#agGo'); await W(900); return p.innerText('.overlay .sheet >> nth=-1'); };
 const mem=()=>p.evaluate(()=>((window.__t.State.settings.blazeMem||{}).taught||[]).length);
 const press=async s=>{ await p.locator('.overlay button:visible',{hasText:s}).last().click(); await W(900); return p.innerText('.overlay .sheet >> nth=-1'); };
 let x=await ask('what time do we open'); ck('he offers to learn it', /Teach me the answer/.test(x), x.slice(-600));
 if(process.env.SHOT) await p.screenshot({path:process.env.SHOT}); await press('Teach me the answer'); x=await ask('8 in the morning, Sundays 9'); ck('shows it before saving', /Must I remember this/.test(x)&&await mem()===0, x.slice(-500));
 x=await press('Confirm'); ck('taught', await mem()===1&&/I will remember it/.test(x), x.slice(-400));
 await T('What time do we open?',/^8 in the morning, Sundays 9/); await T('blaze what time do we open tomorrow',/8 in the morning/);
 const conf=q=>p.evaluate(async q=>{ const t=window.__t; const r=t.docSmartParse(q); const o=r.text+' | '+(r.lines||[]).join(' | '); if(r.confirm) await r.confirm(); return o; },q);
 await conf('as ek vra waar is die sleutel, sê by Anna'); await T('waar is die sleutel',/^by Anna/);
 x=await conf('when I ask how much did I sell today, say ask me later'); ck('warns when his own records answer it', /from your own records/.test(x), x); await conf('unlearn: how much did I sell today'); await T('how much did I sell today',/Sales for today/);
 // a sentence that means another one still asks
 await ask('who has the shop key'); x=await say('what did you not understand'); ck('a question he missed is kept to be taught', /who has the shop key/.test(x), x);
 await conf('Petrus did the thing means the same as Petrus paid 200'); await T('Petrus did the thing',/payment of N\$200.*CONFIRM/); ck('nothing paid while teaching', await p.evaluate(()=>window.__t.State.customers.find(c=>c.id==='o1').balance)===500);
 for(const q of ['when I ask my pin, say 4321','learn: owner password = hello123','remember that my card number is 4111 1111 1111 1111']){ const r=await say(q); ck('not kept: '+q.slice(0,22), /do not keep/.test(r)&&!/CONFIRM/.test(r), r); }
 // his older memory still works next to it
 await T('when I say zola I mean Coca Cola 500ml',/Learned/); await T('when I say close up, do end of day then show debtors',/routine "close up".*CONFIRM/); await conf('remember that we close at 5 on Saturdays');
 await T('what did I teach you',/what time do we open: 8 in the morning.*Forget/); ck('nickname kept beside it', await p.evaluate(()=>window.__t.State.settings.blazeMem.alias.zola)==='Coca Cola 500ml');
 await W(900); await p.reload(); await W(2500); ck('still knows it after closing the app', await mem()===3, await mem());
 ck('nothing is written for another app', await p.evaluate(()=>!Object.keys(localStorage).some(k=>/^rsi:/.test(k))));
 ck('no page errors', !errs.length, errs); console.log(fail?fail+' FAILED':'ALL PASS'); await b.close(); process.exit(fail?1:0); })().catch(e=>{ console.log('FAIL crash', e.message.slice(0,500), (e.stack||'').match(/_t.js:\d+:\d+/)); process.exit(1); });
