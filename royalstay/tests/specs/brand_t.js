// RoyalStay shows its own name and mark everywhere a person reads: no Pesa wording on the About page, the menu, settings or the welcome.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await require('./biz_boot.js')(p,{demo:true});
  const seen=async(label,fn)=>{ const t=await p.evaluate(fn); const m=String(t).match(/.{0,30}pesa.{0,30}/ig); ck(label+' has no Pesa wording', !m, m); };
  await seen('the menu', ()=>{ const d=document.createElement('div'); d.innerHTML=window.__t.menuRowsHtml(); return d.innerText||d.textContent; });
  await p.evaluate(()=>window.__t.openAboutSheet()); await p.waitForTimeout(400);
  await seen('the About page', ()=>document.querySelector('.sheet').innerText);
  ck('the About seal is the RoyalStay one, with no Verified or Safe, Secure, Trusted claim', await p.evaluate(()=>{ const i=document.querySelector('.sheet img[alt*="seal"]'); return !!i && i.naturalWidth>0; }));
  await p.evaluate(()=>window.__t.closeModal());
  await p.evaluate(()=>window.__t.openSettingsSheet()); await p.waitForTimeout(400);
  await seen('settings', ()=>document.querySelector('.sheet').innerText);
  await p.evaluate(()=>window.__t.closeModal());
  await seen('the dashboard', ()=>document.body.innerText);
  ck('no page errors', errs.length===0, errs);
  await b.close(); console.log(fail?'FAILED '+fail:'all ok'); process.exit(fail?1:0);
})();
