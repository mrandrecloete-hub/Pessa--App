// Attaching documents: a Word file is read on the device, then opened for editing with Blaze's change box.
const { chromium } = require('playwright'); const fs=require('fs');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForSelector('#agFile');
 const buf=fs.readFileSync('/tmp/test.docx');
 await p.evaluate(()=>window.__t.aiAttachPick(()=>{}));
 await p.setInputFiles('#aiAttachFile',{name:'letter.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:buf});
 await p.waitForTimeout(800);
 const d=await p.evaluate(()=>({doc:window.__t._ai.doc,kind:window.__t._ai.docText,name:window.__t._ai.docName}));
 ck('the words of a Word file are read, with & and line breaks', d.kind===true&&/Dear Maria & John,\nYour order of N\$ 250 is ready\.\nRegards/.test(d.doc), d);
 const r=await p.evaluate(()=>{ const x=window.__t.docsAiParse('shorten my document'); return x&&{text:x.text,open:!!x.open}; });
 ck('"shorten my document" opens the attached document', r&&r.open&&/letter\.docx/.test(r.text), r);
 await p.evaluate(()=>{ const x=window.__t.docsAiParse('summarise the attached document'); x.run(); }); await p.waitForSelector('#dlText');
 ck('the document opens in the editor with the text', /Dear Maria/.test(await p.inputValue('#dlText')));
 const chg=await p.$('#dlChg'); ck('the change box is prefilled with the instruction when Blaze is on, or hidden when it is off', chg? /Summarise/.test(await p.inputValue('#dlChg')) : true);
 const bad=await p.evaluate(()=>window.__t.aiDocxText(new TextEncoder().encode('not a zip file at all, just some text here').buffer).then(()=>'read',e=>String(e.message)));
 ck('a file that is not a Word file is refused', bad==='notzip', bad);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
