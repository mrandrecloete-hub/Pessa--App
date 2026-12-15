// Blaze fills in form fields, but never passwords, PINs or codes, and never saves.
const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,500):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await require('./biz_boot.js')(p,{demo:true});
 const r=await p.evaluate(async()=>{ const t=window.__t, P=q=>t.docsAiParse(q), o={};
  const d=document.createElement('div'); d.id='tf'; d.style.cssText='position:fixed;top:0;left:0;z-index:99999;background:#fff;padding:8px;';
  d.innerHTML='<div class="field"><label for="tfN">Customer name</label><input id="tfN"></div><div class="field"><label for="tfP">Phone number</label><input id="tfP"></div><div class="field"><label for="tfE">Email</label><input id="tfE"></div><div class="field"><label for="tfW">Password</label><input id="tfW" type="password"></div><div class="field"><label for="tfI">Manager PIN</label><input id="tfI"></div><div class="field"><label for="tfC">Category</label><select id="tfC"><option value="a">Drinks</option><option value="b">Bakery</option></select></div><div class="field"><label for="tfX">Price</label><input id="tfX" type="number"></div>';
  document.body.appendChild(d); const v=id=>document.getElementById(id).value;
  o.a=P('fill in name Maria Shikongo, phone 0811234567 and email maria@example.com'); o.va=[v('tfN'),v('tfP'),v('tfE')];
  o.b=P('put 25 in the price'); o.vb=v('tfX');
  o.c=P('fill in category bakery'); o.vc=v('tfC');
  o.d=P('fill in password with abc123'); o.vd=v('tfW');
  o.e=P('type 1234 in the manager pin'); o.ve=v('tfI');
  o.f=P('fill in name with Tate and password as xyz'); o.vf=[v('tfN'),v('tfW')];
  o.g=P('fill in colour red');
  return o; });
 ck('several fields are filled from one sentence', r.va.join('|')==='Maria Shikongo|0811234567|maria@example.com', r.va);
 ck('put 25 in the price and select by name work', r.vb==='25'&&r.vc==='b', [r.vb,r.vc]);
 ck('a password field is never filled', r.vd===''&&/never fill in passwords/.test(r.d.text), r.d);
 ck('a PIN field is never filled', r.ve===''&&/never fill/.test(r.e.text), r.e);
 ck('a mixed sentence fills the name and refuses the password', r.vf[0]==='Tate'&&r.vf[1]===''&&/never fill/.test(r.f.text), r);
 ck('an unknown field is reported, not guessed', r.g&&/could not find/.test(r.g.text), r.g);
 ck('it tells the owner to save it himself', /Save yourself/.test(r.a.text), r.a.text);
 ck('no page errors', errs.length===0, errs);
 await b.close(); console.log(fail?'FAIL':'PASS'); process.exit(fail?1:0); })();
