// Talking to Blaze himself: is he there, is he still busy, did he finish. The answers must be true, never break a job, and leave real questions alone.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c?' '+JSON.stringify(x):'')); if(!c) fail++; };
(async()=>{ const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true}); await p.waitForTimeout(300);
 const srv={wait:3000,fail:false,n:0};
 await ctx.route('https://blazepc.example.com/**',async r=>{ const c={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'}; if(r.request().method()==='OPTIONS') return r.fulfill({status:204,headers:c}); srv.n++; await new Promise(z=>setTimeout(z,srv.wait)); if(srv.fail) return r.fulfill({status:500,headers:c,body:'{}'}).catch(()=>{}); r.fulfill({status:200,headers:c,body:JSON.stringify({content:'Start with your best sellers.'})}).catch(()=>{}); });
 await p.evaluate(()=>{ const f=document.createElement('iframe'); f.style.display='none'; document.body.appendChild(f); window.fetch=f.contentWindow.fetch.bind(window); window.__t.aiSave({web:false}); });
 const parse=q=>p.evaluate(q=>{ const r=window.__t.docSmartParse(q); return r?r.text:''; },q);
 // idle: real words, in his owner's language
 const talk=[['are you there',/here/i],['Are you there, Blaze?',/here/i],['Blaze?',/here/i],['you there??',/here/i],['are you still busy',/free|not busy/i],['are you busy',/free|not busy/i],['still working on it?',/free|not busy/i],['what are you doing',/free|not busy/i],['how are you',/well|good/i],['thanks',/pleasure|welcome|glad/i],['you are the best',/pleasure|welcome|glad/i],['you are slow',/sorry/i],['that is wrong',/sorry/i],['good night',/goodbye|see you/i],['are you a robot',/not a person/i],['ok',/good|okay/i],['did you finish?',/nothing is running/i],['is jy daar?',/hier/i],['is jy nog besig',/vry/i],['bist du da',/da|hier/i],['bist du fertig?',/nichts/i]];
 for(const [q,re] of talk){ const a=await parse(q); ck('answers: '+q,re.test(a),a); }
 // real questions keep their own answers
 const real=['how much did I sell today','what is slow moving','who are my best customers','what is my best selling product','are sales busy today','how long will my milk last','are you able to make an invoice for Maria for 2 bread','how is business','what is finished','good morning','stop sale','is Maria still busy paying','when is my busiest day'];
 for(const q of real) ck('left alone: '+q, await p.evaluate(q=>window.__t.btKind(q)===null,q), await parse(q));
 ck('"yes" still opens what Blaze offered', await p.evaluate(()=>{ const t=window.__t; const a=t.docSmartParse('where is the stock page'); const y=t.docSmartParse('yes'); return !(a&&a.page&&!a.open)||!!(y.page||y.run||y.go); }));
 // while his model is working
 await p.evaluate(()=>{ const t=window.__t; t.aiSave({bzSrv:'https://blazepc.example.com/',bzSrvKey:'pc-secret-key-1'}); t.closeModal(); t.openAgentSheet(); });
 const say=async(q,ms)=>{ await p.fill('#agQ',q); await p.click('#agGo'); await p.waitForTimeout(ms); };
 const last=()=>p.$$eval('#agOut .ag-turn',e=>e[e.length-1].innerText);
 await say('are you there',700); ck('he answers on his page', /here/i.test(await last()), await last());
 ck('a lone hello to him does not start or name a chat', await p.evaluate(()=>window.__t.bzcList().length===0));
 ck('no answer box is put under small talk', (await p.$$('.ag-reply')).length===0);
 await say('write me a plan for a zorblax promotion',1300); await say('are you still busy?',700);
 let l=await last(); ck('busy: he names the question and the time', /still busy with "write me a plan for a zorblax promotion"/.test(l)&&/\d+ seconds/.test(l), l);
 ck('the page still shows that he is thinking', /Thinking/.test(await p.innerText('.ag-mtop .ag-pill')));
 await p.waitForFunction(()=>/best sellers/.test(document.querySelector('#agOut').innerText),null,{timeout:8000}).catch(()=>{});
 ck('the long answer still comes after the small talk', /best sellers/.test(await p.innerText('#agOut'))); ck('and the page says Online again', /Online/.test(await p.innerText('.ag-mtop .ag-pill')));
 await say('are you done?',700); l=await last(); ck('done: he says so', /I am done/.test(l)&&/zorblax/.test(l), l);
 await say('are you busy',700); l=await last(); ck('free again, and he says what he finished', /I am free\. I finished/.test(l), l);
 srv.wait=6000; await say('write me a zorblax poem please',900); await say('stop',900); ck('stop really stops him', /Stopped/.test(await p.innerText('#agOut'))&&await p.evaluate(()=>!window.__t._bt.run));
 await say('did you finish',700); l=await last(); ck('and he does not claim it was finished', /was stopped/.test(l), l);
 srv.wait=100; srv.fail=true; await say('write me a zorblax song please',1800); srv.fail=false; await say('did you finish',700); l=await last(); ck('a failed question is not called finished', !/I am done/.test(l), l);
 // the page itself
 await p.evaluate(()=>{ window.__t.bzcDeleteAll(); window.__t.closeModal(); window.__t.openAgentSheet(); }); await p.waitForTimeout(300);
 const pg=await p.evaluate(()=>{ const s=document.querySelector('.ag-page'),r=s.getBoundingClientRect(); return { h:r.height, vis:['agHistBtn','agNewChat','agClose','agQ','agGo'].every(i=>{ const e=document.getElementById(i).getBoundingClientRect(); return e.left>=r.left&&e.right<=r.right+1&&e.width>=34||i==='agQ'; }), wide:s.scrollWidth<=s.clientWidth+1, sw:document.querySelector('#agWatch').checkVisibility({contentVisibilityAuto:true}) }; });
 ck('the page is short, nothing falls off the side, and the switches are out of the way', pg.h<=580&&pg.vis&&pg.wide&&!pg.sw, pg);
 await p.click('.ag-more > summary'); await p.waitForTimeout(200); ck('the menu holds the switches', await p.isVisible('#agWatch')&&await p.isVisible('#agLead')&&await p.isVisible('#agIntro')&&await p.isVisible('#agToggle'));
 await p.click('[data-ag-tab="qa"]'); await p.click('[data-ag-t="0"]'); await p.waitForTimeout(1200); ck('a quick action closes the menu and answers', !(await p.evaluate(()=>document.querySelector('.ag-more').open))&&(await p.$$('#agOut .ag-turn')).length===1);
 await p.click('.ag-more > summary'); await p.evaluate(()=>{ window.__t.closeAgentPanel(); window.__t.openAgentSheet(); }); ck('his page opens on the chat, not on the menu that was left open', !(await p.evaluate(()=>document.querySelector('.ag-more').open)));
 // the Blaze bar in the middle of a form: his question stays
 await p.evaluate(()=>{ window.__t.closeAgentPanel(); window.__t.closeModal(); window.__t.agDockSay('add a customer'); }); await p.waitForTimeout(900);
 const d0=await p.innerText('#bzMsg'), f0=await p.$$eval('#bzMsg input',e=>e.length); await p.evaluate(()=>window.__t.agDockSay('are you there?')); await p.waitForTimeout(300);
 const d1=await p.innerText('#bzMsg'), f1=await p.$$eval('#bzMsg input',e=>e.length);
 ck('in a form he answers and his question is still there', /here/i.test(d1)&&d1.includes(d0.trim().split('\n')[0])&&f0===f1, [d0,d1,f0,f1]);
 ck('"are you there" was not typed into the form', !(await p.$$eval('input',e=>e.map(x=>x.value))).some(v=>/are you there/i.test(v)));
 await p.evaluate(()=>window.__t.agDockSay('make an invoice')); await p.waitForTimeout(1200); const i0=await p.$$eval('#bzMsg input, #bzMsg select',e=>e.length);
 await p.evaluate(()=>window.__t.agDockSay('are you still busy')); await p.waitForTimeout(300); const d2=await p.innerText('#bzMsg');
 ck('halfway an invoice he says he is waiting, and the boxes stay', /waiting for you/.test(d2)&&i0>0&&(await p.$$eval('#bzMsg input, #bzMsg select',e=>e.length))===i0, [d2,i0]);
 ck('words that can be an answer are not taken as talk', await p.evaluate(()=>['test','thank you','ok','fine','stop'].every(x=>window.__t.btKind(x)===null)));
 await p.evaluate(()=>window.__t.agDockSay('cancel')); await p.waitForTimeout(300); ck('cancel still ends the job', /Cancelled/.test(await p.innerText('#bzMsg')), await p.innerText('#bzMsg'));
 await p.evaluate(()=>window.__t.docSmartParse('email maria@example.com')); const em=await p.evaluate(()=>{ const t=window.__t; const w=t.paMailPending(); const r=t.docSmartParse('thank you'); return [!!w, r.text, !!(r.confirm||r.run)]; });
 ck('"thank you" can be the text of an email', em[0]&&!/pleasure|welcome|glad/i.test(em[1]), em);
 // the message chat with Blaze
 const c=await p.evaluate(()=>window.__t.pcBlaze('are you there').text); ck('he also answers in the message chat', /here/i.test(c), c);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0); })();
