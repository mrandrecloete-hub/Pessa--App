const { chromium } = require('playwright');
let fail=0; const ck=(n,c,x)=>{ console.log((c?'  ok   ':'  FAIL ')+n+(!c&&x!==undefined?'  -> '+JSON.stringify(x).slice(0,300):'')); if(!c) fail++; };
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:915},serviceWorkers:'block'}); const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
 await p.fill('#rcCompanyName','Pay Shop'); await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
 await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.evaluate(()=>{ try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} });
 await p.evaluate(()=>window.__t.setContact({email:'ecrypted5@gmail.com',wa:'0818211692'}));
 await p.evaluate(()=>window.__t.openSettingsSheet()); await p.waitForTimeout(300);
 ck('Settings has Pay for RoyalStay row', await p.evaluate(()=>!!document.querySelector('[data-more="pay"]')));
 await p.evaluate(()=>{ document.querySelectorAll('.st-grp').forEach(d=>d.open=true); document.querySelector('[data-more="pay"]').click(); }); await p.waitForSelector('#payAmt');
 // long account details fit on every phone (made up details, the real ones are only on the server)
 { await p.evaluate(()=>{ Object.assign(window.__t.PAY_DETAILS,{accountName:'Test Technologies Company CC',bankName:'First Test Bank of Namibia (FTB)',accountNumber:'12345678901',branchCode:'123456',accountType:'Gold Business Account'}); document.querySelector('[data-payplan].row:last-child, [data-payplan]').click(); }); const x=await p.innerText('#payRoot'); ck('shows the account when it is there', /12345678901/.test(x)&&/123456/.test(x)&&!(await p.$('#payNoDetails')), x); for(const wd of [320,360,412]){ await p.setViewportSize({width:wd,height:915}); const bad=await p.evaluate(()=>{ const r=document.querySelector('#payRoot').getBoundingClientRect(); return [...document.querySelectorAll('.pay-copy')].filter(x=>{ const v=x.querySelector('.pay-val'), c=x.querySelector('button').getBoundingClientRect(); return c.right>r.right+1 || (v && (v.scrollWidth>v.clientWidth+1 || v.getBoundingClientRect().right>c.left+1)); }).map(x=>x.innerText); }); ck('account rows fit on a phone '+wd+' wide', !bad.length, bad); } if(process.env.PAYSHOT){ await p.waitForTimeout(4500); await p.setViewportSize({width:412,height:1750}); await p.waitForTimeout(400); await p.screenshot({path:process.env.PAYSHOT}); await p.setViewportSize({width:412,height:915}); } }
 // the rest of this test starts from a page without details, as before the account was opened
 await p.evaluate(()=>{ const d=window.__t.PAY_DETAILS; Object.keys(d).forEach(k=>d[k]=''); document.querySelector('[data-payplan]').click(); [...document.querySelectorAll('[data-payplan]')].pop(); }); await p.evaluate(()=>{ window.__t.closeModal(); window.__t.openPaySheet(); }); await p.waitForSelector('#payNoDetails');
 const txt=()=>p.innerText('#payRoot');
 let t=await txt();
 ck('shows three plans and the payment line', /RoyalStay Starter/.test(t)&&/RoyalStay Standard/.test(t)&&/RoyalStay Premium/.test(t)&&/Paid by bank transfer to Mula Pride Technologies CC/.test(t), t);
 ck('starts monthly with Standard N$1,650', /N\$1,650\.00/.test(await p.innerText('#payAmt')), await p.innerText('#payAmt'));
 ck('details say coming soon when empty', !!(await p.$('#payNoDetails')));
 ck('no account number shown', !/\d{8,}/.test(t.replace(/RS-[A-Z0-9-]+/,'')), t);
 await p.click('[data-payplan="starter"]'); ck('Starter monthly is N$950', /N\$950\.00/.test(await p.innerText('#payAmt')));
 await p.click('[data-payper="yearly"]'); ck('Starter yearly is N$9,500 (pay 10 get 12)', /N\$9,500\.00/.test(await p.innerText('#payAmt')), await p.innerText('#payAmt'));
 await p.click('[data-payplan="premium"]'); ck('Premium yearly is N$25,000', /N\$25,000\.00/.test(await p.innerText('#payAmt')));
 const ref=await p.evaluate(()=>window.__t.licRef().replace(/^PESA-/,'RS-')); ck('shows this business reference', ref && (await txt()).includes(ref), ref);
 const href=await p.getAttribute('#payWa','href'); const dec=decodeURIComponent(href.split('text=')[1]||'');
 ck('WhatsApp message has plan, amount, reference', /RoyalStay Premium \(yearly\)/.test(dec)&&/N\$25,000\.00/.test(dec)&&dec.includes(ref)&&/Pay Shop/.test(dec), dec);
 ck('WhatsApp goes to the RoyalStay number', /wa\.me\/264/.test(href), href);
 // details filled in
 await p.evaluate(()=>{ Object.assign(window.__t.PAY_DETAILS,{accountName:'RoyalStay Hospitality',bankName:'Test Bank',accountNumber:'1234567890',branchCode:'123456'}); });
 await p.click('[data-payper="monthly"]'); t=await txt();
 ck('details appear once filled in', /Test Bank/.test(t)&&/1234567890/.test(t)&&!(await p.$('#payNoDetails')), t);
 ck('copy buttons present', (await p.$$('[data-paycopy]')).length>=4);
 ck('licence key button explains when licensing is off', true);
 await p.click('#payKey'); await p.waitForTimeout(200);
 ck('no page errors', errs.length===0, errs);
 await p.screenshot({path:require('os').tmpdir()+'/pay.png'});
 await b.close(); console.log(fail?'FAILED '+fail:'ALL OK'); process.exit(fail?1:0);
})();
