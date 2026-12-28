// The welcome intro: Blaze appears and speaks (US voice, low and strong), the Pesa name and logo appear, then it fades into sign in.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(()=>{ window.__said=[]; window.SpeechSynthesisUtterance=function(t){ this.text=t; };
  Object.defineProperty(window,'speechSynthesis',{value:{ speak:u=>window.__said.push({t:u.text,lang:u.lang,pitch:u.pitch,voice:u.voice&&u.voice.name}), cancel(){}, getVoices:()=>[{name:'Microsoft Zira',lang:'en-US'},{name:'Google UK English Male',lang:'en-GB'},{name:'Microsoft Guy Online',lang:'en-US'}] },configurable:true}); });
 await p.addInitScript(()=>{ try{ localStorage.setItem('pesaNoPreview','1'); }catch(e){} });
 await p.goto('http://localhost:8933/index.html'); await p.waitForFunction(()=>window.__t&&window.__t.showAuthScreen,null,{timeout:15000});
 ck('the intro does not run in automated test browsers unless asked (so other tests are not blocked)', await p.evaluate(()=>{ window.__t.showAuthScreen('register'); return !document.getElementById('pesaIntro'); }));
 await p.evaluate(()=>{ window.__pesaIntroForce=true; window.__t.showAuthScreen('register'); });
 await p.waitForTimeout(400); ck('the robot never covers the sign up page, the owner’s picture is there instead', await p.evaluate(()=>!document.getElementById('pesaIntro')&&document.querySelector('.regpage .reg-scene').getAttribute('src')==='assets/signup-devices.webp'&&document.querySelectorAll('.regpage img').length===1&&document.querySelector('.regpage .reg-scene').naturalWidth===825));
 for(const w of [320,360,412,768,1280]){ await p.setViewportSize({width:w,height:900}); const x=await p.evaluate(()=>{ const q=s=>document.querySelector(s).getBoundingClientRect(), h=q('.reg-hello'), n=q('#rcCompanyName'), g=q('#rcSubmit'); return {side:document.documentElement.scrollWidth-innerWidth, hit:h.left<n.right&&n.left<h.right&&h.top<n.bottom&&n.top<h.bottom, btn:Math.round(g.bottom)}; }); ck('the sign up page fits at '+w+' wide', x.side<=0&&!x.hit&&x.btn<900, x); }
 await p.setViewportSize({width:412,height:915});
 await p.evaluate(()=>window.__t.showAuthScreen('login'));
 await p.waitForSelector('#pesaIntro',{state:'attached'});
 const ph=[]; for(let i=0;i<30;i++){ const c=await p.evaluate(()=>{ const o=document.getElementById('pesaIntro'); return o?o.className:'gone'; }); if(!ph.length||ph[ph.length-1]!==c) ph.push(c); if(c==='gone') break; await p.waitForTimeout(250); }
 const said=await p.evaluate(()=>window.__said);
 ck('the intro goes through its steps: Blaze, welcome, brand, then fades out', ph.some(x=>/p1/.test(x))&&ph.some(x=>/p2/.test(x))&&ph.some(x=>/p3/.test(x))&&ph.some(x=>/out/.test(x)||x==='gone'), ph);
 ck('Blaze says welcome in a low strong US voice (a male en-US voice is picked)', said.length===1&&/Welcome to Pesa/.test(said[0].t)&&said[0].lang==='en-US'&&said[0].pitch<0.8&&/Guy/.test(said[0].voice), said);
 await p.waitForTimeout(800);
 ck('it is gone after about six seconds and the sign in page is there', await p.evaluate(()=>!document.getElementById('pesaIntro')&&!document.getElementById('pesaIntroCss')&&document.getElementById('authScreen').style.display==='flex'));
 ck('it plays once per visit', await p.evaluate(()=>{ window.__pesaIntroForce=false; window.__t.showAuthScreen('login'); return !document.getElementById('pesaIntro'); }));
 // skip, then switched off: each on a fresh visit
 await p.evaluate(()=>sessionStorage.clear());
 await p.addInitScript(()=>{ window.__pesaIntroForce=true; });
 await p.goto('http://localhost:8933/index.html'); await p.waitForFunction(()=>window.__t&&document.querySelector('.regpage'),null,{timeout:15000}); await p.evaluate(()=>window.__t.showAuthScreen('login')); await p.waitForSelector('.pi-skip',{timeout:15000}); await p.click('.pi-skip'); await p.waitForTimeout(900);
 ck('Skip ends it at once', await p.evaluate(()=>!document.getElementById('pesaIntro')));
 await p.evaluate(()=>{ localStorage.setItem('pesa_intro_off','1'); sessionStorage.clear(); });
 await p.goto('http://localhost:8933/index.html'); await p.waitForTimeout(1500); await p.evaluate(()=>window.__t.showAuthScreen('login')); await p.waitForTimeout(300);
 ck('switched off, it does not play', await p.evaluate(()=>!document.getElementById('pesaIntro')));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
