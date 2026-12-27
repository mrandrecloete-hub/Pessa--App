const { chromium } = require('playwright');
const D=(process.env.PESA_OUT||require('os').tmpdir()+'/pesa-tests/');
(async()=>{
  const b = await chromium.launch(); let bad = 0;
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const [name, vp] of [['phone', {width:390,height:780}], ['pc', {width:1280,height:720}]]){
    const ctx = await b.newContext({viewport:vp, serviceWorkers:'block'});
    await ctx.addInitScript(()=>{ window.__sideScrollForce = true; });
    const p = await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.goto('http://localhost:8933/index.html'); await p.waitForSelector('#rcCompanyName');
    await p.fill('#rcCompanyName','Dinner');
    await p.fill('#rcOwnerPassword','aaaa1111'); await p.fill('#rcOwnerPassword2','aaaa1111'); await p.click('#rcSubmit');
    await p.waitForSelector('#cnAgree'); await p.click('#cnAgree'); await p.click('#cnAccept'); await p.waitForSelector('.hero-card');
    await p.evaluate(()=>{ try{ window.__t.btSave({ setupHidden:true }); window.__t.pfSave({ remindAt:Date.now() }); }catch(e){} });
    await p.evaluate(()=>window.__t.openAboutSheet()); await p.waitForTimeout(1200);
    const top = () => p.evaluate(()=>document.querySelector('#modalRoot .sheet').scrollTop);
    ok(await p.isVisible('#sideScroll'), name + ': buttons show on a long window');
    await p.screenshot({path:D+'sidescroll_'+name+'.png'});
    await p.click('#sideScroll button[aria-label="Scroll down"]'); await p.waitForTimeout(900);
    const down = await top(); ok(down > 100, name + ': tap down scrolls the window (' + down + ')');
    await p.click('#sideScroll button[aria-label="Scroll up"]'); await p.waitForTimeout(900);
    ok(await top() < down, name + ': tap up scrolls back');
    await p.click('#sideScroll button[aria-label="Scroll down"]', {delay:700}); await p.waitForTimeout(1500);
    ok(await p.evaluate(()=>{ const s=document.querySelector('#modalRoot .sheet'); return s.scrollTop + s.clientHeight > s.scrollHeight - 6; }), name + ': hold down goes to the end');
    // the navigation bar: the side menu on a computer, the slide out menu on a phone
    await p.evaluate(()=>{ const b=document.querySelector('#modalRoot .overlay'); if(b) document.getElementById('modalRoot').innerHTML=''; });
    if (name === 'phone') await p.click('#menuBtn');
    const menu = name === 'phone' ? '.drawer' : '#appSidebar';
    await p.waitForTimeout(1200);
    const mtop = () => p.evaluate(s=>document.querySelector(s).scrollTop, menu);
    ok(await p.isVisible('#navScroll'), name + ': buttons show on the navigation bar');
    await p.screenshot({path:D+'sidescroll_nav_'+name+'.png'});
    await p.click('#navScroll button[aria-label="Scroll menu down"]'); await p.waitForTimeout(900);
    const md = await mtop(); ok(md > 100, name + ': menu tap down scrolls the menu (' + md + ')');
    await p.click('#navScroll button[aria-label="Scroll menu up"]'); await p.waitForTimeout(900);
    ok(await mtop() < md, name + ': menu tap up scrolls back');
    if (name === 'phone') ok(!(await p.isVisible('#sideScroll')), name + ': page buttons hide while the menu is open');
    ok(!errs.length, name + ': no page errors ' + errs.join('; '));
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
