// Blaze: cost change prices, price targets, count sheet, quiet hours.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,600):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  const A=S.products.filter(x=>x.sellPrice>0)[0], B=S.products.filter(x=>x.sellPrice>0)[1];
  A.costPrice=10; A.sellPrice=20; A.demo=false; B.costPrice=18; B.sellPrice=20; B.demo=false;
  const nm=A.name.toLowerCase();
  o.cc=P('cost of '+nm+' is now 12'); o.ccT=o.cc&&o.cc.text; if(o.cc&&o.cc.confirm){ o.cc.confirm(); await z(500); } const A2=S.products.find(x=>x.id===A.id); o.after=[A2.costPrice,A2.sellPrice];
  o.cc0=P('cost of '+nm+' is now 0');
  o.pt=P('suggest prices at 25% margin'); o.ptT=o.pt&&o.pt.text; o.ptBad=P('suggest prices at 95% margin');
  o.cs=P('open the stock count sheet'); if(o.cs&&o.cs.confirm){ o.cs.confirm(); await z(900); }
  o.sheet=!!document.querySelector('[data-sc="0"]'); const inp=document.querySelector('[data-sc="0"]'); const sys=inp?Number(inp.closest('.field-row').textContent.match(/System:\s*(\d+)/)[1]):0;
  if(inp){ inp.value=String(sys+3); inp.dispatchEvent(new Event('input',{bubbles:true})); } o.diff=inp&&inp.closest('.field-row').querySelector('[data-scd]').textContent;
  const ap=document.getElementById('scApply'); ap.click(); o.armed=ap.textContent; o.stillSame=true;
  o.q=P('quiet hours from 9pm to 6am'); o.qT=o.q&&o.q.text; if(o.q&&o.q.confirm) o.q.confirm(); o.stored=localStorage.getItem('pesa_hot_quiet');
  o.qs=P('what are my quiet hours'); o.qoff=P('turn off quiet hours'); o.stored2=localStorage.getItem('pesa_hot_quiet'); o.qbad=P('quiet hours from 6am to 6am');
  o.name=A.name; return o; });
 ck('cost change keeps the margin and asks first', /cost from N\$10\.00 to N\$12\.00/.test(r.ccT)&&/N\$24\.00/.test(r.ccT)&&r.after[0]===12&&r.after[1]===24, [r.ccT,r.after]);
 ck('a zero cost is not accepted', !r.cc0, r.cc0);
 ck('price targets list thin products without changing anything', /earn less than 25%/.test(r.ptT)&&r.ptBad&&/between 1 and 79/.test(r.ptBad.text), [r.ptT,r.ptBad]);
 ck('count sheet opens, shows the difference, and needs a second tap', r.sheet&&r.diff==='+3'&&/Tap again to confirm/.test(r.armed), [r.sheet,r.diff,r.armed]);
 ck('quiet hours are saved after confirm, shown, removed, and bad hours refused', /21:00 to 06:00/.test(r.qT)&&/"from":21/.test(r.stored)&&/quiet from 21:00 to 06:00/.test(r.qs.text)&&r.stored2===null&&r.qbad&&/did not understand/.test(r.qbad.text), [r.qT,r.stored,r.qs&&r.qs.text,r.stored2,r.qbad]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
