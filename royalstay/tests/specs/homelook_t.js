// The lodge home page: the room board, the week ahead and the tiles tell the truth, and every tap opens the right page.
const { chromium } = require('playwright'); const BASE=process.env.PESA_BASE||'http://localhost:8933/index.html';
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}); p.setDefaultTimeout(12000); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE); await p.waitForSelector('#rcCompanyName'); await p.fill('#rcCompanyName','Kudu Lantern Lodge'); await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
 await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card');
 const home=async()=>{ await p.evaluate(()=>{ for(let i=0;i<4;i++) window.__t.closeModal(); window.__t.setTab('dashboard'); }); await p.waitForTimeout(400); };
 await home(); ck('no rooms yet: no board, no ring, no week, no broken numbers', await p.evaluate(()=>!document.querySelector('.rm-grid,.occ,.wk') && !/NaN|undefined/.test(document.querySelector('.vhd').innerText)));
 await p.evaluate(()=>{ const t=window.__t, D=n=>t.vAddDays(t.todayKey(),n), at=new Date().toISOString(); t.State.settings.setupHidden=true;
  [['r1','Kudu','clean'],['r2','Oryx','clean'],['r3','Eland','dirty'],['r4','Tent <b>x</b>','maintenance'],['r5','Suite','clean'],['r6','Twin','dirty']].forEach(r=>t.vSave('hosRooms',r[0],{name:r[1],type:'Double',rate:900,capacity:2,status:r[2],active:true,createdAt:at}));
  const B=(id,g,r,st,a,c,o)=>t.vSave('hosBookings',id,Object.assign({guestName:g,roomId:r,roomName:r,status:st,checkIn:D(a),checkOut:D(c),nightly:Array(c-a).fill(900),rate:900,adults:2,payV:1,createdAt:at},o||{}));
  B('b1','Anna Stay','r1','in',-1,2); B('b2','Ben Leaves','r2','in',-2,0); B('b3','Cleo Comes','r3','reserved',0,1); B('b4','Dan Hold','r5','reserved',0,3,{hold:true}); B('b5','Eva Gone','r5','cancelled',0,3); B('b6','Fay Later','r1','reserved',2,4); });
 await p.waitForTimeout(300); await home();
 const T=await p.evaluate(()=>[...document.querySelectorAll('.rm-tile')].map(x=>x.innerText.replace(/\n+/g,'|')));
 ck('every room says what it is doing', T.length===6 && /In use\|Anna Stay/.test(T[0]) && /Leaving today\|Ben Leaves/.test(T[1]) && /Needs cleaning\|Cleo Comes, arriving/.test(T[2]) && /Out of order/.test(T[3]) && /Ready/.test(T[4]) && /Needs cleaning/.test(T[5]), T);
 ck('a room name cannot add code to the page', T[3].indexOf('<b>x</b>')>0, T[3]);
 ck('the ring says 2 of 6 rooms, 33%', await p.evaluate(()=>/33%/.test(document.querySelector('.occ').innerText) && /2 of 6 rooms/.test(document.querySelector('.hero-delta').innerText)));
 const W=await p.evaluate(()=>[...document.querySelectorAll('.wk-n')].map(x=>x.innerText).join()); ck('the week: tonight 2, then 1, 1, 1, 0, 0, 0; holds, cancelled and leaving guests not counted', W==='2,1,1,1,0,0,0', W);
 const V=await p.evaluate(()=>[...document.querySelectorAll('.vhd-six .v')].map(x=>x.innerText)); ck('tiles: 1 arriving, 1 leaving, 2 rooms in house, 0 tabs, 1 ready', V.slice(0,5).join('|')==='1|1|2 rooms|0|1', V);
 const sheet=()=>p.evaluate(()=>{ const s=[...document.querySelectorAll('.sheet')].pop(); return s?s.innerText:''; }), tap=async(sel,n)=>{ await home(); await p.evaluate(([s,n])=>document.querySelectorAll(s)[n||0].click(),[sel,n]); await p.waitForTimeout(450); return sheet(); };
 ck('a room in use opens the guest', /Anna Stay/.test(await tap('.rm-tile',0)) && /THE BILL/i.test(await sheet()));
 ck('a ready room starts a booking for that room', /New room booking/.test(await tap('.rm-tile',4)) && await p.evaluate(()=>document.querySelector('#sfRoom').value==='r5'), await sheet());
 ck('Arriving today lists who arrives', /Cleo Comes/.test(await tap('.vhd-six .stat',0)));
 ck('In house lists who is here', /Anna Stay/.test(await tap('.vhd-six .stat',2)));
 await tap('.vhd-all',1); const F=await p.evaluate(()=>[...document.querySelectorAll('.lg-board tr:last-child td')].slice(0,2).map(x=>x.innerText).join()); ck('free rooms tonight: 6 rooms, 3 taken or held, 1 out of order leaves 2; tomorrow 4', F==='2,4', F);
 ck('a night opens the calendar on that day', /Room bookings/.test(await tap('.wk-d',3)) && await p.evaluate(()=>document.querySelector('#lbFrom').value===window.__t.vAddDays(window.__t.todayKey(),3)));
 for(const [i,w] of [[0,/New room booking/],[1,/Room bookings/],[2,/Tables and tabs/],[3,/Guests/]]) ck('quick button '+(i+1)+' opens its page', w.test(await tap('.vhd-quick button',i)), (await sheet()).slice(0,80));
 const R=await tap('.vhd-all',0); ck('the rooms page counts each kind of room', /1\s*In use/.test(R) && /1\s*Leaving today/.test(R) && /2\s*Needs cleaning/.test(R) && /1\s*Out of order/.test(R), R.slice(0,200));
 for(const w of [360,390,768,1024,1366,1920]){ await p.setViewportSize({width:w,height:844}); await home(); const o=await p.evaluate(()=>{ const c=document.querySelector('.vhd').getBoundingClientRect(); return [...document.querySelectorAll('.vhd button,.vhd .occ,.vhd .hero-val')].filter(e=>{ const r=e.getBoundingClientRect(); return r.right>c.right+1 || r.left<c.left-1; }).length + (document.documentElement.scrollWidth>innerWidth+1?100:0); }); ck('nothing sticks out at '+w+' wide', o===0, o); }
 ck('the footer has its own background, so it does not print over the page', await p.evaluate(()=>/gradient/.test(getComputedStyle(document.querySelector('.app-emblem')).backgroundImage)));
 await p.evaluate(()=>window.__t.applyLang && window.__t.applyLang('af')); ck('no errors on the page', !errs.length, errs);
 console.log(fail?fail+' FAILED':'ALL OK'); await b.close(); process.exit(fail?1:0);
})().catch(e=>{ console.log('CRASH',e.message); process.exit(1); });
