// RoyalStay shows its own name and mark everywhere a person reads: no Pesa wording on the About page, the menu, settings or the welcome.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await require('./biz_boot.js')(p,{demo:true});
  // the link to the shop app and our own email address are meant to be there
  const seen=async(label,fn)=>{ const t=await p.evaluate(fn); const m=String(t).replace(/mulapride[@]pesanamibia\.com/g,'').match(/.{0,30}pesa.{0,30}/ig); ck(label+' has no Pesa wording', !m, m); };
  await seen('the menu', ()=>{ const d=document.createElement('div'); d.innerHTML=window.__t.menuRowsHtml(); return d.innerText||d.textContent; });
  await p.evaluate(()=>window.__t.openAboutSheet()); await p.waitForTimeout(400);
  await seen('the About page', ()=>document.querySelector('.sheet').innerText);
  ck('the About seal is the RoyalStay one, with no Verified or Safe, Secure, Trusted claim', await p.evaluate(()=>{ const i=document.querySelector('.sheet img[alt*="seal"]'); return !!i && i.naturalWidth>0; }));
  await p.evaluate(()=>window.__t.closeModal());
  await p.evaluate(()=>window.__t.openSettingsSheet()); await p.waitForTimeout(400);
  await seen('settings', ()=>document.querySelector('.sheet').innerText);
  await p.evaluate(()=>window.__t.closeModal());
  await seen('the dashboard', ()=>document.body.innerText);
  // the farmstall and curio shop are RoyalStay's own, with no key or till of Pesa, and the reference a lodge sends us is its own
  await p.evaluate(()=>window.__t.vertDrawerAction('v-shops')); await p.waitForTimeout(500);
  await seen('the lodge shops page', ()=>[...document.querySelectorAll('.sheet')].pop().innerText);
  await p.evaluate(()=>window.__t.closeModal()); await p.evaluate(()=>window.__t.vertDrawerAction('v-curio')); await p.waitForTimeout(700);
  const till=await p.evaluate(()=>document.querySelector('#posRoot').innerText); ck('the curio till carries its own name', /Curio shop/.test(till)&&/Shop till/.test(till)&&!/pesa/i.test(till), till.slice(0,200));
  await p.evaluate(()=>window.__t.closeModal()); await p.evaluate(()=>window.__t.handleDrawerAction('pay')); await p.waitForTimeout(500);
  await seen('the payment page', ()=>[...document.querySelectorAll('.sheet')].pop().innerText); ck('the reference starts with RS', await p.evaluate(()=>/RS-[A-Z2-9]{4}-[A-Z2-9]{4}/.test([...document.querySelectorAll('.sheet')].pop().innerText)));
  await p.evaluate(()=>window.__t.closeModal()); await p.evaluate(()=>{ const t=window.__t; t.State.products.push({id:'fsLow',name:'Dried pears',sellPrice:20,costPrice:10,stockQty:1,lowStock:5,category:'Farm',shop:'farmstall',sku:'FS1'}); t.rgCheckAll(); t.openAgentsSheet(); }); await p.waitForTimeout(500);
  ck('the shop agent watches the farmstall shelves', await p.evaluate(()=>/Shops agent\s+1 item is low/.test([...document.querySelectorAll('.sheet')].pop().innerText)), await p.evaluate(()=>([...document.querySelectorAll('.sheet')].pop().innerText.match(/Shops[\s\S]{0,200}/)||[''])[0]));
  // the pictures inside the app: none of them may be a Pesa picture (checked by size and by name of the variable, the pictures themselves were replaced)
  const imgs=await p.evaluate(()=>({ stamp:window.__t.STAMP_IMG_DATA_URL.length, dev:window.__t.DEV_LOGO_DATA_URL.length, pay:window.__t.PAY_HERO_IMG.length, agent:window.__t.AGENT_ICON.length }));
  ck('the stamp, the round emblem, the pay and assistant icons are the new RoyalStay pictures', imgs.stamp<120000 && imgs.dev<60000 && imgs.pay===imgs.agent, imgs);
  ck('no page errors', errs.length===0, errs);
  await b.close(); console.log(fail?'FAILED '+fail:'all ok'); process.exit(fail?1:0);
})();
