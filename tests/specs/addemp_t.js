const { chromium } = require('playwright'); const boot=require('./biz_boot.js');
let fail=0; const ck=(n,c)=>{ console.log((c?'  ok   ':'  FAIL ')+n); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await boot(p);
 await p.evaluate(()=>window.__t.openSettingsSheet()); await p.waitForSelector('.st-top [data-more="addemp"]');
 ck('Add employees is the first row in Settings', await p.evaluate(()=>document.querySelector('.st-top > .row').getAttribute('data-more')==='addemp'));
 ck('row has an icon', await p.evaluate(()=>!!document.querySelector('[data-more="addemp"] span').innerHTML.trim()));
 await p.click('[data-more="addemp"]'); await p.waitForSelector('#sfName');
 ck('it opens the add staff form', await p.isVisible('#sfSave'));
 await p.evaluate(()=>{ document.querySelector('#modalRoot').innerHTML=''; window.__t.openHrDept(); }); await p.waitForSelector('[data-hd="onb"]'); await p.click('[data-hd="onb"]'); await p.waitForSelector('#sfName');
 ck('HR dashboard onboarding opens the add staff form', await p.isVisible('#sfSave'));
 ck('no page errors', errs.length===0);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
