// Voice commands were removed: no Hey Blaze, no microphone buttons. Pesa is typing only (the Voice note stays, see voice_t).
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(()=>{ window.__recs=[]; window.SpeechRecognition=function(){ window.__recs.push(this); this.start=()=>{ this.started=true; }; this.stop=()=>{}; this.abort=()=>{}; };
  Object.defineProperty(window,'speechSynthesis',{value:{ speak(){}, cancel(){} },configurable:true}); window.SpeechSynthesisUtterance=function(t){ this.text=t; }; });
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(()=>localStorage.setItem('pesa_hot_v1','1'));
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForSelector('#agQ'); await p.waitForTimeout(1500);
 ck('Hey Blaze has no switch and never listens, even if an old setting was on', !(await p.$('#agHot'))&&await p.evaluate(()=>window.__recs.length===0));
 ck('no microphone button in the Blaze panel, the Voice note is still there', !(await p.$('#agMic'))&&!!(await p.$('#agNote')));
 await p.keyboard.press('Escape'); await p.evaluate(()=>window.__t.go&&window.__t.go('sell')).catch(()=>{});
 ck('no hot word dot', !(await p.$('#hotDot')));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
