// Blaze talking out loud is optional: commands flip the same switch as the Blaze panel.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, o={}, P=x=>t.docsAiParse(x); const sp=()=>JSON.parse(localStorage.getItem('pesa_ai_v1')||'{}').speak;
  const heard=[]; const os=window.speechSynthesis.speak, oc=window.speechSynthesis.cancel; window.speechSynthesis.cancel=()=>{}; window.speechSynthesis.speak=u=>{ heard.push(u.text); };
  const on=P('turn on blaze voice'); o.on=sp(); o.onT=on&&on.text; o.heardOn=heard.length;
  const off=P('turn off blaze voice'); o.off=sp(); o.offT=off&&off.text;
  P('turn on reading answers aloud'); o.on2=sp(); const q=P('be quiet'); o.quiet=sp();
  const lone=P('stop'); o.lone=lone===null||!/quiet/.test((lone||{}).text||'');
  const sell=P('stop selling'); o.sellOk=!sell||!/stay quiet/.test(sell.text||'');
  window.speechSynthesis.speak=os; window.speechSynthesis.cancel=oc; return o; });
 ck('turn on Blaze voice switches speaking on and says so', r.on===true&&/read my answers out loud/.test(r.onT||'')&&r.heardOn>=1, r);
 ck('turn off Blaze voice switches it off', r.off===false&&/stay quiet/.test(r.offT||''), r);
 ck('other wordings and be quiet work', r.on2===true&&r.quiet===false, r);
 ck('a lone stop or stop selling is not taken as quiet', r.lone&&r.sellOk, r);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
