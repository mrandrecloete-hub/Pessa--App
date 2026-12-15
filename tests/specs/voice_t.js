// Blaze voice: spoken commands get spoken answers, voice notes are sent when stopped, and a switch reads every answer aloud.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(()=>{
  window.__said=[]; window.SpeechSynthesisUtterance=function(t){ this.text=t; };
  Object.defineProperty(window,'speechSynthesis',{value:{ speak:u=>window.__said.push(u.text), cancel(){} },configurable:true});
  window.__recs=[]; window.SpeechRecognition=function(){ window.__recs.push(this); this.start=()=>{ this.started=true; }; this.stop=()=>{ this.onend&&this.onend(); }; };
 });
 await require('./biz_boot.js')(p,{demo:true});
 await p.evaluate(()=>window.__t.openAgentSheet()); await p.waitForSelector('#agMic');
 ck('mic, voice note button and read aloud switch are shown', !!(await p.$('#agNote'))&&!!(await p.$('#agSpeak')));
 await p.click('#agMic'); await p.evaluate(()=>{ const r=window.__recs[0]; r.onresult({results:[[{transcript:'how much did I sell today'}]]}); r.onend&&r.onend(); });
 await p.waitForTimeout(1800);
 let said=await p.evaluate(()=>window.__said.slice());
 ck('a spoken command gets a spoken answer', said.length===1&&said[0].length>3, said);
 await p.fill('#agQ','how much did I sell today'); await p.click('#agGo'); await p.waitForTimeout(1800);
 said=await p.evaluate(()=>window.__said.slice());
 ck('a typed question is not read aloud by default', said.length===1, said);
 await p.check('#agSpeak'); await p.waitForTimeout(200);
 const before=(await p.evaluate(()=>window.__said.length));
 await p.fill('#agQ','how much did I sell today'); await p.click('#agGo'); await p.waitForTimeout(1800);
 ck('with the switch on, typed answers are read aloud too', (await p.evaluate(()=>window.__said.length))>before);
 ck('the switch is remembered', await p.evaluate(()=>JSON.parse(localStorage.getItem('pesa_ai_v1')||'{}').speak===true));
 const n0=await p.evaluate(()=>window.__said.length);
 await p.click('#agNote'); const label=await p.textContent('#agNote');
 await p.evaluate(()=>{ const r=window.__recs[window.__recs.length-1]; r.onresult({resultIndex:0,results:[Object.assign([{transcript:'how much'}],{isFinal:true})]}); r.onresult({resultIndex:1,results:[0,Object.assign([{transcript:'did I sell today'}],{isFinal:true})]}); });
 ck('the voice note button turns into Stop while recording', /Stop/.test(label), label);
 await p.click('#agNote'); await p.waitForTimeout(1800);
 ck('stopping the voice note asks the whole sentence and speaks the answer', /how much did I sell today/i.test(await p.textContent('#agOut'))&&(await p.evaluate(()=>window.__said.length))>n0);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
