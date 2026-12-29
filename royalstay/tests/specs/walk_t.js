// The first hour of a new lodge: nothing pops up, rooms can be added in one go, a tab can add a new menu item, plurals read right.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
  await p.fill('#rcCompanyName','Walk Lodge'); await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
  await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.waitForTimeout(3500);
  ck('no setup guide or reminder pops up on its own in the first seconds', await p.evaluate(()=>document.querySelectorAll('.overlay .sheet').length===0));
  // several rooms at once
  await p.evaluate(()=>window.__t.openRoomsSheet()); await p.waitForSelector('#rmBatch'); await p.click('#rmBatch'); await p.waitForSelector('#rbRate');
  await p.fill('#rbCount','4'); await p.fill('#rbRate','900'); ck('the preview shows the range', /Room 1 to Room 4/.test(await p.innerText('#rbPrev')));
  await p.click('#rbSave'); await p.waitForTimeout(500);
  let rooms=await p.evaluate(()=>window.__t.vList('hosRooms').map(r=>r.name+'|'+r.rate+'|'+r.type));
  ck('four rooms are saved with the rate', rooms.length===4 && rooms.every(x=>/\|900\|Double/.test(x)) && rooms[0].startsWith('Room 1'), rooms);
  await p.evaluate(()=>window.__t.closeModal()); await p.evaluate(()=>window.__t.openRoomsSheet()); await p.waitForSelector('#rmBatch'); await p.click('#rmBatch'); await p.waitForSelector('#rbRate');
  await p.fill('#rbCount','2'); await p.fill('#rbRate','900'); await p.click('#rbSave'); await p.waitForTimeout(400);
  ck('a name that already exists is refused', (await p.evaluate(()=>window.__t.vList('hosRooms').length))===4 && /already exists/.test(await p.innerText('#rbErr')));
  await p.evaluate(()=>window.__t.closeModal());
  // a booking, check in, a tab with a new menu item
  await p.evaluate(()=>{ const T=window.__t; const d=new Date(), iso=d.toISOString().slice(0,10), o=new Date(d.getTime()+86400000).toISOString().slice(0,10); const r=T.vList('hosRooms')[0]; T.vSave('hosBookings','b1',{guestName:'Hans',phone:'0811',roomId:r.id,roomName:r.name,checkIn:iso,checkOut:o,adults:2,rate:900,deposit:0,status:'in',createdAt:new Date().toISOString()}); T.openTabForm(null, T.vList('hosBookings')[0]); });
  await p.waitForSelector('#tfQ'); await p.fill('#tfQ','Breakfast'); await p.waitForSelector('#tfNewAdd');
  await p.click('#tfNewAdd'); await p.waitForTimeout(300); ck('a price is needed first', await p.evaluate(()=>window.__t.State.products.length===0));
  await p.fill('#tfNewPrice','120'); await p.click('#tfNewAdd'); await p.waitForTimeout(500);
  const pr=await p.evaluate(()=>window.__t.State.products.map(x=>x.name+'|'+x.sellPrice+'|'+x.stockQty));
  ck('the new item joins the menu with its price and no stock count', pr.length===1 && pr[0]==='Breakfast|120|null', pr);
  ck('and it is on the tab', /Breakfast/.test(await p.innerText('#tfBody')) && /120/.test(await p.innerText('#tfBody')));
  await p.evaluate(()=>window.__t.closeModal());
  await p.evaluate(()=>window.__t.setTab('stock')); await p.waitForTimeout(300); { const t=await p.innerText('#content'); ck('an item without a stock count says so', /No stock count/.test(t)&&!/null/.test(t), t.slice(0,300)); }
  // plurals
  const one=await p.evaluate(()=>window.__t.nightsTxt(1)+' | '+window.__t.nightsTxt(2));
  ck('1 night and 2 nights', one==='1 night | 2 nights', one);
  ck('no page errors', errs.length===0, errs);
  await b.close(); console.log(fail?'FAILED '+fail:'all ok'); process.exit(fail?1:0);
})();
