// The owner's contact for shops (given 2026-12-28) is in the app as it ships: Support, About Pesa and the support text, on small phones too.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
const OUT=process.env.PESA_OUT||'';
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:360,height:800},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p);
 const links=()=>p.$$eval('.sheet a[href]',a=>a.filter(x=>x.offsetParent).map(x=>x.getAttribute('href')));
 const ok=l=>l.some(h=>h.startsWith('https://wa.me/264836768512?'))&&l.some(h=>h.startsWith('mailto:mulapride'+'@pesanamibia.com?'));
 await p.evaluate(()=>window.__t.openLegalSheet()); await p.waitForTimeout(300); ck('Support opens WhatsApp and email to the owner', ok(await links()), await links()); if(OUT) await p.screenshot({path:OUT+'contact_support.png'});
 await p.click('[data-legal="support"]'); await p.waitForTimeout(300); const s=await p.innerText('.sheet'); ck('the Support page shows both', s.includes('+264 83 676 8512')&&s.includes('mulapride'+'@pesanamibia.com'), s.slice(0,200));
 await p.evaluate(()=>{ window.__t.closeModal(); window.__t.openAboutSheet(); }); await p.waitForTimeout(300); ck('About Pesa shows both', ok(await links())&&/\+264 83 676 8512/.test(await p.innerText('.sheet')), await links());
 for(const w of [320,360,412]){ await p.setViewportSize({width:w,height:800}); const o=await p.$$eval('.sheet a[href]',a=>a.filter(x=>x.offsetParent&&(x.scrollWidth>x.clientWidth+1||x.getBoundingClientRect().right>innerWidth)).map(x=>x.innerText)); ck('the contact buttons fit at '+w+' wide', !o.length, o); }
 await p.evaluate(()=>{ const a=[...document.querySelectorAll('.sheet a[href^="https://wa.me"]')].pop(); a.scrollIntoView({block:'center'}); }); await p.waitForTimeout(200); if(OUT) await p.screenshot({path:OUT+'contact_about.png'});
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
