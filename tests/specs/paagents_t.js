// Page agents: every page has its own agent. Blaze passes a command to the agent of that page, which opens the page's own form,
// fills it in and presses the page's own button only after the owner taps Confirm. The Email agent sends only after Confirm too.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const z=ms=>new Promise(r=>setTimeout(r,ms));
 const list=await p.evaluate(()=>{ const t=window.__t; return t.paAgents().map(a=>a.name); });
 ck('every page has an agent, the main pages by name', list.length>=25&&['Customers agent','Stock agent','Till agent','Suppliers agent','Wastage agent','Email agent','Security agent'].every(n=>list.indexOf(n)>-1), list);
 const sup=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)); const n0=t.State.suppliers.length;
   const r=t.agentParse('add supplier Namib Wholesale 0612345678'); const o={ text:r.text, run:!!r.run };
   t.agDockSay('add supplier Namib Wholesale 0612345678'); await z(900);
   o.name=(document.getElementById('supName')||{}).value; o.phone=(document.getElementById('supPhone')||{}).value; o.before=t.State.suppliers.length-n0;
   const y=document.getElementById('bzYes'); o.yes=y&&y.textContent; if(y) y.click(); await z(2500);
   o.after=t.State.suppliers.length-n0; o.dock=(document.getElementById('bzMsg')||{}).textContent; return o; });
 ck('the Suppliers agent takes "add supplier"', /^Suppliers agent/.test(sup.text||'')&&sup.run, sup);
 ck('it opens Add supplier and fills it in', sup.name==='Namib Wholesale'&&sup.phone==='0612345678', sup);
 ck('nothing is saved before Confirm', sup.before===0&&/Save supplier/.test(sup.yes||''), sup);
 ck('after Confirm it presses Save and the supplier is saved', sup.after===1&&/saved as a supplier/.test(sup.dock||''), sup);
 const ws=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)); const pr=t.State.products[0]; const q0=pr.stockQty;
   t.agDockSay('record wastage 2 '+pr.name+' damaged'); await z(900);
   const o={ prod:(document.getElementById('wProd')||{}).value===pr.id, qty:(document.getElementById('wQty')||{}).value, reason:(document.getElementById('wReason')||{}).value, yes:(document.getElementById('bzYes')||{}).textContent, same:t.State.products[0].stockQty===q0 };
   t.closeModal(); return o; });
 ck('the Wastage agent fills in wastage and waits for Confirm before stock changes', ws.prod&&ws.qty==='2'&&ws.reason==='damage'&&/Record wastage/.test(ws.yes||'')&&ws.same, ws);
 const live=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)); t.openCustomerSheet(null); await z(200);
   const a=t.agentParse('fill phone with 0819999999'); a.run(); await z(200); const o={ text:a.text, phone:document.getElementById('cfPhone').value };
   o.del=t.agentParse('press delete').text; o.save=t.agentParse('save it').text; t.closeModal(); return o; });
 ck('on an open form any agent fills a field by its name', live.phone==='0819999999', live);
 ck('removals are refused and save waits for Confirm', /never done by Blaze|cannot see a button/.test(live.del||'')&&/after you tap Confirm/.test(live.save||''), live);
 const em=await p.evaluate(async()=>{ const t=window.__t; const r=t.agentParse('email joe@example.com saying your order is ready'); return { text:r.text, label:r.confirmLabel, lines:r.lines }; });
 ck('the Email agent drafts to the typed address and only goes on Confirm', /^Email agent/.test(em.text||'')&&/Send email|Open the email/.test(em.label||'')&&(em.lines||[]).some(l=>/joe@example.com/.test(l)), em);
 const ag=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)); const r=t.agentParse('show agents'); r.run(); await z(200); const n=document.querySelectorAll('[data-pa]').length; t.closeModal(); return n; });
 ck('"show agents" lists every page agent', ag>=25, ag);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
