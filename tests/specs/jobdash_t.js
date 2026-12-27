// Every job sees only what it needs: own dashboard, menu, records, alerts and the HR chart without the shop's takings.
const { chromium } = require('playwright'); const boot = require('./biz_boot.js');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x || '').slice(0, 400))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport:{ width:390, height:844 }, serviceWorkers:'block' })).newPage(); p.setDefaultTimeout(5000); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await boot(p, { demo:true });
  await p.evaluate(async () => { const T = window.__t, R = T.refs, n = new Date().toISOString();
    await R.products.doc('low1').set({ name:'Low Item', sellPrice:10, costPrice:5, stockQty:0, lowStock:5, createdAt:n });
    for (const [id, role, pos] of [['c','cashier'],['c2','cashier',false],['s','stockclerk'],['h','hr'],['f','finance'],['a','accountant'],['m','manager']]) await R.users.doc('j_' + id).set({ name:'J ' + id, role, active:true, posAccess:pos, consentAt:n, createdAt:n });
    await R.sales.doc('js1').set({ receiptNo:'R1', cashierName:'J c', items:[{ productId:'low1', name:'Low Item', qty:2, unitPrice:10, cost:5, lineTotal:20 }], subtotal:20, total:20, paymentMethod:'split', payments:[{ method:'cash', amount:12 }, { method:'card', amount:8 }], createdAt:n });
    await R.clockLogs.doc('cl1').set({ userId:'j_c', userName:'J c', inAt:new Date(Date.now() - 7200000).toISOString(), outAt:n }); });
  const see = async (id, role) => { await p.evaluate(([id, role]) => { document.querySelectorAll('.overlay,.drawer-overlay').forEach(o => o.remove()); const T = window.__t; T.State.session = { userId:'j_' + id, name:'J ' + id, role }; T.saveSessionLocal('j_' + id); T.checkAuthAndRoute(); }, [id, role]); await p.waitForTimeout(300);
    if (await p.$('#cnAgree')) { await p.evaluate(() => { const g = document.querySelector('#cnAgree'); if (!g.checked) g.click(); document.querySelector('#cnAccept').click(); }); await p.waitForTimeout(400); }
    return p.evaluate(async role => { const T = window.__t, w = ms => new Promise(r => setTimeout(r, ms)); T.setTab(T.roleTabs(role)[0]); await w(250);
      const o = { dash:document.querySelector('#content').innerText, act:[...document.querySelectorAll('#content [data-me]')].map(e => e.getAttribute('data-me')), tip:!!document.querySelector('[data-tm="tip"]'), clock:!!document.querySelector('[data-tm="clock"]'), ico:getComputedStyle(document.querySelector('.me-act svg') || document.body).color };
      T.openDashboardDrawer(); await w(150); o.menu = [...document.querySelectorAll('.drawer-overlay [data-drawer-row]')].map(e => e.getAttribute('data-drawer-row')); document.querySelectorAll('.drawer-overlay').forEach(x => x.remove()); return o; }, role); };
  let r = await see('c', 'cashier');
  ck('cashier: point of sale, tips, work report and stock alert', ['pos','report','records','lowlist'].every(k => r.act.includes(k)) && r.tip, r.act);
  ck('cashier: one way to sell on the dashboard', !r.act.includes('sell'), r.act);
  ck('cashier: low stock is shown once, the list opens on tap', !(await p.isVisible('[data-lowlist]')) && (await p.evaluate(() => { document.querySelector('[data-me="lowlist"]').click(); return true; })) && await p.isVisible('[data-lowlist]'));
  ck('cashier: a split sale says split', /Split payment/i.test(r.dash), r.dash.slice(-500));
  ck('cashier: no owner pages in the menu', !r.menu.some(k => /dept-fin|tab-dashboard|tab-stock|tab-reports|tab-expenses|hub-/.test(k)), r.menu);
  r = await see('c2', 'cashier');
  ck('cashier without point of sale gets New sale instead', r.act.includes('sell') && !r.act.includes('pos') && !r.menu.includes('terminal'), [r.act, r.menu]);
  r = await see('s', 'stockclerk');
  ck('stock clerk: stock work, no tips, no selling', ['stock','waste','addprod'].every(k => r.act.includes(k)) && !r.tip && !r.menu.some(k => /terminal|tab-sell|tab-till/.test(k)) && !/N\$/.test(r.dash), [r.act, r.menu]);
  for (const [id, role, key] of [['h','hr','hrdash'],['f','finance','findash'],['a','accountant','acctdash']]) {
    r = await see(id, role);
    ck(role + ': own dashboard, messages, leave and profile', [key,'myhr','inbox','profile'].every(k => r.act.includes(k)), r.act);
    ck(role + ': no tips, sales report, stock alert or point of sale', !r.tip && !r.act.some(k => /^(report|records|lowlist|pos|sell)$/.test(k)) && !r.menu.some(k => /terminal|tab-sell|tab-till|tab-records/.test(k)), [r.act, r.menu]);
    ck(role + ': settings offer message alerts, not stock and till alerts', await p.evaluate(() => { window.__t.openSettingsSheet(); const tx = document.querySelector('.overlay').innerText, no = (document.querySelector('#stNotifySeg') ? /Message alerts on this device/.test(tx) : /messages still appear/.test(tx)) && !/low-stock/i.test(tx); document.querySelectorAll('.overlay').forEach(o => o.remove()); return no; }));
    ck(role + ': profile saves without the shop switches', await p.evaluate(async () => { window.__t.openMyProfileSheet(); const no = !document.querySelector('#mpStockAl') && !document.querySelector('#mpGoal'); document.querySelector('#mpPhone').value = '0811111111'; document.querySelector('#mpSave').click(); await new Promise(r => setTimeout(r, 200)); return no && window.__t.State.users.find(u => u.id === window.__t.State.session.userId).phone === '0811111111'; }));
  }
  await see('h', 'hr'); await p.evaluate(() => window.__t.openHrDept()); await p.waitForSelector('#hrChart');
  const hr = await p.evaluate(async () => { const o = [...document.querySelectorAll('.overlay')].pop(), out = [o.textContent]; for (const n of ['30','90','365']) { o.querySelector('[data-hrn="' + n + '"]').click(); await new Promise(r => setTimeout(r, 60)); out.push(o.querySelector('#hrChart').textContent); } return out; });
  ck('HR dashboard shows staff hours and no money at all', /Staff hours/i.test(hr[0]) && /2h/.test(hr[0]) && !hr.some(t => /N\$/.test(t)), hr.map(t => (t.match(/.{30}N\$.{20}/) || [''])[0]));
  for (const [id, role] of [['c','cashier'],['s','stockclerk'],['h','hr'],['f','finance'],['a','accountant']]) { r = await see(id, role); const n = r.ico.match(/\d+/g).map(Number); ck(role + ': can clock in, and the button icons are light enough to see', r.clock && n[1] > 180, [r.clock, r.ico]); }
  r = await see('m', 'manager'); ck('manager still runs the whole shop', ['tab-dashboard','tab-sell','tab-stock','tab-reports','dept-fin','dept-hr','terminal'].every(k => r.menu.includes(k)), r.menu);
  await p.evaluate(() => window.__t.openHrDept()); await p.waitForSelector('#hrChart'); ck('manager still sees staff hours and sales', /Staff hours and sales/i.test(await p.textContent('.hr-lc')));
  // Sell page on a phone: the search button stays on the screen
  await p.evaluate(() => { document.querySelectorAll('.overlay').forEach(o => o.remove()); window.__t.setTab('sell'); });
  for (const w of [390, 320]) { await p.setViewportSize({ width:w, height:800 }); await p.waitForTimeout(200); const bx = await p.$eval('#sellScanBtn', e => e.getBoundingClientRect().right); ck('sell search button is on screen at ' + w, bx <= w, bx); }
  ck('no page errors', errs.length === 0, errs); await b.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('  FAIL ' + e.message.slice(0, 400)); process.exit(1); });
