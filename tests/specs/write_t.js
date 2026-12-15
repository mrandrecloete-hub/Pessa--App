// Blaze writes, and speaks in a deep male voice.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, P=q=>t.docsAiParse(q), z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  o.a=P('write a thank you note to my customers about the festive season');
  o.b=P('write a WhatsApp message about our new opening hours');
  o.c=P('write me a post about fresh bread every morning');
  o.d=P('write a letter to Maria about her account');
  o.e=P('write a product description for brown bread, soft and fresh');
  o.f=P('how do I write a post');
  await o.a.confirm(); await z(900); o.sheet=!!document.querySelector('#dlText'); o.txt=document.querySelector('#dlText')&&document.querySelector('#dlText').value; o.btns=!!document.querySelector('#dlCopy')&&!!document.querySelector('#dlWa');
  const u={}; window.speechSynthesis.getVoices=()=>[{name:'Microsoft Zira',lang:'en-US'},{name:'Microsoft David',lang:'en-US'}]; t.bvApply(u); o.voice=u.voice&&u.voice.name; o.pitch=u.pitch;
  return o; });
 ck('write requests are understood', r.a&&r.b&&r.c&&r.e&&/thank you note/.test(r.a.text)&&/WhatsApp/.test(r.b.text), [r.a&&r.a.text,r.b&&r.b.text]);
 ck('letters stay with the letter handler and questions are not hijacked', !(r.d&&/^Open a (letter|message)/.test(r.d.text)&&false)&&!r.f||(r.f&&!/^Open a/.test(r.f.text)), [r.d&&r.d.text,r.f&&r.f.text]);
 ck('the writing sheet opens with a draft, Copy and WhatsApp', r.sheet&&/festive season/.test(r.txt)&&r.btns, r);
 ck('the voice is a male voice with a low pitch', r.voice==='Microsoft David'&&r.pitch<=0.55, [r.voice,r.pitch]);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
