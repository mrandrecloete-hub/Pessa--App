// The Blaze contact in the message chat: the same answers as his own page, he opens a page when told yes, and he changes nothing from the chat.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const p=await (await b.newContext({viewport:{width:600,height:900},serviceWorkers:'block'})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'}; let sent=0,reply='A model answer.';
 await p.route('https://blaze.example.com/**',r=>{ if(r.request().method()==='OPTIONS') return r.fulfill({status:204,headers:H}); if(/health/.test(r.request().url())) return r.fulfill({status:200,headers:H,body:'{"status":"ok"}'}); sent++; r.fulfill({status:200,headers:H,body:JSON.stringify({content:reply})}); });
 const names=await p.evaluate(async()=>{ const T=window.__t,ps=T.State.products.slice(); T.aiSave({web:false}); await T.refs.products.doc(ps[0].id).update({stockQty:2}); await T.refs.products.doc(ps[1].id).update({stockQty:0}); await new Promise(r=>setTimeout(r,500)); return ps.map(x=>x.name); });
 const open=async()=>{ await p.evaluate(()=>{ window.__t.closeModal(); window.__t.openInboxSheet(); }); await p.click('[data-thread="pesa-ai"]'); await p.waitForSelector('#mvText'); };
 const say=async(q,ms)=>{ const n=await p.locator('#mvChat .mv-bub').count(); await p.fill('#mvText',q); await p.click('#mvSend').catch(()=>p.press('#mvText','Enter')); await p.waitForTimeout(ms||350); const a=await p.$$eval('#mvChat .mv-bub',e=>e.map(x=>x.innerText)).catch(()=>[]); return a[a.length-1]||''; };
 await open();
 for(const q of ['How much did I sell today?','Who owes me money?']){ const a=await say(q); ck('his own example works: '+q,!/did not understand|I can open/.test(a)&&/\d|Nobody/.test(a),a); }
 const low=a=>a.includes(names[0]+': 2 left')&&a.includes(names[1]+': finished')&&!a.includes(names[2]);
 for(const q of ['What is low on stock?','which products are low','what stock is low','anything low on stock','what are we low on','wat is min in voorraad','watter voorraad is laag','what is running low','show me low stock']){ const a=await say(q); ck('the list for: '+q,low(a),a); }
 let a=await say('what is in stock'); ck('what is in stock gives a count',/You have \d+ products/.test(a)&&/Finished: 1/.test(a)&&/Low: 1/.test(a),a);
 a=await say('do we still have '+names[1]); ck('everyday questions work here too',/No\.|out of stock/.test(a),a);
 a=await say('what is 15% of 2340'); ck('sums work here too',/351/.test(a),a);
 a=await say('what is low sales'); ck('low sales is not a stock question',!/low on stock/.test(a),a);
 a=await say('yes'); ck('yes with nothing offered opens nothing',await p.locator('#mvChat').count()===1&&!/Opening/.test(a),a);
 // offer, then open
 a=await say('What is low on stock?'); ck('he says how to open the page',/Say yes and I open the page/.test(a),a);
 a=await say('open and check'); ck('open and check: he says he opens it',/Opening Stock/.test(a),a); await p.waitForTimeout(1300);
 ck('and Stock is open',await p.evaluate(()=>window.__t.State.tab||window.__t.State.activeTab||document.querySelector('.tab-btn.active,.nav-item.active,[aria-current="page"]')?.innerText).then(x=>/stock/i.test(String(x))),await p.evaluate(()=>[window.__t.State.tab,window.__t.State.activeTab])); ck('the chat closed',await p.locator('#mvChat').count()===0);
 // nothing changes from the chat, and yes never confirms a job
 await open(); const n0=await p.evaluate(()=>window.__t.State.expenses.length); a=await say('add expense 150 for transport'); ck('a job goes to his own page',/Tap the Blaze button/.test(a),a); await say('yes'); await say('ok do it');
 ck('yes does not confirm a job',await p.evaluate(()=>window.__t.State.expenses.length)===n0);
 // his model, when it is on
 a=await say('zorblax quuxly'); ck('without his model: says so',/did not understand/.test(a)&&!sent,a);
 await p.evaluate(()=>window.__t.aiSave({bzSrv:'https://blaze.example.com',bzSrvKey:'made-up-key',web:false})); a=await say('zorblax quuxly',1500); ck('with his model: he answers in the chat',/A model answer\./.test(a)&&/Written by AI/.test(a)&&sent>0,a);
 if(process.env.PESA_OUT){ await say('What is low on stock?'); await say('open the thing for me now please'); await p.screenshot({path:process.env.PESA_OUT+'chatblaze.png'}); }
 const s0=sent; a=await say('What is low on stock?'); ck('exact answers do not go to the model',low(a)&&sent===s0,a);
 // his own page: the same
 const r=await p.evaluate(()=>{ const f=window.__t.docSmartParse,x=f('What is low on stock?'),y=f('open and check'),z=f('open and check'); return {x:x.text+(x.lines||[]).join('|'),y:[y.text,y.page,y.open],z:z.text}; }); ck('his own page gives the same list and opens once',/low on stock:/.test(r.x)&&r.y[2]===true&&r.y[1]==='tab-stock'&&!/Opening/.test(r.z),r);
 ck('no page errors',errs.length===0,errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})().catch(e=>{ console.log('  FAIL',e.message.slice(0,400)); process.exit(1); });
