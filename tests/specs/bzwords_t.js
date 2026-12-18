// Blaze understands shop owners in their own words: typos ("invioce", "expence"), short forms ("pls", "yday"), Namibian English
// ("eish how far with sales today") and Afrikaans ("hoeveel het ek vandag verkoop", "voeg klient Maria by"). It says how it read the
// words ("I read that as: ...") and still asks for Confirm before anything saves. "How do I ..." questions open the right help topic.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,400):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const w=await p.evaluate(()=>{ const t=window.__t, o={}; [['hoeveel het ek vandag verkoop','how much did I sell today'],['wie skuld my geld','who owes me?'],['uitgawe 150 vir vervoer','add expense 150 for transport'],
   ['pls make an invioce for Maria','make an invoice for Maria'],['cash up 2300','close the till counted 2300'],['email u@x.com saying u wat r done?','email u@x.com saying u wat r done?']].forEach(function(c){ o[c[0]]=t.bzWords(c[0]).text===c[1]?'ok':t.bzWords(c[0]).text; }); return o; });
 ck('the word list reads Afrikaans, typos and short forms, and leaves email addresses and bodies alone', Object.values(w).every(v=>v==='ok'), w);
 const r=await p.evaluate(()=>{ const t=window.__t, o={}; const a=t.docSmartParse('uitgawe 150 vir vervoer'); o.exp={ text:a.text, lines:a.lines, confirm:!!a.confirm };
   const s=t.docSmartParse('hoeveel het ek vandag verkoop'); o.sell={ text:s.text, lines:s.lines }; const h=t.docSmartParse('how do i add a product?'); o.how={ text:h.text, lines:h.lines, run:!!h.run }; return o; });
 ck('"uitgawe 150 vir vervoer" becomes an expense of N$150 that waits for Confirm', /150/.test(r.exp.text||'')&&r.exp.confirm&&/I read that as/.test((r.exp.lines||[]).join(' ')), r.exp);
 ck('"hoeveel het ek vandag verkoop" answers today\'s sales', !/did not understand/.test(r.sell.text||'')&&/I read that as/.test((r.sell.lines||[]).join(' ')), r.sell);
 ck('"how do I add a product?" opens help and gives the command', r.how.run&&/add product/.test((r.how.lines||[]).join(' ')), r.how);
 const ml=await p.evaluate(()=>{ const t=window.__t, o={}; ['send Maria an email saying hi','can you send emails?','emial jo@mail.com saying the order is ready','write to jo@mail.com that the stock arrived','let jo@mail.com know the order is ready'].forEach(function(q){ o[q]=!!t.agMailMatch(q); }); o.no=!t.agMailMatch('how much did I sell today'); return o; });
 ck('every way of asking for an email goes to the Email job', Object.values(ml).every(Boolean), ml);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
