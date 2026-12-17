// "send an email": Blaze asks who and what, then waits for the Send tap; nothing goes by itself.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:780},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(async()=>{ const t=window.__t; await t.refs.customers.doc('o1').set({name:'Maria Nangolo',email:'maria@example.com',balance:0}); await t.refs.customers.doc('o2').set({name:'Petrus',balance:0}); });
 await p.waitForTimeout(600);
 const msg=()=>p.textContent('#bzMsg'), say=async s=>{ await p.fill('#bzIn',s); await p.click('#bzGo'); await p.waitForTimeout(700); };
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForTimeout(500); await p.fill('#agQ','send an email'); await p.click('#agGo'); await p.waitForTimeout(900);
 ck('asks who', /Who must the email go to/.test(await msg()), await msg());
 await say('Maria'); ck('asks what to say', /say\?/.test(await msg()), await msg());
 await say('your order is ready'); ck('waits for a tap', !!(await p.$('#bzYes')) && /maria@example.com/.test(await msg()), await msg());
 await say('email Petrus saying hello'); ck('asks for a missing address', /no email address/.test(await msg()), await msg());
 await say('petrus@example.com'); ck('then ready', !!(await p.$('#bzYes')) && /petrus@example.com/.test(await msg()), await msg());
 await say('please send an email to boss@example.com saying stock arrived'); ck('one sentence works', !!(await p.$('#bzYes')) && /boss@example.com/.test(await msg()), await msg());
 await p.click('#bzYes'); await p.waitForTimeout(900); ck('without EmailJS the email is shown ready', !!(await p.$('#pmTo')) && await p.inputValue('#pmTo')==='boss@example.com', await msg());
 await p.evaluate(()=>{ document.querySelector('#bzX')&&document.querySelector('#bzX').click(); window.__t.closeModal(); window.__t.openAgentSheet(); }); await p.waitForTimeout(700);
 await p.fill('#agQ','ecrypted5@example.com send email'); await p.click('#agGo'); await p.waitForTimeout(2000);
 ck('a reply box sits under the question', !!(await p.$('.ag-reply input')), await p.textContent('#agOut'));
 await p.fill('.ag-reply input','your parcel arrived'); await p.click('.ag-reply button'); await p.waitForTimeout(2500);
 ck('the reply becomes the email', /Your parcel arrived\./.test(await p.textContent('#agOut')), await p.textContent('#agOut'));
 await p.fill('#agQ','sent ecrypted5@example.com an email'); await p.click('#agGo'); await p.waitForTimeout(2000);
 ck('"sent an email" is not taken as the message', /what should the email/.test(await p.textContent('#agOut .ag-turn:last-child')), await p.textContent('#agOut'));
 ck('no page errors', errs.length===0, errs); await b.close(); process.exit(fail?1:0); })();
