const { chromium } = require('playwright'); const boot=require('./biz_boot.js');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:900},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await boot(p);
 const close=()=>p.evaluate(()=>{ document.querySelector('#modalRoot').innerHTML=''; });
 await p.evaluate(()=>window.__t.openStaffSheet(null)); await p.waitForSelector('#sfRole');
 const opts=await p.$$eval('#sfRole option',o=>o.map(x=>x.value));
 ck('owner can pick HR and Finance', opts.includes('hr')&&opts.includes('finance'), opts);
 // add an HR person through the form
 await p.selectOption('#sfRole','hr'); await p.fill('#sfName','Helen'); await p.click('[data-sfmode="direct"]'); await p.waitForSelector('#sfPass'); await p.fill('#sfPass','Str0ng!Passw0rd#9'); await p.click('#sfSave'); await p.waitForTimeout(1500);
 const h=await p.evaluate(()=>window.__t.State.users.find(u=>u.name==='Helen'));
 ck('HR account saved without point of sale', h && h.role==='hr' && h.posAccess===false, h&&h.role);
 const as=async(role)=>{ await close(); await p.evaluate(r=>{ const t=window.__t; let u=t.State.users.find(x=>x.role===r); if(!u){ u={id:'t_'+r,name:'T '+r,role:r,active:true}; t.State.users.push(u); } t.State.session={userId:u.id,name:u.name,role:r}; t.setTab('me'); }, role); await p.waitForTimeout(300); };
 // HR
 await as('hr');
 ck('HR sees the HR dashboard button', await p.isVisible('[data-me="hrdash"]'));
 await p.click('[data-me="hrdash"]'); await p.waitForSelector('[data-hd="onb"]');
 ck('HR: no payroll or performance tiles', (await p.$$('[data-hd="pay"],[data-hd="perf"]')).length===0);
 await p.click('[data-hd="onb"]'); await p.waitForSelector('#sfRole');
 const o2=await p.$$eval('#sfRole option',o=>o.map(x=>x.value));
 ck('HR can only onboard cashiers and stock clerks', o2.join()==='cashier,stockclerk', o2);
 await close(); await p.evaluate(()=>window.__t.openFinanceDept()); await p.waitForTimeout(300);
 ck('HR cannot open Finance', (await p.$$('[data-fd]')).length===0);
 // Finance
 await as('finance');
 await p.click('[data-me="findash"]'); await p.waitForSelector('[data-fd="bud"]');
 ck('Finance: no links to other pages', (await p.$$('[data-fg]')).length===0);
 for(const k of ['bud','cash','cat','pay','rec']){ await close(); await p.evaluate(()=>window.__t.openFinanceDept()); await p.click('[data-fd="'+k+'"]'); await p.waitForTimeout(300); ck('Finance tool opens: '+k, (await p.$$('#modalRoot .sheet')).length>0); }
 await close(); await p.evaluate(()=>window.__t.openHrDept()); await p.waitForTimeout(300);
 ck('Finance gets only own leave, not HR', (await p.$$('[data-hd]')).length===0 && await p.isVisible('#mhNew'));
 await close(); await p.evaluate(()=>window.__t.openStaffSheet(null)); await p.waitForTimeout(300);
 ck('Finance cannot add staff', (await p.$$('#sfRole')).length===0);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
