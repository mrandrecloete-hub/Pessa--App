// Blaze goes back and changes things: a field on the open form ("change the date to 15 December", "make it 3 not 2"), or a saved
// record found by what the owner says ("change yesterday's fuel expense to N$250"). It shows old -> new and saves only after Confirm.
// Locked records (issued invoices, sales, wastage) are refused with the reason, and filed months are kept as filed.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const ex=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)); const y=new Date(Date.now()-86400000); y.setHours(9,0,0,0);
   const d=t.refs.expenses.doc(); await d.set({ category:'Transport', amount:200, note:'fuel', paidFrom:'Cash', ref:'', createdAt:y.toISOString() }); await z(300);
   const r=t.agentParse("change yesterday's fuel expense to N$250"); const o={ text:r.text, run:!!r.run };
   t.agDockSay("change yesterday's fuel expense to N$250"); await z(1400);
   o.amt=(document.getElementById('efAmt')||{}).value; const y2=document.getElementById('bzYes'); o.yes=y2&&y2.textContent; o.dock=(document.getElementById('bzMsg')||{}).textContent;
   o.before=(t.State.expenses.find(e=>e.id===d.id)||{}).amount; if(y2) y2.click(); await z(2500); o.after=(t.State.expenses.find(e=>e.id===d.id)||{}).amount; t.closeModal(); return o; });
 ck('Blaze finds yesterday\'s fuel expense', /Transport/.test(ex.text||'')&&ex.run, ex);
 ck('it opens the expense with 250 and asks for Confirm', ex.amt==='250'&&/Save/.test(ex.yes||''), ex);
 ck('nothing is saved before Confirm, and after Confirm the expense is 250', Number(ex.before)===200&&Number(ex.after)===250, ex);
 const fm=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)); t.openDocForm('quote', null); await z(300);
   const r=t.agentParse('change the valid until date to 15 December 2026'); if(r.run) r.run(); await z(200); const o={ text:r.text, valid:(document.getElementById('dfValid')||{}).value };
   const a=t.agentParse('go back and fix the notes'); o.ask=a.text; const v=t.agentParse('deliver after 10 am'); if(v.run) v.run(); await z(200); o.notes=(document.getElementById('dfNotes')||{}).value; t.closeModal(); return o; });
 ck('on an open form Blaze changes the date', fm.valid==='2026-12-15', fm);
 ck('"go back and fix the notes" asks for the value and takes the next message', /what should/.test(fm.ask||'')&&/Deliver after 10 am/.test(fm.notes||''), fm);
 const no=await p.evaluate(()=>{ const t=window.__t; return { inv:t.agentParse('change invoice INV-0001 date to 15 december').text, w:t.agentParse('change the wastage quantity to 3').text, lang:t.agentParse('change the language to english').text }; });
 ck('issued invoices and wastage are refused with the reason', /stays exactly as it was issued|could not find/.test(no.inv||'')&&/never changed/.test(no.w||''), no);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
