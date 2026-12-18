// Smart dashboards: Needs attention, payroll countdown, labour and sales, coming up, money trends, and the HR and Finance agents.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text()); });
  await require('./biz_boot.js')(p, { demo: true });
  // staff with the new profile fields, a late clock in, a leave request, an overdue invoice
  await p.evaluate(async () => {
    const T = window.__t, r = T.refs, t = T.todayKey(), y = n => T.btAddDays(t, n);
    const add = async (name, hr) => { const d = r.users.doc(); await d.set({ name, role: 'cashier', status: 'active', hr, pay: { type: 'hourly', rate: 30 } }); return d.id; };
    const a = await add('Maria Test', { startTime: '00:01', startDate: '2026-01-05', contractEnd: y(10), probationEnd: y(3), birthday: '1990-' + y(5).slice(5), emergencyPhone: '081' });
    const j = await add('John Test', { startTime: '00:01', startDate: '2025-02-01', contractOnFile: true, idOnFile: true, emergencyPhone: '081' });
    await r.clockLogs.doc().set({ userId: a, userName: 'Maria Test', inAt: new Date(Date.now() - 60000).toISOString() });
    await r.hrLeave.doc().set({ userId: j, userName: 'John Test', type: 'annual', from: y(20), to: y(21), days: 2, status: 'pending', requestedAt: new Date().toISOString() });
    await r.invoices.doc().set({ type: 'invoice', number: 'INV-T1', billToName: 'Kudu Traders', total: 500, dueDateStr: y(-5), status: 'sent', createdAt: new Date().toISOString() });
  });
  await p.waitForTimeout(400);
  const hr = await p.evaluate(() => { const T = window.__t; document.querySelectorAll('.overlay').forEach(o => o.remove()); T.openHrDept();
    const s = document.querySelector('.overlay .sheet'); return { text: s.innerText, sd: s.querySelectorAll('[data-sdhr]').length }; });
  ck('HR dashboard shows Needs attention first', /Needs attention/i.test(hr.text) && hr.text.toLowerCase().indexOf('needs attention') < hr.text.toLowerCase().indexOf('coming up'), hr.text.slice(0, 300));
  ck('HR dashboard lists leave, late and probation', /Leave waiting for a decision/.test(hr.text) && /Probation review due/.test(hr.text) && /Contract ends within 30 days/.test(hr.text), hr.text.slice(0, 800));
  ck('HR dashboard has the payroll countdown, labour and coming up', /Payroll countdown/i.test(hr.text) && /Labour cost and sales/i.test(hr.text) && /Coming up, next 14 days/i.test(hr.text), hr.text.slice(0, 1200));
  ck('each item has a button', hr.sd >= 3, hr.sd);
  let n = errs.length;
  await p.click('[data-sdhr="0"]'); await p.waitForTimeout(500);
  ck('a Needs attention button opens its page without errors', errs.length === n && !!(await p.$('.overlay .sheet')), errs.slice(n));
  const fin = await p.evaluate(() => { const T = window.__t; document.querySelectorAll('.overlay').forEach(o => o.remove()); T.openFinanceDept(); return document.querySelector('.overlay .sheet').innerText; });
  ck('Finance dashboard: overdue invoice in Needs attention', /Invoices past their due date/.test(fin) && /INV-T1/.test(fin), fin.slice(0, 500));
  ck('Finance dashboard: money trends and coming up', /Money trends/.test(fin) && /Coming up, next 14 days/.test(fin), fin.slice(0, 1500));
  await p.waitForTimeout(800);
  ck('Finance dashboard reads cash from the books', /Cash, bank and wallets in your books/.test(await p.evaluate(() => document.querySelector('.overlay .sheet').innerText)), '');
  await p.evaluate(() => { document.querySelectorAll('.overlay').forEach(o => o.remove()); window.__t.openAccountantSheet(); }); await p.waitForTimeout(1500);
  const ac = await p.evaluate(() => ({ needs: (document.getElementById('acNeeds') || {}).innerText || '', smart: (document.getElementById('acSmart') || {}).innerText || '' }));
  ck('Accounting page explains its checks at the top', /Needs attention/i.test(ac.needs), ac);
  ck('Accounting page has trends and coming up, and no second to do list', /Money trends/i.test(ac.smart) && /Coming up/.test(ac.smart) && !/Pesa suggests/.test(ac.smart), ac.smart.slice(0, 400));
  // agents
  const ag = await p.evaluate(() => { const T = window.__t; document.querySelectorAll('.overlay').forEach(o => o.remove());
    const one = q => { const r = T.agentParse(q) || {}; return { text: r.text || '', confirm: !!r.confirm, label: r.confirmLabel || '' }; };
    return { late: one("who's late today?"), approve: one("approve John's leave"), pay: one('when is pay day?'), profit: one('show my profit this month'), owes: one('who owes me'), exp: one('record an expense of N$200 for fuel'), close: one('close the month'), att: one('what needs attention in HR?') }; });
  ck('HR agent: who is late', /^HR agent:/.test(ag.late.text), ag.late);
  ck('HR agent: approve leave asks Confirm', /^HR agent:/.test(ag.approve.text) && ag.approve.confirm && ag.approve.label === 'Approve leave', ag.approve);
  ck('HR agent: pay day', /pay day/i.test(ag.pay.text), ag.pay);
  ck('HR agent: what needs attention', /^HR agent:/.test(ag.att.text), ag.att);
  ck('Finance agent: profit this month', /^Finance agent:/.test(ag.profit.text), ag.profit);
  ck('who owes me stays with Blaze', !/^Finance agent:/.test(ag.owes.text) && ag.owes.text.length > 0, ag.owes);
  ck('record an expense still asks Confirm', ag.exp.confirm && !/^Finance agent:/.test(ag.exp.text), ag.exp);
  ck('Finance agent: close the month never files without Confirm', /^Finance agent:/.test(ag.close.text) && (ag.close.confirm || /already filed/.test(ag.close.text)), ag.close);
  const left = await p.evaluate(() => window.__t.State.hrLeave.filter(l => l.status === 'pending').length);
  ck('nothing decided without the Confirm tap', left >= 1, left);
  ck('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(fail ? 1 : 0);
})();
