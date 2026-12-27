// "generate invoice": Blaze goes to Invoices, stays on screen, takes the details over several messages and creates it only on Confirm.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{ for(const vp of [{width:1366,height:800},{width:390,height:780}]){
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:vp,serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(()=>window.__t.refs.customers.doc('m1').set({name:'Maria Nangolo',phone:'0811234567',balance:0}));
 const count=()=>p.evaluate(()=>(window.__t.State.invoices||[]).length), msg=()=>p.textContent('#bzMsg'), say=async s=>{ await p.fill('#bzIn',s); await p.click('#bzGo'); await p.waitForTimeout(900); };
 const before=await count();
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForTimeout(500); await p.fill('#agQ','generate invice'); await p.click('#agGo'); await p.waitForTimeout(1200);
 ck(vp.width+': Blaze stays on screen and asks who', await p.isVisible('#bzDock') && /Who is the invoice for/.test(await msg()), await msg());
 ck('he is on the invoice form', await p.isVisible('#invBillName'));
 await say('Maria'); ck('then he asks what goes on it', /What must go on the invoice for/.test(await msg()), await msg());
 await say('2 maize meal'); ck('he fills the form and shows the invoice', /Here is the invoice for/.test(await msg()) && await p.inputValue('#invBillName')==='Maria Nangolo', await msg());
 await say('add 1 brown bread'); ck('more items can be added', /Brown Bread/i.test(await msg()) && /Maize/.test(await msg()), await msg());
 await p.locator('#bzBtns button',{hasText:'Add details'}).click(); await p.waitForTimeout(600); ck('no Looks good while he asks for details', !(await p.$('#bzYes')));
 await say('081 555 0000'); ck('asks TIN', /TIN/.test(await msg()), await msg());
 await say('1234567890'); await say('today'); ck('asks due date', /Due date/.test(await msg()), await msg());
 await say('someday'); ck('a bad date is asked again', /did not understand/.test(await msg()), await msg());
 await say('in 14 days'); await say('Thank you Maria'); ck('asks amount received', /Amount received/.test(await msg()), await msg());
 await say('50'); ck('then Confirm appears', !!(await p.$('#bzYes')), await msg());
 ck('the form shows the answers', await p.inputValue('#invBillContact')==='081 555 0000' && await p.inputValue('#invBillTin')==='1234567890' && await p.inputValue('#invNotes')==='Thank you Maria' && await p.inputValue('#invReceived')==='50' && !!(await p.inputValue('#invDue')));
 ck('nothing is saved before Confirm', await count()===before);
 await p.click('#bzYes'); await p.waitForTimeout(1500);
 ck('Confirm creates one invoice and Blaze stays', await count()===before+1 && await p.isVisible('#bzDock'), [before, await count(), await msg()]);
 const inv=await p.evaluate(()=>(window.__t.State.invoices||[]).find(i=>i.billToTin==='1234567890')); ck('the saved invoice has the details', !!inv && inv.billToContact==='081 555 0000' && inv.notes==='Thank you Maria' && Number(inv.received)===50 && !!inv.dueDateStr, inv);
 await p.evaluate(async()=>{ await window.__t.refs.products.doc('wb').set({name:'White Bread (demo)',sellPrice:14,stockQty:9}); await window.__t.refs.products.doc('fm').set({name:'Fresh Milk 1L (demo)',sellPrice:23,stockQty:9}); }); await say('generate invoice for Maria, 2 bread and 1 milk'); ck('several matches are offered as buttons', await p.locator('.bz-opt').count()>1, await msg());
 for(let i=0;i<2 && await p.locator('.bz-opt').count();i++){ await p.locator('.bz-opt').first().click(); await p.waitForTimeout(900); }
 if(/Customer contact/.test(await msg())) await say('skip the rest');
 ck('after picking, the invoice is ready', !!(await p.$('#bzYes')) && /2 x .*Bread/i.test(await msg()) && /1 x .*Milk/i.test(await msg()), await msg());
 await p.click('#bzX'); ck('the close button ends him', !(await p.$('#bzDock')));
 ck('no page errors', errs.length===0, errs); await b.close(); }
 process.exit(fail?1:0); })();
