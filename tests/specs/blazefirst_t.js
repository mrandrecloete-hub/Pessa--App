// The owner's own wording: the rules must not misread it, "draft" saves nothing, and Blaze's new forms open filled in.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:1366,height:800},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const ids=await p.evaluate(async()=>{ const t=window.__t; t.refs.customers.doc('m1').set({name:'Maria Nangolo',phone:'0811234567',balance:0}); await new Promise(r=>setTimeout(r,400)); return t.State.products.find(x=>x.name==='Maize Meal 10kg'); });
 const q=s=>p.evaluate(s=>{ const x=window.__t.docSmartParse(s); return { text:x.text, lines:x.lines||[], confirm:!!x.confirm, open:!!x.open }; }, s);
 let r=await q('draft an invoice for Maria for 2 bags of maize meal'); ck('"2 bags of maize meal" is found and a draft saves nothing', r.open && !r.confirm && /2 x Maize Meal 10kg/.test(r.lines.join(' ')), r);
 r=await q('send Maria a message saying your order is ready'); ck('a message with the word order is a message, not a reorder list', r.confirm && /Maria/.test(r.text) && /order is ready/i.test(r.lines.join(' ')), r);
 ck('Blaze first is off until the owner turns it on', await p.evaluate(()=>!window.__t.agentBlazeJob('draft an invoice for Maria')));
 const run=(n,i)=>p.evaluate(([n,i])=>{ const o=window.__t.blazeToolRun(n,i); if(o.open) window.__t.blazeOpenResult(o.open); return o; },[n,i]);
 const val=id=>p.evaluate(id=>(document.getElementById(id)||{}).value,id);
 await run('draft_form',{form:'customer',name:'Peter Beukes',phone:'0815550000'}); await p.waitForTimeout(300); ck('customer form filled', await val('cfName')==='Peter Beukes' && await val('cfPhone')==='0815550000'); await p.evaluate(()=>window.__t.closeModal());
 await run('draft_form',{form:'product',name:'Dried mango',price:25}); await p.waitForTimeout(300); ck('product form filled', await val('pfName')==='Dried mango' && await val('pfSell')==='25'); await p.evaluate(()=>window.__t.closeModal());
 await run('create_invoice_draft',{type:'quote',customer_id:'m1',lines:[{product_id:ids.id,qty:2}]}); await p.waitForTimeout(300); ck('a quote draft opens a new quote, not an edit', await val('dfName')==='Maria Nangolo' && await p.evaluate(()=>!document.getElementById('dfDel'))); await p.evaluate(()=>window.__t.closeModal());
 // switch on, Blaze computer unreachable: the built in rules still answer
 await p.evaluate(()=>{ window.__t.aiSave({first:true,bzSrv:'http://127.0.0.1:1',bzSrvKey:'12345678901'}); window.__t.openAgentSheet(); }); await p.waitForTimeout(600);
 ck('with the switch on a drafting request is for Blaze', await p.evaluate(()=>window.__t.agentBlazeJob('draft an invoice for Maria for 2 bags of maize meal')));
 await p.fill('#agQ','draft an invoice for Maria for 2 bags of maize meal'); await p.click('#agGo'); await p.waitForTimeout(4000);
 ck('when Blaze cannot be reached the form is still filled', await p.evaluate(()=>/Maize Meal/.test(document.getElementById('modalRoot').innerHTML)||[...document.querySelectorAll('#modalRoot input')].some(i=>/Maize/.test(i.value))));
 // Watch Blaze work: he types into the form on screen, and the final values are exact
 await p.evaluate(()=>{ const t=window.__t; t.closeModal(); t.aiSave({watch:true,first:false}); t.agWatchShow(()=>t.blazeOpenResult({kind:'form',id:t.blazeToolRun('draft_form',{form:'customer',name:'Anna Shikongo',phone:'0813334444'}).open.id})); });
 await p.waitForSelector('#agWatchBar'); ck('Blaze is shown working', true);
 await p.waitForSelector('#agWatchOv',{state:'detached',timeout:20000}); ck('the typed values are exact', await val('cfName')==='Anna Shikongo' && await val('cfPhone')==='0813334444', [await val('cfName'), await val('cfPhone')]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); process.exit(fail?1:0); })();
