// Blaze walks the accounting forms: asks each box, fills it, saves only on Confirm; reports open for the period.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:780},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(async()=>{ const t=window.__t; await t.refs.suppliers.doc('s1').set({name:'Namib Mills'}); await t.refs.customers.doc('o1').set({name:'Petrus',phone:'0810000000',balance:500}); });
 await p.waitForTimeout(600);
 const msg=()=>p.textContent('#bzMsg'), n=k=>p.evaluate(k=>(window.__t.State[k]||[]).length,k), say=async s=>{ await p.fill('#bzIn',s); await p.click('#bzGo'); await p.waitForTimeout(700); };
 const walk=async answers=>{ for(let i=0;i<14 && !(await p.$('#bzYes'));i++){ const q=await p.evaluate(()=>{ const c=document.querySelector('#bzMsg .bz-cur'); return c?c.textContent:document.getElementById('bzMsg').textContent; }); const hit=answers.find(a=>a[0].test(q)); await say(hit?hit[1]:'skip'); } };
 const run=async(cmd,first,answers,coll,label)=>{ const before=await n(coll); await say(cmd); for(const s of first) await say(s); await walk(answers); ck(label+': Confirm offered, nothing saved yet', !!(await p.$('#bzYes')) && await n(coll)===before, await msg()); await p.click('#bzYes'); await p.waitForTimeout(1500); ck(label+': saved on Confirm', await n(coll)===before+1, await msg()); };
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForTimeout(500); await p.fill('#agQ','generate expense'); await p.click('#agGo'); await p.waitForTimeout(900);
 ck('he asks the first box', await p.isVisible('#bzDock') && /Category\?/.test(await msg()), await msg());
 await walk([[/Amount\?/,'150'],[/Note/,'Taxi']]); const eb=await n('expenses'); ck('form filled', await p.inputValue('#efAmt')==='150'); await p.click('#bzYes'); await p.waitForTimeout(1500); ck('expense saved', await n('expenses')===eb+1, await msg());
 await run('create supplier invoice',['Namib Mills'],[[/number/i,'INV-77'],[/Amount/,'900']],'supplierInvoices','supplier invoice');
 await run('record a supplier payment',['Namib Mills'],[[/Amount/,'400']],'supplierPayments','supplier payment');
 await run('generate purchase order',['Namib Mills','10 maize meal'],[],'purchaseOrders','purchase order');
 await say('record a payment'); await say('Petrus'); await walk([[/Amount/,'200']]); await p.click('#bzYes'); await p.waitForTimeout(1500);
 ck('customer payment saved', await p.evaluate(()=>window.__t.State.customers.find(c=>c.id==='o1').balance)===300, await msg());
 await say('generate trial balance'); ck('asks which month', /Which month/.test(await msg()), await msg());
 await say('december 2026'); await p.waitForTimeout(1500); ck('report for that month', /Trial balance for .*2026 is on the screen/.test(await msg()), await msg());
 await say('generate a trail balance for december 2026'); await p.waitForTimeout(1500); ck('typo and month in one go', /Trial balance for .*2026 is on the screen/.test(await msg()), await msg());
 await say('generate a report'); ck('asks which document', /Which document/.test(await msg()) && await p.locator('.bz-opt').count()>8, await msg());
 await say('generate statement for Petrus'); ck('statement opens', !!(await p.$('#stRange')), await msg());
 ck('no page errors', errs.length===0, errs); await b.close(); process.exit(fail?1:0); })();
