// The Finance agent is an accounting and finance expert: it explains the ideas (double entry, trial balance, balance sheet, margin
// and markup, VAT, cash flow, working capital, debtors days, break even, month end), works things out (margin from a cost and price,
// price for a margin, VAT in and out at the rate set in Pesa, break even) and reads the owner's own books, read only.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(()=>{ const t=window.__t, o={}, s=function(q){ const x=t.agentParse(q)||{}; return (x.text||'')+' | '+(x.lines||[]).join(' | '); };
   ['what is double entry','what is the difference between margin and markup','what is a trial balance','what is VAT','what is working capital','wat is n balansstaat',
    'cost 50 sell 80','what price for a 30% margin on cost 50','how much vat is in 115','break even fixed costs 20000 margin 25%',
    'what is my gross margin this month','my debtors','what is my stock worth','my cash flow this month','explain my figures','my month end checklist',
    'add product Bread price 18 cost 12 stock 20'].forEach(function(q){ o[q]=s(q); });
   const bs=t.agentParse('show my balance sheet')||{}; o.bs={ text:bs.text, run:!!bs.run, confirm:!!bs.confirm }; return o; });
 ck('explains double entry with a worked example', /written twice/.test(r['what is double entry'])&&/debit of N\$100/.test(r['what is double entry']), r['what is double entry']);
 ck('margin and markup: 37.5% and 60%', /37\.5%/.test(r['what is the difference between margin and markup'])&&/60%/.test(r['what is the difference between margin and markup']), r['what is the difference between margin and markup']);
 ck('trial balance explained', /every account/.test(r['what is a trial balance']), r['what is a trial balance']);
 ck('VAT explained with the honest tax wording', /NamRA/.test(r['what is VAT'])&&/to be confirmed with NamRA and the relevant legal bodies/.test(r['what is VAT']), r['what is VAT']);
 ck('working capital explained', /current assets less current liabilities/.test(r['what is working capital']), r['what is working capital']);
 ck('Afrikaans: wat is n balansstaat', /owns, what it owes/.test(r['wat is n balansstaat']), r['wat is n balansstaat']);
 ck('cost 50 sell 80 gives margin and markup', /37\.5%/.test(r['cost 50 sell 80'])&&/60%/.test(r['cost 50 sell 80']), r['cost 50 sell 80']);
 ck('price for a 30% margin on cost 50 is 71.43', /71\.43/.test(r['what price for a 30% margin on cost 50']), r['what price for a 30% margin on cost 50']);
 ck('VAT taken out of 115', /15\.00/.test(r['how much vat is in 115']), r['how much vat is in 115']);
 ck('break even from fixed costs and margin', /80,?000/.test(r['break even fixed costs 20000 margin 25%']), r['break even fixed costs 20000 margin 25%']);
 ['what is my gross margin this month','my debtors','what is my stock worth','my cash flow this month','explain my figures','my month end checklist'].forEach(function(q){ ck('own figures: '+q, /Finance agent/.test(r[q])&&!/did not understand/.test(r[q]), r[q]); });
 ck('adding a product is left to the product command', !/margin 40%|markup 50%/.test(r['add product Bread price 18 cost 12 stock 20']), r['add product Bread price 18 cost 12 stock 20']);
 ck('the balance sheet is read from the books, with nothing to confirm', r.bs.run&&!r.bs.confirm&&/reading your books/.test(r.bs.text||''), r.bs);
 await p.evaluate(()=>{ const x=window.__t.agentParse('show my balance sheet'); x.run(); }); await p.waitForTimeout(1500);
 const dock=await p.evaluate(()=>{ const d=document.getElementById('bzDock'); return d?d.textContent:''; });
 ck('the balance sheet shows in the Blaze bar', /assets/i.test(dock)&&/equity/i.test(dock), dock.slice(0,300));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
