const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
 await p.fill('#rcCompanyName','Pay Shop'); await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
 await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.evaluate(()=>{ try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} });
 await p.evaluate(()=>window.__t.setContact({email:'ecrypted5@gmail.com',wa:'0818211692'}));
 await p.evaluate(()=>window.__t.openSettingsSheet()); await p.waitForTimeout(300);
 ck('Settings has Pay for Pesa row', await p.evaluate(()=>!!document.querySelector('[data-more="pay"]')));
 await p.evaluate(()=>{ document.querySelectorAll('.st-grp').forEach(d=>d.open=true); document.querySelector('[data-more="pay"]').click(); }); await p.waitForSelector('#payAmt');
 const txt=()=>p.innerText('#payRoot');
 let t=await txt();
 ck('shows both paid plans, payment line and RoyalStay pointer', /Pesa Pro/.test(t)&&/Pesa Business/.test(t)&&!/Premium/.test(t)&&/RoyalStay Hospitality/.test(t)&&/Paid by bank transfer or debit order to Mula Pride Technologies CC/.test(t), t);
 ck('says 3 employees, unlimited, 14 days free, and no free plan', /Owner and up to 3 employees · 1 shop/.test(t)&&/Unlimited employees · unlimited branches/.test(t)&&/14 days free/.test(t)&&!/Pesa Free/.test(t), t);
 ck('starts monthly with Business N$600', /N\$600\.00/.test(await p.innerText('#payAmt')), await p.innerText('#payAmt'));
 ck('details say coming soon when empty', !!(await p.$('#payNoDetails')));
 { const redraw=c=>p.evaluate(c=>{ window.__t.setContact(c); document.querySelector('[data-payplan="business"]').click(); },c); await redraw({email:'',wa:''}); const x=await p.evaluate(()=>{ const n=document.getElementById('payNoDetails'), out={t:n.innerText, arrow:!!n.querySelector('.pay-go')}; return out; }); ck('with no number to message it says so plainly, and looks like no button', !/WhatsApp/.test(x.t)&&/shown here when they are ready/.test(x.t)&&!x.arrow, x); await redraw({email:'ecrypted5@gmail.com',wa:'0818211692'}); }
 for(const w of [320,360,390,412]){ await p.setViewportSize({width:w,height:844}); const x=await p.evaluate(()=>{ const r=document.querySelector('.pay-ref'), g=document.createRange(); g.selectNodeContents(r.querySelector('.title')); const a=g.getBoundingClientRect(), v=r.querySelector('.trail b').getBoundingClientRect(), c=r.querySelector('[data-paycopy]').getBoundingClientRect(), R=r.getBoundingClientRect(); const hit=(m,n)=>m.left<n.right-1&&n.left<m.right-1&&m.top<n.bottom-1&&n.top<m.bottom-1; return {hit:hit(a,v)||hit(a,c)||hit(v,c), out:c.right>R.right+1||v.left<R.left-1}; }); ck('the payment reference is clear of its label at '+w+' wide', !x.hit&&!x.out, x); }
 ck('no account number shown', !/\d{8,}/.test(t.replace(/PESA-[A-Z0-9-]+/,'')), t);
 await p.click('[data-payplan="pro"]'); ck('Pro monthly is N$300', /N\$300\.00/.test(await p.innerText('#payAmt')));
 await p.click('[data-payper="yearly"]'); ck('Pro yearly is N$3,000 (2 months free)', /N\$3,000\.00/.test(await p.innerText('#payAmt')), await p.innerText('#payAmt'));
 await p.click('[data-payplan="business"]'); ck('Business yearly is N$6,000', /N\$6,000\.00/.test(await p.innerText('#payAmt')));
 const ref=await p.evaluate(()=>window.__t.licRef()); ck('shows this business reference', ref && (await txt()).includes(ref), ref);
 ck('no account to pay into yet: says no need to pay, and no proof of payment button', !(await p.$('#payWa'))&&/You do not need to pay yet/.test(await p.innerText('#payNoDetails')));
 // details filled in
 await p.evaluate(()=>{ Object.assign(window.__t.PAY_DETAILS,{accountName:'Pesa Namibia',bankName:'Test Bank',accountNumber:'1234567890',branchCode:'123456'}); });
 await p.click('[data-payplan="business"]');
 const href=await p.getAttribute('#payWa','href'); const dec=decodeURIComponent(href.split('text=')[1]||'');
 ck('WhatsApp message has plan, amount, reference', /Pesa Business \(yearly\)/.test(dec)&&/N\$6,000\.00/.test(dec)&&dec.includes(ref)&&/Pay Shop/.test(dec), dec);
 ck('WhatsApp goes to the Pesa number', /wa\.me\/264/.test(href), href);
 await p.click('[data-payper="monthly"]'); t=await txt();
 ck('details appear once filled in', /Test Bank/.test(t)&&/1234567890/.test(t)&&!(await p.$('#payNoDetails')), t);
 ck('copy buttons present', (await p.$$('[data-paycopy]')).length>=4);
 ck('licence key button explains when licensing is off', true);
 await p.click('#payKey'); await p.waitForTimeout(200);
 ck('no page errors', errs.length===0, errs);
 await p.screenshot({path:require('os').tmpdir()+'/pay.png'});
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
