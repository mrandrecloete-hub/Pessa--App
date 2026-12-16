// Blaze action tools: it can draft an invoice, a message and an expense, and ask for a payment or a stock change, but it never sends, records money or changes stock itself.
// Drafts are made freely. Anything that sends, records a payment or changes stock only waits for the owner's Confirm tap.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const T=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','tools','blaze_training','tools.json'),'utf8'));
 const act=T.filter(t=>t.group==='act').map(t=>t.name);
 ck('the action tools are listed', ['find_customer','create_invoice_draft','update_invoice_draft','draft_message','send_message','draft_expense','record_payment','adjust_stock'].every(n=>act.indexOf(n)>-1), act);
 await p.evaluate(()=>{ const S=window.__t.State; S.customers=[{id:'c1',name:'Maria Nangolo',phone:'0811234567',balance:450},{id:'c2',name:'Maria Shilongo',phone:'0817654321',balance:0},{id:'c3',name:'Tomas Haufiku',phone:'',balance:0}];
   S.products.forEach((x,i)=>{ x.stockQty=20; x.sellPrice=x.sellPrice||15; x.costPrice=x.costPrice||10; }); S.products[0].name='Maize meal 10kg'; S.products[0].sellPrice=89.9; });
 const pid=await p.evaluate(()=>window.__t.State.products[0].id);
 const run=(n,i)=>p.evaluate(async([n,i])=>{ try{ const o=await window.__t.aiToolRun(n,i); return { text:o.text, nums:o.numbers, error:!!o.error, open:o.open||null, show:o.show||null, pending:o.pending?{label:o.pending.label}:null }; }catch(e){ return { thrown:String(e.message||e) }; } },[n,i]);

 // find
 const fc=await run('find_customer',{name:'maria'}); const fl=JSON.parse(fc.text);
 ck('find_customer returns ids, phones and what they owe, at most 3, under 400 characters', fl.length===2&&fl[0].id==='c1'&&fl[0].owes===450&&fc.text.length<=400, fc);
 ck('find_customer says plainly when nobody matches', JSON.parse((await run('find_customer',{name:'zzz'})).text).result==='no customer matched');
 ck('find_product now returns the product id', JSON.parse((await run('find_product',{query:'maize'})).text)[0].id===pid);

 // invoice draft
 const before=await p.evaluate(()=>({ n:window.__t.State.settings.invoiceNextNumber||1, inv:(window.__t.State.invoices||[]).length }));
 const cd=await run('create_invoice_draft',{customer_id:'c1',lines:[{product_id:pid,qty:2}],note:'Pay in 7 days'}); const cj=JSON.parse(cd.text);
 ck('create_invoice_draft makes a draft with a total from the shop price', cj.draft_id==='D1'&&cj.customer==='Maria Nangolo'&&cj.lines===1&&Math.abs(cj.total-179.8)<0.011&&cd.text.length<=400&&cd.nums.indexOf(cj.total)>-1, cd);
 ck('the draft asks the app to open the invoice page', cd.open&&cd.open.kind==='invoice'&&cd.open.id==='D1', cd.open);
 const after=await p.evaluate(()=>({ n:window.__t.State.settings.invoiceNextNumber||1, inv:(window.__t.State.invoices||[]).length }));
 ck('a draft uses no invoice number and saves no invoice', before.n===after.n&&before.inv===after.inv, [before,after]);
 const ud=await run('update_invoice_draft',{draft_id:'D1',changes:{lines:[{product_id:pid,qty:3,price:85}],note:'Thank you'}}); const uj=JSON.parse(ud.text);
 ck('update_invoice_draft changes the lines (with a price of its own) and the note', Math.abs(uj.total-255)<0.011&&/lines/.test(uj.changed)&&/note/.test(uj.changed), ud);
 ck('a missing customer or product is explained, not guessed', JSON.parse((await run('create_invoice_draft',{customer_id:'nope',lines:[{product_id:pid,qty:1}]})).text).error.length>5&&JSON.parse((await run('create_invoice_draft',{customer_id:'c1',lines:[{product_id:'nope',qty:1}]})).text).error.length>5);
 ck('a zero quantity is refused', (await run('create_invoice_draft',{customer_id:'c1',lines:[{product_id:pid,qty:0}]})).error===true);
 ck('an unknown draft is refused', (await run('update_invoice_draft',{draft_id:'D99',changes:{note:'x'}})).error===true);
 // opening the draft shows the invoice page filled in
 await p.evaluate(()=>window.__t.blazeOpenResult({kind:'invoice',id:'D1'})); await p.waitForTimeout(500);
 const inv=await p.evaluate(()=>({ name:(document.getElementById('invBillName')||{}).value, total:(document.getElementById('invTotalDisplay')||{}).textContent, notes:(document.getElementById('invNotes')||{}).value }));
 ck('the invoice page opens with the customer, the lines and the note filled in', inv.name==='Maria Nangolo'&&/255/.test(inv.total)&&/Thank you/.test(inv.notes), inv);
 await p.evaluate(()=>window.__t.closeModal()); 

 // messages: drafting is free, sending waits for Confirm
 const sentBefore=await p.evaluate(()=>window.__t.State.messages.length);
 const dm=await run('draft_message',{to:'c1',text:'Hello Maria, your order is ready.'}); const dj=JSON.parse(dm.text);
 ck('draft_message to a customer makes a WhatsApp draft and sends nothing', dj.channel==='WhatsApp'&&dj.to==='Maria Nangolo'&&dm.show&&dm.show.kind==='message', dm);
 ck('a customer without a phone number is explained', (await run('draft_message',{to:'c3',text:'Hi'})).error===true);
 ck('a phone number works too', JSON.parse((await run('draft_message',{to:'0811112222',text:'Hi there'})).text).to==='0811112222');
 const sm=await run('send_message',{draft_id:dj.draft_id}); 
 ck('send_message only waits: it returns a Confirm request and sends nothing', JSON.parse(sm.text).status.indexOf('waiting for Confirm')===0&&sm.pending&&/Maria/.test(sm.pending.label), sm);
 ck('send_message with an unknown draft lists the message drafts', /Message drafts: D2/.test(JSON.parse((await run('send_message',{draft_id:'D77'})).text).error)||/D2/.test((await run('send_message',{draft_id:'D77'})).text));
 // a staff message: drafted into the message form
 const staff=await p.evaluate(()=>{ const u=window.__t.State.users.filter(x=>x.active!==false)[0]; return u?{id:u.id,name:u.name}:null; });
 if(staff){
   const sd=await run('draft_message',{to:staff.name.split(' ')[0],text:'Please count the bread before closing.'});
   ck('a staff message opens in the message form', sd.open&&sd.open.kind==='message', sd);
   await p.evaluate(()=>{ const ids=Object.keys(window.__t.BZ_DR.list); window.__t.blazeOpenResult({kind:'message',id:ids.filter(i=>window.__t.BZ_DR.list[i].channel==='staff').pop()}); }); await p.waitForTimeout(400);
   ck('the message form is filled in and not sent', (await p.evaluate(()=>(document.getElementById('cmBody')||{}).value))==='Please count the bread before closing.'&&(await p.evaluate(()=>window.__t.State.messages.length))===sentBefore);
   await p.evaluate(()=>window.__t.closeModal());
 }

 // expense draft
 const ex=await run('draft_expense',{amount:150,category:'transport',note:'taxi'}); const exj=JSON.parse(ex.text);
 ck('draft_expense picks the category and saves nothing', exj.category==='Transport'&&exj.amount===150&&ex.open&&ex.open.kind==='expense', ex);
 const exCount=await p.evaluate(()=>window.__t.State.expenses.length);
 await p.evaluate(id=>window.__t.blazeOpenResult({kind:'expense',id}),ex.open.id); await p.waitForTimeout(400);
 const ef=await p.evaluate(()=>({ amt:(document.getElementById('efAmt')||{}).value, cat:(document.getElementById('efCat')||{}).value, note:(document.getElementById('efNote')||{}).value }));
 ck('the expense form opens filled in', ef.amt==='150'&&ef.cat==='Transport'&&ef.note==='taxi'&&(await p.evaluate(()=>window.__t.State.expenses.length))===exCount, ef);
 await p.evaluate(()=>window.__t.closeModal());

 // things that need Confirm
 const rp=await p.evaluate(async()=>{ const o=await window.__t.aiToolRun('record_payment',{customer_id:'c1',amount:200}); const bal0=window.__t.State.customers.find(c=>c.id==='c1').balance; const j=JSON.parse(o.text); return { j, bal0, hasRun:typeof o.pending.run==='function', label:o.pending.label }; });
 ck('record_payment waits: the balance is untouched until Confirm', rp.j.status.indexOf('waiting')===0&&rp.j.owes_now===450&&rp.j.owes_after===250&&rp.bal0===450&&rp.hasRun, rp);
 const rp2=await p.evaluate(async()=>{ const o=await window.__t.aiToolRun('record_payment',{customer_id:'c1',amount:200}); const msg=await o.pending.run(); await new Promise(r=>setTimeout(r,300)); return { msg, bal:window.__t.State.customers.find(c=>c.id==='c1').balance }; });
 ck('tapping Confirm records the payment', /200/.test(rp2.msg)&&rp2.bal===250, rp2);
 ck('a payment of nothing is refused', (await run('record_payment',{customer_id:'c1',amount:0})).error===true);
 const st=await p.evaluate(async(pid)=>{ const P=()=>window.__t.State.products.find(x=>x.id===pid).stockQty; const o=await window.__t.aiToolRun('adjust_stock',{product_id:pid,change:10,reason:'delivery'}); const j=JSON.parse(o.text); const before=P(); const msg=await o.pending.run(); await new Promise(r=>setTimeout(r,300)); return { j, before, after:P(), msg }; },pid);
 ck('adjust_stock waits, then changes stock only after Confirm', st.j.status.indexOf('waiting')===0&&st.before===20&&st.after===30&&st.j.stock_after===30, st);
 ck('stock cannot go below zero', (await run('adjust_stock',{product_id:pid,change:-500})).error===true);

 // the agent loop: scripted model output, run through the same loop Blaze uses
 const loop=await p.evaluate(async(pid)=>{
   const outs=[ '<tool_call>\n{"name": "find_customer", "arguments": {"name": "Maria Nangolo"}}\n</tool_call>',
     '<tool_call>\n{"name": "find_product", "arguments": {"query": "maize meal"}}\n</tool_call>',
     '<tool_call>\n{"name": "create_invoice_draft", "arguments": {"customer_id": "c1", "lines": [{"product_id": "'+pid+'", "qty": 2}]}}\n</tool_call>',
     '<tool_call>\n{"name": "send_message", "arguments": {"draft_id": "D2"}}\n</tool_call>',
     'Your invoice draft is ready. Total N$179.80. Tap Confirm to send the message.' ];
   window.__t.State.products.find(x=>x.id===pid).sellPrice=89.9; let i=0; const prompts=[];
   const a=await window.__t.blazeRun('draft an invoice for Maria Nangolo for 2 bags of maize meal', async p=>{ prompts.push(p); return outs[i++]; }, 'blazeserver', null);
   return { total:window.__t.BZ_DR.list[a.open.id].total, price:window.__t.State.products.find(x=>x.id===pid).sellPrice, a:{text:a.text,notes:a.notes,pending:a.pending.length,open:a.open}, steps:i, firstTools:(prompts[0].match(/"name": "[a-z_]+"/g)||[]).length, hasAct:/create_invoice_draft/.test(prompts[0]), noRead:!/sales_by_period/.test(prompts[0]), lastP:prompts[prompts.length-1].length };
 },pid);
 ck('the loop runs find, find, create, then answers, and offers the draft to open', loop.a.open&&loop.a.open.kind==='invoice'&&loop.steps===5&&/N\$179.80/.test(loop.a.text), loop);
 ck('a request to do something gets only the action tools (short prompt)', loop.hasAct&&loop.noRead&&loop.firstTools<=10, loop);
 ck('a pending send comes back to the app, not run by Blaze', loop.a.pending===1&&loop.a.notes.length===0, loop);
 const many=await p.evaluate(async()=>{ let n=0; try{ await window.__t.blazeRun('draft an invoice for Maria', async()=>{ n++; return '<tool_call>\n{"name": "find_customer", "arguments": {"name": "maria"}}\n</tool_call>'; }, 'blazeserver', null); return { n, err:'none' }; }catch(e){ return { n, err:e.message }; } });
 ck('the loop stops after 6 steps', many.err==='too_many_steps'&&many.n===6, many);
 const clip=await p.evaluate(async()=>{ let seen=''; let i=0; await window.__t.blazeRun('show me my products', async p=>{ seen=p; return i++===0 ? '<tool_call>\n{"name": "find_product", "arguments": {"query": "a"}}\n</tool_call>' : 'ok'; }, 'blazeserver', null); const m=seen.match(/<tool_response>\n([\s\S]*?)\n<\/tool_response>/); return m?m[1].length:-1; });
 ck('each tool result Blaze reads is kept under about 400 characters', clip>0&&clip<=450, clip);
 ck('the next question carries a short note of the open drafts', await p.evaluate(()=>/\(Open drafts: D\d+ /.test(window.__t.blazeDraftHint())));
 ck('a question with an open drafts note still picks the right tool list', await p.evaluate(()=>{ const q='send it'+window.__t.blazeDraftHint(); return window.__t.blazeWantsAct('draft an invoice for Maria')&&!window.__t.blazeWantsAct('how much did I sell today')&&window.__t.blazeWantsAct('Maria paid 200')&&!window.__t.blazeWantsAct('who owes me money')&&window.__t.blazeWantsAct('please send a message to Maria'+window.__t.blazeDraftHint()); }));
 ck('the app and the training data use the same action rule', (()=>{ const a=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','tools','blaze_training','act_intent.json'),'utf8')); return !!a.source&&['send_message','record_payment','adjust_stock'].every(n=>a.confirm.indexOf(n)>-1)&&a.confirm.indexOf('draft_message')<0&&a.confirm.indexOf('create_invoice_draft')<0; })());

 // the assistant page: a request the rules cannot do goes to Blaze, and Confirm buttons run only on a tap
 const ui=await p.evaluate(async()=>{ const r=window.__t.docSmartParse('draft an invoice for Maria for 2 bags of maize meal'); return { text:r.text, page:!!r.page, confirm:!!r.confirm }; });
 ck('"draft an invoice for Maria for 2 bags" is no longer answered with only a page link when Blaze is on', /I cannot do that one by myself yet/.test(ui.text)&&ui.page&&!ui.confirm, ui);
 const wired=await p.evaluate(async()=>{
   const out=document.createElement('div'); out.innerHTML='<div class="ag-msg">answer</div>'; document.body.appendChild(out); let ran=0;
   window.__t.agentWireActs(out,{pending:[{label:'Send to Maria',confirmLabel:'Send',run:()=>{ ran++; return 'Sent to Maria.'; }}],open:null});
   const btns=[...out.querySelectorAll('button')].map(x=>x.textContent); const before=ran; out.querySelector('button.btn-primary').click(); await new Promise(r=>setTimeout(r,100));
   return { btns, before, ran, text:out.textContent };
 });
 ck('the Confirm button is shown first and runs the action only when tapped', wired.btns[0]==='Send'&&wired.btns[1]==='Cancel'&&wired.before===0&&wired.ran===1&&/Sent to Maria/.test(wired.text), wired);
 const cancelled=await p.evaluate(async()=>{ const out=document.createElement('div'); out.innerHTML='<div class="ag-msg">x</div>'; document.body.appendChild(out); let ran=0; window.__t.agentWireActs(out,{pending:[{label:'L',run:()=>{ ran++; }}],open:null}); out.querySelector('button.btn-ghost').click(); await new Promise(r=>setTimeout(r,50)); return { ran, text:out.textContent }; });
 ck('Cancel runs nothing', cancelled.ran===0&&/Cancelled/.test(cancelled.text), cancelled);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
