const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
 await p.fill('#rcCompanyName','Saltpan Owl Lodge'); await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
 await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.waitForTimeout(2000);
 const go=async k=>{ await p.evaluate(()=>window.__t.closeModal()); await p.waitForTimeout(150); await p.evaluate(k=>window.__t.vertDrawerAction(k),k); await p.waitForTimeout(500); };
 const text=()=>p.evaluate(()=>[...document.querySelectorAll('.sheet')].pop().innerText);
 const rows=await p.evaluate(()=>[...document.querySelectorAll('#appSidebar [data-drawer-row]')].map(x=>x.getAttribute('data-drawer-row')));
 for(const k of ['v-online','v-bar','v-spa','v-treatments','v-stores','v-eod']) ck('menu has '+k, rows.includes(k), rows);
 await p.evaluate(()=>{ const t=window.__t; t.vSave('hosRooms','r1',{name:'Room 1',type:'Double',rate:800,status:'clean'});
   const add=(id,o)=>{ t.refs.products.doc(id).set(o); if(!t.State.products.find(x=>x.id===id)) t.State.products.push(Object.assign({id},o)); };
   add('beer',{name:'Lager',category:'Beer',costPrice:10,sellPrice:25,stockQty:2}); });
 await p.waitForTimeout(400);
 // online booking: owner saves the number, guest uses the web page, staff paste the message
 await go('v-online'); await p.fill('#obWa','0812345678'); await p.click('#obSaveWa'); await p.waitForSelector('#obLink'); const link=await p.inputValue('#obLink');
 ck('booking link carries the number', link.includes('book.html?n=') && link.endsWith('&w=264812345678'), link);
 const g=await ctx.newPage(); g.on('pageerror',e=>errs.push(e.message)); let sent=''; await g.route('https://wa.me/**',r=>{ sent=r.request().url(); r.fulfill({body:'ok'}); });
 await g.goto(link); await g.click('button'); ck('empty form is refused', (await g.innerText('#msg')).includes('name'));
 const day=n=>{ const d=new Date(Date.now()+n*864e5); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
 await g.fill('#g','Zoë <b>Guest</b>'); await g.fill('#p','0811111111'); await g.fill('#i',day(3)); await g.fill('#o',day(5)); await g.click('button'); await g.waitForTimeout(800);
 const msg=new URL(sent||'http://x').searchParams.get('text')||''; ck('WhatsApp message has the details and code', msg.includes('Check in: '+day(3)) && msg.includes('RS1:'), sent);
 await g.close(); await p.fill('#obMsg',msg); await p.click('#obRead'); await p.waitForSelector('#rqSave'); await p.click('#rqSave'); await p.waitForTimeout(600);
 const bk=await p.evaluate(()=>window.__t.vList('hosBookings')[0]);
 ck('booking saved from the request', bk && bk.source==='Online' && bk.roomId==='r1' && bk.guestName==='Zoë <b>Guest</b>', bk);
 await go('v-online'); await p.fill('#obMsg',msg); await p.click('#obRead'); await p.waitForTimeout(500); ck('same dates cannot be booked twice', (await text()).includes('No room is free'));
 // stores
 await go('v-stores'); ck('stores lists the department', (await text()).includes('Beer'));
 await p.click('#stReceive'); await p.waitForSelector('#rvQ'); await p.selectOption('#rvP','beer'); await p.fill('#rvQ','8'); await p.fill('#rvC','120'); await p.click('#rvSave'); await p.waitForTimeout(600);
 const pr=await p.evaluate(()=>window.__t.State.products.find(x=>x.id==='beer')); ck('receiving adds stock and averages cost', pr.stockQty===10 && pr.costPrice===14, pr);
 for(const [id,name] of [['stWaste','waste'],['stCount','count'],['stReorder','reorder'],['stSup','suppliers'],['stPo','orders']]){ await go('v-stores'); await p.click('#'+id); await p.waitForTimeout(500); ck(name+' opens', !!(await p.$('.sheet'))); }
 // bar
 await p.evaluate(()=>window.__t.State.sales.push({id:'s1',createdAt:new Date().toISOString(),total:50,items:[{productId:'beer',qty:2,unitPrice:25,cost:14}]}));
 await go('v-bar'); const bar=await text(); ck('bar shows sales, cost and percent', bar.includes('50.00') && bar.includes('28.00') && bar.includes('56%'), bar);
 // spa
 await go('v-treatments'); const st=await p.$('#svStarter'); if(st){ await st.click(); await p.waitForTimeout(600); }
 const sv=await p.evaluate(()=>window.__t.vServices().map(x=>x.name)); ck('spa starter treatments, no haircuts', sv.includes('Full body massage') && !sv.includes('Fade'), sv);
 await p.evaluate(()=>{ const t=window.__t, s=t.vServices()[0]; t.vPatch('hosBookings',t.vList('hosBookings')[0].id,{status:'in'}); t.vSave('appointments','a1',{clientName:'Guest',date:t.todayKey(),time:'10:00',serviceIds:[s.id],total:s.sellPrice,status:'booked'}); });
 await go('v-spa'); await p.click('#apRoom'); await p.waitForSelector('#spSave'); await p.click('#spSave'); await p.waitForTimeout(600);
 const tab=await p.evaluate(()=>window.__t.vList('hosTabs')[0]); ck('treatment is on the room bill', tab && tab.bookingId && tab.items.length===1, tab);
 await go('v-eod'); ck('end of day opens', /day/i.test(await text()));
 await p.evaluate(()=>window.__t.closeModal()); await p.evaluate(()=>window.__t.vPatch('hosRooms','r1',{status:'inspected'})); await p.evaluate(()=>window.__t.vertDrawerAction('v-house')); await p.waitForTimeout(500); ck('housekeeping shows Inspected', (await text()).includes('Inspected'));
 ck('no page errors', errs.length===0, errs);
 await go('v-bar'); await p.screenshot({path:'/tmp/bar.png'}); await go('v-stores'); await p.screenshot({path:'/tmp/stores.png'});
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
