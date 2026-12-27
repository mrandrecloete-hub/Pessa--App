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
    // drag the handle of a slider by dy pixels
    const drag = async (id, dy) => { const r = await p.locator(id + ' > div').boundingBox(); await p.mouse.move(r.x + r.width/2, r.y + r.height/2); await p.mouse.down(); await p.mouse.move(r.x + r.width/2 - 30, r.y + r.height/2 + dy, {steps:8}); await p.mouse.up(); await p.waitForTimeout(300); };
    const check = async (id, sel, what) => {
      const at = () => p.evaluate(s=>{ const e=document.querySelector(s); return { top:e.scrollTop, room:e.scrollHeight-e.clientHeight }; }, sel);
      ok(await p.isVisible(id), name + ': ' + what + ' slider shows');
      const long = (await p.locator(id).boundingBox()).height; ok(long > 300, name + ': ' + what + ' slider is long (' + long + ')');
      await drag(id, 60); const a = await at(); ok(a.top > 60, name + ': ' + what + ' drag down scrolls (' + a.top + ')');
      await drag(id, -30); const c = await at(); ok(c.top < a.top, name + ': ' + what + ' drag up scrolls back');
      await drag(id, 2000); const d = await at(); ok(d.top > d.room - 6, name + ': ' + what + ' drag reaches the end');
      await drag(id, -2000); ok((await at()).top < 3, name + ': ' + what + ' drag reaches the top');
      // a tap below the handle jumps there (on a short menu the handle covers the middle, so tap near the end)
      const t = await p.locator(id).boundingBox(); await p.mouse.click(t.x + t.width/2, t.y + t.height - 4); await p.waitForTimeout(300);
      const m = await at(); ok(m.top > m.room - 6, name + ': ' + what + ' tap on the bar jumps there');
    };
    await check('#sideScroll', '#modalRoot .sheet', 'window');
    await p.screenshot({path:D+'sidescroll_'+name+'.png'});
    await p.evaluate(()=>{ document.getElementById('modalRoot').innerHTML=''; });
    if (name === 'phone') await p.click('#menuBtn');
    await p.waitForTimeout(1200);
    await check('#navScroll', name === 'phone' ? '.drawer' : '#appSidebar', 'menu');
    await p.screenshot({path:D+'sidescroll_nav_'+name+'.png'});
    if (name === 'phone') ok(!(await p.isVisible('#sideScroll')), name + ': page slider hides while the menu is open');
    ok(!errs.length, name + ': no page errors ' + errs.join('; '));
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
