const { chromium } = require('playwright');
(async()=>{
  const b = await chromium.launch();
  for(const [n,w,h] of [['desk',1280,800],['mob',390,844]]){
    const ctx = await b.newContext({viewport:{width:w,height:h}, serviceWorkers:'block'});
    const p = await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
    await p.fill('#rcCompanyName','Dinner Shop'); 
    await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
    await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card'); await p.evaluate(()=>{ try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} });
    if(await p.isVisible('#menuBtn')){ await p.click('#menuBtn'); await p.waitForTimeout(500); }
    await p.waitForTimeout(600); await p.evaluate(()=>{ const el=document.querySelector(n_sel()); function n_sel(){return '.drawer';} const e=document.querySelector('.drawer'); if(e) e.scrollTop=e.scrollHeight; const d=document.querySelector('.soon'); if(d) d.scrollIntoView(); });
    await p.waitForTimeout(300);
    console.log(n, await p.locator('.soon').count()); if(await p.locator('.soon').count()){ console.log('FAIL the store badges are back in the menu before Pesa is on those stores'); process.exitCode=1; }
    await p.screenshot({path:'cs_'+n+'.png'}); console.log(errs); await ctx.close();
  }
  await b.close();
})();
