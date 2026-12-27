// While Blaze works on the screen his panel is away, and it is back with his question or Confirm.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{ const pics=process.argv[2]; const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',deviceScaleFactor:pics?2:1}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true}); await p.waitForTimeout(300);
 await p.evaluate(()=>{ window.__t.aiSave({watch:true}); window.__t.closeModal(); window.__log=[];
   setInterval(()=>{ const vis=e=>!!e&&getComputedStyle(e).visibility!=='hidden'&&e.offsetHeight>0, w=document.getElementById('agWatchOv'), d=document.getElementById('bzDock'), a=document.getElementById('bzAlive'), g=document.querySelector('.overlay.ag-dock'); window.__log.push({ work:!!w, dock:vis(d), fig:!!a&&getComputedStyle(a).visibility!=='hidden', page:vis(g), stop:vis(document.getElementById('agWatchStop')), cls:document.documentElement.classList.contains('bz-working'), say:(document.getElementById('agWatchSay')||{}).textContent }); },40); });
 const work=async()=>{ await p.waitForSelector('#agWatchOv',{state:'attached',timeout:6000}); };
 const idle=async()=>{ await p.waitForFunction(()=>!document.documentElement.classList.contains('bz-working')&&!document.getElementById('agWatchOv'),null,{timeout:40000}); };
 const shot=async n=>{ if(pics) await p.screenshot({path:pics+'/aside_'+n+'.png'}); };
 const take=()=>p.evaluate(()=>window.__log.splice(0));
 const judge=(n,l)=>{ const w=l.filter(x=>x.work); ck(n+': he worked on the screen', w.length>5, w.length); ck(n+': his panel, figure and page were away all that time', w.every(x=>!x.dock&&!x.fig&&!x.page), w.map((x,i)=>[i,w.length,x]).filter(x=>x[2].dock||x[2].fig||x[2].page)); ck(n+': Stop stayed on the screen', w.every(x=>x.stop)); };
 // from his chat page: he goes to the form, then asks
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForTimeout(500); await take();
 await p.fill('#agQ','make an invoice'); await p.click('#agGo'); await work(); await p.waitForTimeout(900); await shot('1work'); await idle();
 judge('opening the invoice', await take()); await p.waitForTimeout(500); await shot('2ask');
 ck('he is back with his question', await p.isVisible('#bzDock')&&/for/i.test(await p.innerText('#bzMsg'))&&await p.isVisible('#bzFill'), await p.innerText('#bzMsg'));
 const it=await p.evaluate(()=>{ const t=window.__t,x=t.State.products.find(q=>q.sellPrice>0&&q.stockQty>3); return x.name; });
 const f=await p.$$('#bzMsg [data-bzf]'); await f[0].fill('Maria Testing'); await f[1].fill('2 '+it); await take(); await p.click('#bzFill'); await work(); await p.waitForTimeout(1200); await shot('3fill');
 const room=await p.evaluate(()=>{ const o=document.querySelector('#modalRoot .overlay'); return o?parseFloat(getComputedStyle(o).paddingBottom):-1; }); ck('the form gets the whole height while he fills it in', room>=0&&room<=20, room);
 await idle(); judge('filling it in', await take()); await p.waitForTimeout(500); await shot('4confirm');
 ck('he is back with his next questions', await p.isVisible('#bzYes')&&/Here is the invoice/i.test(await p.innerText('#bzMsg')), await p.innerText('#bzMsg')); ck('the form makes room for him again', await p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#modalRoot .overlay')).paddingBottom)>60));
 const vals=await p.$$eval('#modalRoot input',e=>e.map(x=>x.value)); ck('the form is really filled in', vals.some(v=>/Maria Testing/.test(v)), vals);
 await p.locator('#bzBtns .bz-opt',{hasText:'Add details'}).click(); await p.waitForTimeout(600); await p.locator('#bzBtns .bz-opt',{hasText:'Skip the rest'}).click(); await p.waitForTimeout(1500); await idle(); await p.waitForTimeout(300); ck('and at the end he is back with Confirm', await p.isVisible('#bzYes'), await p.innerText('#bzDock'));
 // stop brings him back at once
 await p.evaluate(()=>window.__t.agDockSay('cancel')); await p.waitForTimeout(300); await p.evaluate(()=>window.__t.agDockSay('make a quote')); await work(); await p.waitForTimeout(300); await p.click('#agWatchStop'); await idle(); const st=[]; for(let i=0;i<8;i++){ st.push(await p.evaluate(()=>{ const d=document.getElementById('bzDock'); return [!!d, d&&getComputedStyle(d).visibility, d&&d.offsetHeight, document.documentElement.className, d&&d.innerText.slice(0,60)]; })); await p.waitForTimeout(150); } ck('Stop brings him back', await p.isVisible('#bzDock'), st);
 // with the switch off nothing hides
 await p.evaluate(()=>{ window.__t.agDockSay('cancel'); window.__t.aiSave({watch:false}); }); await take(); await p.evaluate(()=>window.__t.agDockSay('make an invoice')); await p.waitForTimeout(900); ck('with watching switched off he stays', (await take()).every(x=>x.dock));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0); })();
