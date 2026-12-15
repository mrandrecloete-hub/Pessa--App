// Blaze learns (facts, nicknames, corrections), suggests things, and Pesa checks figures before a preview.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, S=t.State, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
   o.rem=P('remember that we close at 5 on Saturdays'); o.mem=S.settings.blazeMem&&S.settings.blazeMem.facts.map(f=>f.t); o.dup=P('remember that we close at 5 on Saturdays').text;
   const A=S.products.find(x=>x.sellPrice>0&&x.stockQty>3); const nick='zzcola'; o.al=P('when I say '+nick+' I mean '+A.name).text;
   const sell=P('sell 2 '+nick+' and 1 '+nick); o.aliasSell=sell&&sell.text;
   o.list=P('what have you learned'); o.pre=t.docLearnPrefix();
   const fg=P('forget that we close at 5'); o.fgText=fg&&fg.text; await fg.confirm(); o.afterForget=S.settings.blazeMem.facts.length;
   t.docLearnSeen('how do I bake a cake for a party','ai'); t.docLearnSeen('how do I bake a cake for a party','ai'); o.unk=S.settings.blazeMem.unknown.map(u=>u.n);
   const ex=P('export what you learned'); o.exText=ex&&ex.text;
   const sg=P('what can you do'); o.sg=sg&&sg.lines.length; o.sgChoices=sg&&sg.choices.length;
   o.sugg=t.docSuggestions().length;
   // checks
   const good=t.pcDraft({number:'INV-1',items:[{qty:2,unitPrice:10},{qty:1,unitPrice:5.5}],taxSnap:{total:25.5,registered:false}});
   const bad=t.pcDraft({number:'INV-2',items:[{qty:2,unitPrice:10}],taxSnap:{total:99,registered:false}});
   const empty=t.pcDraft({number:'X',items:[]});
   o.good=good.filter(x=>x.level==='fail').length; o.bad=bad.filter(x=>x.level==='fail').length; o.empty=empty.some(x=>x.level==='fail');
   const split=t.pcDraft({number:'S',items:[{qty:1,unitPrice:100}],payments:[{method:'cash',amount:30},{method:'card',amount:50}]}); o.split=split.some(x=>x.level==='fail');
   o.stockRows=t.pcRows('stock',[]).length; o.salesRows=t.pcRows('sales',[]).length;
   o.html=t.pcHtml(bad).indexOf('problem')>-1;
   const bk=await t.pcBooks(); o.books=bk.length>0;
   return o; });
 ck('remember that saves a fact and a repeat is noticed', /^Learned:/.test(r.rem.text)&&r.mem.length===1&&/already/.test(r.dup), r);
 ck('"when I say X I mean Y" is learned and used when selling', /Learned/.test(r.al)&&/Put in the cart|Sell/.test(r.aliasSell||''), r);
 ck('what have you learned lists it and the AI gets the facts', r.list&&r.list.lines.length>=1&&/close at 5/.test(r.pre), r);
 ck('forget asks first, then removes', /^Forget 1/.test(r.fgText)&&r.afterForget===0, r);
 ck('unanswered questions are counted and can be exported', r.unk.join()==='2'&&/Found/.test(r.exText), r);
 ck('suggestions are given on request and as choices', r.sg>=2&&r.sgChoices>=2&&r.sugg>=2, r);
 ck('a correct document passes the check', r.good===0, r.good);
 ck('a document whose tax total disagrees with its lines fails', r.bad>=1, r.bad);
 ck('an empty document and a split payment that does not add up fail', r.empty&&r.split, r);
 ck('list and books checks run', r.stockRows>=3&&r.salesRows>=2&&r.html&&r.books, r);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
