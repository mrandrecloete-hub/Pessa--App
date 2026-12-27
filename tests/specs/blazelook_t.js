// Blaze refuses a shop question he has a look up for: his answer is started for him, once, and only a look up that was on offer counts.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,420):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','content-type':'application/json'}; let say=()=>'', seen=[];
 await p.route('https://blaze.example.com/**',r=>{ const q=r.request(); if(q.method()==='OPTIONS') return r.fulfill({status:204,headers:H}); const d=JSON.parse(q.postData()); seen.push(d.prompt); r.fulfill({status:200,headers:H,body:JSON.stringify({content:say(d.prompt,seen.length)})}); });
 await p.evaluate(async()=>{ const T=window.__t; await T.refs.customers.doc().set({name:'Maria',balance:200,createdAt:new Date().toISOString()}); T.aiSave({bzSrv:'https://blaze.example.com',bzSrvKey:'made-up-key',key:'',web:false}); await new Promise(r=>setTimeout(r,400)); });
 const ask=async(q,f)=>{ say=f; seen=[]; const a=await p.evaluate(async q=>{ try{ const a=await window.__t.aiAsk(q); return {text:a.text,lines:a.lines||[],used:a.used||[],notes:a.notes||[]}; }catch(e){ return {text:'ERR '+e.message,lines:[],used:[],notes:[]}; } },q); a.n=seen.length; return a; };
 const pre=s=>s.endsWith('<tool_call>\n{"name": "');
 let r=await ask('who owes me money for bread',(s,n)=>pre(s)?'customers_owing", "arguments": {}}\n</tool_call>':n===1?'I cannot look up what customers owe.':'Maria owes you N$200.00.');
 ck('a refusal becomes the look up, and the answer has the figure',r.used.join()==='customers_owing'&&/200/.test(r.text)&&r.n===3,r);
 r=await ask('wie van my kliente skuld my nog geld',(s,n)=>pre(s)?'customers_owing", "arguments": {}}\n</tool_call>':n===1?'Maak die klant se rekening oop en tik die knoppie.':'Een klant vertrouwensit 120 dollars.');
 ck('Afrikaans: Pesa states the figures itself, not his sentence',/jou rekords/.test(r.text)&&/Maria: owes N\$200\.00/.test(r.lines.join('|'))&&!/vertrouwensit/.test(JSON.stringify(r)),r);
 r=await ask('who owes me money for milk',(s,n)=>n===1?'<tool_call>\n{"name": "customers_owing", "arguments": {}}\n</tool_call>':'Maria owes you N$950.00.');
 ck('a wrong amount is replaced by the recorded one',!/950/.test(JSON.stringify(r))&&/200\.00/.test(r.lines.join('|')),r);
 r=await ask('who owes me money for rice',(s,n)=>pre(s)?'delete_everything", "arguments": {}}\n</tool_call>':'I cannot look that up.');
 ck('a look up that was not on offer is never run',r.used.length===0&&/cannot look that up/.test(r.text)&&r.n===2,r);
 r=await ask('how do I change what customers owe',()=>'I cannot change that here.'); ck('how do I and change questions are not forced',r.n===1&&r.used.length===0,r);
 r=await ask('who owes me money for eggs',(s,n)=>n===1?'<tool_call>\n{"name": "customers_owing", "arguments": {}}\n</tool_call>':'Maria owes you N$200.00.'); ck('a good answer is left alone',r.text==='Maria owes you N$200.00.'&&r.n===2,r);
 r=await ask('make an invoice for Maria for 3 brown bread',()=>"I can't make invoices."); ck('a job he cannot do is said plainly, with words that work',!/can't make invoices/.test(r.text)&&/Nothing was changed/.test(r.text)&&/make an invoice for Maria for 3 bread/.test(r.text),r);
 ck('no page errors',errs.length===0,errs);
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})().catch(e=>{ console.log('  FAIL',e.message.slice(0,400)); process.exit(1); });
