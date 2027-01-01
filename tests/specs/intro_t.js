// The sign up and sign in pages: no welcome robot over either (removed by the owner, 2026-12-28), nothing spoken, and the sign up page with the owner’s picture fits every screen.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await ctx.addInitScript(()=>{ window.__said=[]; window.SpeechSynthesisUtterance=function(t){ this.text=t; };
  Object.defineProperty(window,'speechSynthesis',{value:{ speak:u=>window.__said.push({t:u.text,lang:u.lang,pitch:u.pitch,voice:u.voice&&u.voice.name}), cancel(){}, getVoices:()=>[{name:'Microsoft Zira',lang:'en-US'},{name:'Google UK English Male',lang:'en-GB'},{name:'Microsoft Guy Online',lang:'en-US'}] },configurable:true}); });
 await p.addInitScript(()=>{ try{ localStorage.setItem('pesaNoPreview','1'); }catch(e){} });
 await p.goto('http://localhost:8933/index.html'); await p.waitForFunction(()=>window.__t&&window.__t.showAuthScreen,null,{timeout:15000});
 await p.evaluate(()=>{ window.__pesaIntroForce=true; window.__t.showAuthScreen('register'); });
 await p.waitForTimeout(400); ck('the robot never covers the sign up page, the owner’s picture is there instead', await p.evaluate(()=>!document.getElementById('pesaIntro')&&document.querySelector('.regpage .reg-scene').getAttribute('src')==='assets/hero.webp'&&document.querySelectorAll('.regpage img').length===1&&document.querySelector('.regpage .reg-scene').naturalWidth===1235));
 for(const w of [320,360,412,768,1280]){ await p.setViewportSize({width:w,height:900}); await p.waitForTimeout(350); const x=await p.evaluate(()=>{ const q=s=>document.querySelector(s).getBoundingClientRect(), h=q('.reg-hello'), n=q('#rcCompanyName'), g=q('#rcSubmit'); return {side:document.documentElement.scrollWidth-innerWidth, hit:h.left<n.right&&n.left<h.right&&h.top<n.bottom&&n.top<h.bottom, btn:Math.round(g.bottom)}; }); ck('the sign up page fits at '+w+' wide', x.side<=0&&!x.hit&&x.btn<1200, x); }   // Country and Language (owner, 2027-01-01) make the form taller, so a phone scrolls to the button
 await p.setViewportSize({width:412,height:915});
 await p.evaluate(()=>window.__t.showAuthScreen('login')); await p.waitForTimeout(1200);
 ck('sign in opens at once: no robot, nothing on top, nothing spoken', await p.evaluate(()=>{ const s=document.getElementById('authScreen'), e=document.elementFromPoint(innerWidth/2,innerHeight/2); return !document.getElementById('pesaIntro')&&s.style.display==='flex'&&s.contains(e)&&window.__said.length===0; }), await p.evaluate(()=>window.__said));
 ck('the welcome and its two pictures are really out of the app', await p.evaluate(async()=>{ const x=await(await fetch('app.js')).text(); return !/pesaIntroStart|INTRO_TOP|INTRO_BOT|agIntro/.test(x); }));
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?fail+' FAILED':'ALL OK'); process.exit(fail?1:0);
})();
