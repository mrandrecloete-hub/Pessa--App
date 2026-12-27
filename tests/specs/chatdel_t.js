// Old conversations with Blaze can be deleted: one question, the open chat, or a chat in History (owner, 2026-12-27).
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{ const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true}); await p.evaluate(()=>{ window.__t.closeModal(); window.__t.openAgentSheet(); }); await p.waitForSelector('#agQ');
 const ask=async t=>{ const n=await p.$$eval('#agOut .ag-turn',e=>e.length); await p.fill('#agQ',t); await p.click('#agGo'); await p.waitForFunction(n=>document.querySelectorAll('#agOut .ag-turn .ag-tdel').length>n,n,{timeout:8000}); };
 const turns=()=>p.$$eval('#agOut .ag-turn',e=>e.map(x=>x.innerText.replace(/\n+/g,' / '))), list=()=>p.evaluate(()=>window.__t.bzcList().map(c=>({t:c.title,q:c.items.map(i=>i.q)}))), bin=n=>p.locator('#agOut .ag-tdel').nth(n).click();
 ck('no Delete button before there is a chat', !(await p.isVisible('#agChatDel').catch(()=>false)));
 await ask('zorblax wugga one'); await ask('what did I sell today'); await ask('zorblax wugga three');
 ck('every question has a bin', (await p.$$('#agOut .ag-tdel')).length===3); const bx=await p.locator('#agOut .ag-tdel').first().boundingBox(); ck('big enough for a finger', bx.width>=36&&bx.height>=36, bx);
 ck('the bin does not lie over the question', await p.$$eval('#agOut .ag-msg.me',m=>m.every(e=>{ const r=document.createRange(); r.selectNodeContents(e.firstChild); return r.getBoundingClientRect().right<=e.querySelector('.ag-tdel').getBoundingClientRect().left+1; })));
 await bin(1); ck('it asks first', /Delete this question and answer\?.*cannot be undone/.test((await turns())[1]) && (await list())[0].q.length===3, await turns());
 await p.click('.ag-dask .ag-hno'); ck('Keep keeps it', (await turns()).length===3 && !(await p.$('.ag-dask')));
 await bin(1); await p.click('.ag-dask .ag-hyes'); let l=await list(); ck('Delete takes out that question and its answer only', (await turns()).length===2 && JSON.stringify(l[0].q)==='["zorblax wugga one","zorblax wugga three"]', l);
 await bin(0); await p.click('.ag-dask .ag-hyes'); l=await list(); ck('the chat is not named after a deleted question', l[0].t==='zorblax wugga three' && (await p.textContent('#agChatTitle'))==='zorblax wugga three', l);
 ck('what is deleted is not given to Blaze any more', !/wugga one/.test(await p.evaluate(()=>JSON.stringify(window.__t.bzcContext(4,1200)))));
 ck('nothing of it is left in the stored chats', !/wugga one|sell today/.test(await p.evaluate(()=>localStorage.getItem('pesa_bzchats_v1'))));
 await p.evaluate(()=>{ window.__t.closeAgentPanel(); window.__t.openAgentSheet(); }); await p.waitForSelector('#agOut .ag-turn'); ck('after opening again it stays deleted, and old questions have a bin too', (await turns()).length===1 && (await p.$$('#agOut .ag-tdel')).length===1);
 await bin(0); await p.click('.ag-dask .ag-hyes'); ck('the last question takes the chat with it', (await list()).length===0 && (await turns()).length===0 && !(await p.isVisible('#agChatFoot')));
 // the whole chat
 await ask('zorblax quuxly a'); await p.click('#agNewChat'); await ask('zorblax quuxly b'); await ask('zorblax quuxly b two'); await p.click('#agChatDel'); ck('Delete this chat asks first', /Delete this whole chat\?/.test(await p.textContent('#agChatFoot')) && (await list()).length===2); await p.click('#agChatFoot .ag-hno'); ck('Keep keeps it', (await list()).length===2 && await p.isVisible('#agChatDel'));
 await p.click('#agChatDel'); await p.click('#agChatFoot .ag-hyes'); l=await list(); ck('only the open chat goes', l.length===1 && l[0].t==='zorblax quuxly a' && (await turns()).length===0, l);
 // History
 await ask('zorblax quuxly c'); await p.click('#agHistBtn'); ck('in History every chat shows a bin', (await p.$$('#agHistList .ag-hbin')).length===2 && await p.isVisible('#agHistList .ag-hbin'));
 await p.locator('#agHistList .ag-hrow',{hasText:'quuxly a'}).locator('.ag-hbin').click(); ck('and asks first', (await list()).length===2); await p.click('#agHistList .ag-hyes'); l=await list(); ck('that chat is gone, the open one stays', l.length===1 && l[0].t==='zorblax quuxly c' && (await turns()).length===1, l);
 const w=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ck('nothing sticks out on a phone', w<=0, w);
 ck('no page errors', errs.length===0, errs); await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0); })().catch(e=>{ console.log('FAIL',e.message.slice(0,600)); process.exit(1); });
