// Blaze's ElevenLabs voice through the shop's speak function (mocked): used when on, phone voice when it fails.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,600):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, z=ms=>new Promise(r=>setTimeout(r,ms)), o={};
  localStorage.setItem('pesa_ai_v1',JSON.stringify({url:'https://example.supabase.co/functions/v1/assistant',key:'secret-key-123',on:true}));
  const said=[]; window.speechSynthesis.cancel=()=>{}; window.speechSynthesis.speak=u=>{ said.push(u.text); setTimeout(()=>u.onend&&u.onend(),10); };
  const calls=[]; let mode='ok'; const realFetch=window.fetch;
  window.fetch=(u,opt)=>{ if(/\/functions\/v1\/speak$/.test(u)){ calls.push({u,h:opt.headers,b:JSON.parse(opt.body)}); if(mode==='fail') return Promise.resolve({ok:false,status:502,json:()=>Promise.resolve({error:'voice_failed'})}); return Promise.resolve({ok:true,blob:()=>Promise.resolve(new Blob([new Uint8Array([1,2,3])],{type:'audio/mpeg'}))}); } return realFetch(u,opt); };
  const played=[]; window.Audio=function(src){ this.src=src; this.play=()=>{ played.push(src); setTimeout(()=>this.onended&&this.onended(),20); return Promise.resolve(); }; this.pause=()=>{}; };
  o.offDefault=t.bvRemoteOn();
  localStorage.setItem('pesa_eleven_v1','1'); o.on=t.bvRemoteOn(); o.url=t.bvUrl();
  let doneCalled=false; t.hotSay('Hello Founder, I am here.',()=>{doneCalled=true;}); await z(400);
  o.calls=calls.length; o.hdr=calls[0]&&calls[0].h['x-pesa-key']; o.txt=calls[0]&&calls[0].b.text; o.played=played.length; o.browser=said.length; o.done=doneCalled;
  mode='fail'; said.length=0; let d2=false; t.hotSay('Second line.',()=>{d2=true;}); await z(500);
  o.fallback=said.slice(); o.d2=d2; o.down=!t.bvRemoteOn(); const c0=calls.length; said.length=0; t.hotSay('Third line.'); await z(400); o.noRetry=calls.length===c0; o.third=said.slice();
  o.toast=/studio voice could not be reached/.test(document.body.textContent);
  localStorage.removeItem('pesa_eleven_v1'); o.off=t.bvRemoteOn();
  return o; });
 ck('off by default, on when switched on with the server address and key', r.offDefault===false&&r.on===true&&r.url==='https://example.supabase.co/functions/v1/speak', [r.offDefault,r.on,r.url]);
 ck('Blaze speaks through the speak function with the access key header, not the phone voice', r.calls===1&&r.hdr==='secret-key-123'&&r.txt==='Hello Founder, I am here.'&&r.played===1&&r.browser===0&&r.done, r);
 ck('when the function fails he falls back to the phone voice, tells the owner, and does not keep retrying', r.fallback.length===1&&r.d2&&r.down&&r.noRetry&&r.third.length===1&&r.toast, r);
 ck('switching it off goes back to the phone voice', r.off===false, r.off);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
