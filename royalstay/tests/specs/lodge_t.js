// The lodge engine: deposits, till, books, refunds, rates, holds, groups, cancellations, housekeeping and reports. It tries to make the totals disagree.
const { chromium } = require('playwright'); const BASE=process.env.PESA_BASE||'http://localhost:8933/index.html';
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); p.setDefaultTimeout(12000); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error'&&/TypeError|ReferenceError/.test(m.text())) errs.push(m.text()); });
 await p.goto(BASE); await p.waitForSelector('#rcCompanyName'); await p.fill('#rcCompanyName','Kudu Lantern Lodge'); await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
 await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.waitForTimeout(1200);
 const ev=(f,a)=>p.evaluate(f,a), shut=()=>ev(()=>window.__t.closeModal()), txt=()=>ev(()=>[...document.querySelectorAll('.sheet')].map(x=>x.innerText).join('\n')), W=n=>p.waitForTimeout(n||250);
 await ev(()=>{ const t=window.__t; t.State.settings.setupHidden=true; const at=new Date().toISOString(); for(const [i,n,r,x] of [['r1','Room 1',850],['r2','Room 2',650],['r3','Tent 3',500,{rateBasis:'person',capacity:4}],['r4','Room 4',700]]) t.vSave('hosRooms',i,Object.assign({name:n,type:'Double',capacity:2,rate:r,status:'clean',active:true,createdAt:at},x||{}));
   const o={id:'till1',cashierName:'T',cashierId:t.State.session.userId,openingFloat:100,openedAt:at,status:'open'}; t.refs.tills.doc('till1').set(o); t.State.till.current=o; });
 await W(500);
 const day=n=>ev(n=>window.__t.vAddDays(window.__t.todayKey(),n),n);
 const set=(id,v)=>ev(([id,v])=>{ const e=document.querySelector('#'+id); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true})); },[id,v]);
 const book=async o=>{ await shut(); await ev(()=>window.__t.openStayForm(null)); await p.fill('#sfGuest',o.g); if(o.ph) await p.fill('#sfPhone',o.ph); await set('sfIn',await day(o.a||0)); await set('sfOut',await day(o.c)); if(o.ad) await set('sfAd',String(o.ad)); if(o.ch) await set('sfCh',String(o.ch)); await set('sfRoom',o.r); if(o.plan) await set('sfPlan',o.plan); if(o.rate!=null) await p.fill('#sfRate',String(o.rate)); if(o.dep){ await p.fill('#sfDep',String(o.dep)); await set('sfDepM',o.m||'cash'); } if(o.hold!=null){ await p.check('#sfHold'); await set('sfHoldD',await day(o.hold)); } if(o.diet) await p.fill('#sfDiet',o.diet); for(const m of o.more||[]) await ev(m=>{ const e=document.querySelector('[data-mr="'+m+'"]'); e.checked=true; e.dispatchEvent(new Event('change')); },m); await p.click('#sfSave'); await W(700); await ev(()=>new Promise(r=>setTimeout(r,400))); };
 const bk=g=>ev(g=>window.__t.vList('hosBookings').filter(x=>x.guestName===g).pop(),g), view=async g=>{ await shut(); await ev(g=>window.__t.openStayView(window.__t.vList('hosBookings').filter(x=>x.guestName===g).pop()),g); await W(100); };
 const act=async k=>{ await p.click('[data-sa="'+k+'"]'); await W(350); }, cust=g=>ev(g=>window.__t.State.customers.find(c=>c.name===g),g);
 const pay=async(m,f)=>{ await p.waitForSelector('#confirmChargeBtn'); if(m) await p.click('[data-pm="'+m+'"]'); if(f) await f(); await p.click('#confirmChargeBtn'); await W(900); }, last=()=>ev(()=>window.__t.State.sales.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0]);
 const till=()=>ev(()=>window.__t.tillTotals('till1'));
 // the books: every journal balances, and what customers owe in the books equals their balances
 const books=async n=>{ await W(300); const r=await ev(async()=>{ const t=window.__t, G=await t.acctGather(), B=t.acctBuild(G); const a={}; let bad=0; B.journals.forEach(j=>{ let d=0; j.lines.forEach(l=>{ d+=l.dr-l.cr; a[l.account]=(a[l.account]||0)+l.dr-l.cr; }); if(d) bad++; }); return {bad,a,owed:G.customersOwed}; }); ck(n+': journals balance and guests’ accounts agree with the books', r.bad===0 && (r.a['1300']||0)===r.owed, r); return r.a; };

 // 1. a deposit is taken once, counted in the till, and comes off the bill
 await book({g:'Hans Muller',ph:'0811112222',r:'r1',c:2,dep:500}); let b1=await bk('Hans Muller');
 ck('booking saved with price per night and deposit', b1.rate===850 && b1.nightly.length===2 && b1.deposit===500 && b1.status==='reserved', b1);
 let t=await till(); ck('cash deposit is in the till today', t.totals.cash===500 && t.stays===500, t);
 let a=await books('after the deposit'); ck('deposit sits in cash on hand', a['1000']===50000, a);
 ck('the guest’s account shows N$500 in hand', (await cust('Hans Muller')).balance===-500);
 await view('Hans Muller'); ck('balance to collect is 1200', /1[, ]?200\.00/.test((await txt()).split('Balance to collect')[1]||''), await txt());
 await act('in'); ck('checked in', (await bk('Hans Muller')).status==='in');
 await act('extra'); await p.fill('#seN','Laundry'); await p.fill('#seQ','2'); await p.fill('#seP','35.50'); await p.click('#seSave'); await W(500);
 await view('Hans Muller'); await act('out'); if(await p.$('#cfOk')) await p.click('#cfOk'); await p.waitForSelector('#advBox div');
 let s=await txt(); ck('the charge screen asks for 1271, not 1771', /1[, ]?271\.00/.test(s) && /Already paid/.test(s), s.slice(0,300));
 ck('the room is not marked dirty before payment', (await ev(()=>window.__t.vRooms().find(r=>r.id==='r1').status))==='clean');
 await pay('card'); s=await last(); ck('one sale of 1771: 1271 by card, 500 from the deposit', s.total===1771 && s.payments.length===2 && s.payments[0].amount===1271 && s.payments[1].method==='credit' && s.payments[1].amount===500, s);
 b1=await bk('Hans Muller'); ck('booking is closed, room needs cleaning, nothing held', b1.status==='out' && b1.paidTotal===1771 && b1.depositUsed===500 && (await ev(()=>window.__t.vRooms().find(r=>r.id==='r1').status))==='dirty', b1);
 ck('the guest’s account is back to zero', (await cust('Hans Muller')).balance===0, await cust('Hans Muller'));
 t=await till(); ck('till: 500 cash, 1271 card, no credit', t.totals.cash===500 && t.totals.card===1271 && t.totals.credit===0 && t.early===500, t); a=await books('after check out'); ck('books: 500 cash, 1271 card', a['1000']===50000 && a['1030']===127100, a);
 const eod=await ev(()=>window.__t.btEodText(window.__t.btEodFigures(window.__t.todayKey()))); ck('end of day tells the same story', /Credit: N\$0\.00/.test(eod) && /Received for stays and the spa today: N\$500\.00/.test(eod), eod);
 // 2. refund of the whole bill: card back on the card, deposit back on the account, then handed over
 await ev(()=>{ const t=window.__t, s=t.State.sales.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0]; t.refundSale(s, s.items.map(i=>({ item:i, qty:i.qty, restock:false })), 'test', 'refund', {id:'x',name:'Boss'}); }).catch(e=>console.log('refund', e.message)); await W(500);
 s=await last(); ck('refund splits the same way', s.type==='refund' && s.total===-1771 && s.payments[0].amount===-1271 && s.payments[1].amount===-500, s);
 ck('500 is owed to the guest again', (await cust('Hans Muller')).balance===-500 && (await bk('Hans Muller')).depositUsed===0); await books('after the refund');
 await view('Hans Muller'); await act('back$'); await p.fill('#sbAmt','600'); await p.click('#sbSave'); ck('cannot give back more than was paid', /more than/.test(await txt())); await p.fill('#sbAmt','500'); await set('sbM','cash'); await p.click('#sbSave'); await W(700);
 t=await till(); ck('giving it back leaves the till cash at zero', t.totals.cash===0 && (await cust('Hans Muller')).balance===0, t); a=await books('after giving it back'); ck('no cash left in the books', (a['1000']||0)===0, a);

 // 3. deposit bigger than the bill, and a stay fully paid in advance
 await ev(()=>window.__t.vPatch('hosRooms','r1',{status:'clean'})); await book({g:'Paid Ahead',r:'r2',c:1,dep:650,m:'bank'}); await view('Paid Ahead'); await act('in'); await view('Paid Ahead'); await act('out'); if(await p.$('#cfOk')) await p.click('#cfOk'); await pay();
 s=await last(); ck('paid in advance: a sale of 650 with nothing more to collect', s.total===650 && s.paymentMethod==='credit' && s.depositUsed===650 && (await cust('Paid Ahead')).balance===0, [s,await cust('Paid Ahead')]); a=await books('paid in advance'); ck('bank transfer is in the bank account', a['1020']===65000, a);
 await ev(()=>window.__t.vPatch('hosRooms','r2',{status:'clean'})); await book({g:'Over Payer',r:'r2',c:1,dep:1000}); await view('Over Payer'); await act('in'); await view('Over Payer'); await act('out'); if(await p.$('#cfOk')) await p.click('#cfOk'); await pay(); await view('Over Payer');
 ck('N$350 too much is still held for the guest', /350\.00/.test((await txt()).split('Still held')[1]||'') && (await cust('Over Payer')).balance===-350, await txt()); await books('paid too much');

 // 4. voucher, split and cents together
 await ev(()=>window.__t.vPatch('hosRooms','r2',{status:'clean'})); await book({g:'Cents',r:'r2',c:3,rate:333.33,dep:100.01,m:'wallet'}); await view('Cents'); await act('in'); await view('Cents'); await act('out'); if(await p.$('#cfOk')) await p.click('#cfOk');
 await p.waitForSelector('#vchOpen'); await p.click('#vchOpen'); await p.fill('#vchCode','V1'); await p.fill('#vchAmt','99.99'); await p.click('#vchApply'); await pay('split',async()=>{ await p.fill('#spCash','300'); await p.fill('#spCard','499.99'); });
 s=await last(); const sum=s.payments.reduce((x,q)=>x+Math.round(q.amount*100),0)+Math.round(s.voucher.amount*100); ck('voucher, cash, card and deposit add up to 999.99', s.total===999.99 && sum===99999 && s.payments.length===3, s); ck('account at zero', (await cust('Cents')).balance===0); await books('voucher and split');

 // 5. cancelling: a fee is kept, the rest goes back
 await book({g:'No Show',r:'r1',a:3,c:5,dep:800}); await view('No Show'); await act('cancel'); await set('scWhy','noshow'); await p.fill('#scFee','900'); await p.click('#scSave'); ck('fee cannot be more than was paid', /cannot be more/.test(await txt())); await p.fill('#scFee','300'); await p.click('#scSave'); await W(1000);
 s=await last(); b1=await bk('No Show'); ck('fee of 300 is a sale, 500 is still the guest’s', s.total===300 && b1.status==='cancelled' && b1.noShow && b1.depositUsed===300 && (await cust('No Show')).balance===-500, [s,b1,await cust('No Show')]); await books('cancellation');
 ck('the nights are free again', await ev(async()=>{ const t=window.__t, d=t.todayKey(); return t.vRoomFree('r1',t.vAddDays(d,3),t.vAddDays(d,5)); }));

 // 6. rates: season, special rate, per person, children
 const q=await ev(()=>{ const t=window.__t, d=t.todayKey(), A=n=>t.vAddDays(d,n); t.lgSet({ seasons:[{id:'s1',name:'High',from:A(11),to:A(12),pct:20}], plans:[{id:'p1',name:'Residents',pct:80,add:0,meals:''},{id:'p2',name:'Dinner',pct:100,add:150,meals:'dbb'}], childPct:50, singlePct:25 }); const r1=t.vRooms().find(r=>r.id==='r1'), r3=t.vRooms().find(r=>r.id==='r3');
   return { season:t.lgQuote(r1,A(10),A(13),'',2,0), res:t.lgQuote(r1,A(10),A(12),'p1',2,0).total, din:t.lgQuote(r1,A(20),A(21),'p2',2,1).total, pp:t.lgQuote(r3,A(20),A(21),'',2,1).total, one:t.lgQuote(r3,A(20),A(21),'',1,0).total }; });
 ck('season of 20% on two of three nights: 850 + 1020 + 1020', q.season.total===2890 && q.season.nightly.length===3, q); ck('resident rate 80%: 680 + 816', q.res===1496, q); ck('dinner rate adds 150 a person, half for a child', q.din===850+375, q); ck('per person tent: 2 adults and a child', q.pp===1250, q); ck('one person alone pays 25% more', q.one===625, q);
 await book({g:'Season Guest',r:'r1',a:10,c:13}); await ev(()=>window.__t.lgSet({ seasons:[] })); b1=await bk('Season Guest'); ck('an old booking keeps its price when rates change', (await ev(b=>window.__t.stayFolio(b).room,b1))===2890, b1);

 // 7. holds, groups, double booking, edits keep everything
 await book({g:'Tour Group',r:'r1',a:20,c:22,more:['r2','r4'],dep:200,m:'bank',diet:'No nuts'}); const g=await ev(()=>window.__t.vList('hosBookings').filter(x=>x.guestName==='Tour Group')); ck('three rooms for one group, the payment once', g.length===3 && new Set(g.map(x=>x.groupId)).size===1 && g.reduce((x,y)=>x+y.deposit,0)===200, g.length);
 await shut(); await ev(()=>window.__t.openStayForm(null)); await p.fill('#sfGuest','Clash'); await set('sfIn',await day(21)); await set('sfOut',await day(23)); await set('sfRoom','r1'); await p.click('#sfSave'); await W(); ck('the same room cannot be booked twice', /already booked/.test(await txt()) && !(await bk('Clash')));
 await book({g:'Maybe',r:'r1',a:30,c:31,hold:2}); await view('Maybe'); ck('a hold shows until when', /only held/.test(await txt())); await act('confirm'); ck('hold confirmed', (await bk('Maybe')).hold===false);
 const old=g[0]; await shut(); await ev(id=>window.__t.openStayForm(window.__t.lgBk(id)),old.id); await p.fill('#sfNotes','Late'); await p.click('#sfSave'); await W(600); const now=await ev(id=>window.__t.lgBk(id),old.id); ck('an edit keeps payments, group, nightly prices and who made it', now.notes==='Late' && now.groupId===old.groupId && now.deposit===old.deposit && JSON.stringify(now.nightly)===JSON.stringify(old.nightly) && Object.keys(now).some(k=>/^pm_/.test(k))===Object.keys(old).some(k=>/^pm_/.test(k)), now);

 // 8. an old booking from before this version, with a deposit nobody posted
 await ev(()=>{ const t=window.__t,d=t.todayKey(); t.refs.customers.doc('co').set({name:'Old Guest',balance:0,createdAt:new Date().toISOString()}); t.vSave('hosBookings','old1',{guestName:'Old Guest',customerId:'co',roomId:'r4',roomName:'Room 4',checkIn:d,checkOut:t.vAddDays(d,1),rate:700,deposit:250,adults:2,status:'in',createdAt:new Date().toISOString()}); t.vSave('hosBookings','old2',{guestName:'Old Out',customerId:'co2',roomId:'r4',roomName:'Room 4',checkIn:t.vAddDays(d,-9),checkOut:t.vAddDays(d,-8),rate:700,deposit:250,status:'out',createdAt:new Date().toISOString()}); }); await W(400);
 await view('Old Guest'); await act('out'); if(await p.$('#cfOk')) await p.click('#cfOk'); await p.waitForSelector('#advBox div'); await pay('cash'); s=await last(); ck('its deposit also comes off the bill now', s.total===700 && s.payments[0].amount===450 && (await cust('Old Guest')).balance===0, s); ck('a stay already closed long ago is left alone', (await ev(()=>window.__t.lgHeld(window.__t.lgBk('old2'))))===0); await books('old booking');

 // 9. activities on the room bill, seats
 await ev(()=>window.__t.lgSet({ acts:[{id:'a1',name:'Sundowner drive',price:300,seats:4}] })); await ev(()=>window.__t.vPatch('hosRooms','r4',{status:'clean'})); await book({g:'Drive Guest',r:'r4',c:1}); await view('Drive Guest'); await act('act'); await p.fill('#afTime','17:00'); await p.click('#afSave'); await W(600); await view('Drive Guest'); ck('the drive is on the room bill', /600\.00/.test(await txt()) && /Sundowner/.test(await txt())); await act('act'); await p.fill('#afTime','17:00'); await p.fill('#afPeople','3'); await p.click('#afSave'); await W(); ck('no more seats than there are', /not enough seats/.test(await txt()));

 // 10. housekeeping, day sheet, reports, pages in the menu
 const pages={ 'v-day':'Guests tonight','v-rates':'Seasons','v-lrep':'Occupancy','v-house':'Inspected','v-guests':'Hans Muller','v-bookings':'Free rooms','v-activities':'Sundowner' };
 for(const k in pages){ await shut(); await ev(k=>window.__t.vertDrawerAction(k),k); await W(300); ck(k+' opens', new RegExp(pages[k],'i').test(await txt()), (await txt()).slice(0,200)); ck(k+' is in the menu', await ev(k=>!!document.querySelector('#appSidebar [data-drawer-row="'+k+'"]'),k)); ck(k+' fits the phone', await ev(()=>{ const s=document.querySelector('.sheet'); return s.scrollWidth<=s.clientWidth+1; }), await ev(()=>{ const s=document.querySelector('.sheet'); return [s.scrollWidth,s.clientWidth]; })); }
 const f=await ev(()=>{ const t=window.__t, d=t.todayKey(); return t.lgFigures(t.vAddDays(d,20),t.vAddDays(d,21)); }); ck('occupancy: 3 of 4 rooms on two nights', f.sold===6 && f.avail===8 && f.occ===0.75 && f.adr===Math.round((850+650+700)/3*100)/100, f);
 const lv=await ev(()=>{ const t=window.__t, d=t.todayKey(); return t.lgFigures(d.slice(0,8)+'01',d); }); ck('levy is worked out on room fees charged less refunds', lv.fees===0+650+650+999.99+700 && lv.levy===Math.round(lv.fees*2)/100, lv);
 ck('no page errors', errs.length===0, errs); await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})().catch(e=>{ console.log('CRASH',e.message.slice(0,600)); process.exit(2); });
