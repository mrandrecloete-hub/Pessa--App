// Finance and HR departments: the figures, budgets, cash flow, supplier ageing, leave (working days, balances, approval rules), staff profile and records, menu rows.
const { chromium } = require('playwright');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(x))); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./biz_boot.js')(p);
  await p.evaluate(async () => {
    const T = window.__t, now = new Date().toISOString(), day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return T.todayKey(d); };
    await T.refs.products.doc('p1').set({ name: 'Milk 1L', category: 'Dairy', sellPrice: 20, costPrice: 12, stockQty: 50, barcode: '600111' });
    await T.refs.products.doc('p2').set({ name: 'Bread', category: 'Bakery', sellPrice: 30, costPrice: 18, stockQty: 50, barcode: '600222' });
    await T.refs.expenses.doc('e1').set({ category: 'Rent', amount: 500, note: 'Rent', paidFrom: 'Bank', createdAt: now });
    await T.refs.expenses.doc('e2').set({ category: 'Electricity', amount: 150, note: 'Power', paidFrom: 'Cash drawer', createdAt: now });
    await T.refs.customers.doc('c1').set({ name: 'Anna', phone: '0811', balance: 80, creditLimit: 50 });
    await T.refs.suppliers.doc('s1').set({ name: 'Fresh Foods' });
    await T.refs.supplierInvoices.doc('i1').set({ supplierId: 's1', number: 'A1', date: day(-45), amount: 300, createdAt: now });
    await T.refs.supplierInvoices.doc('i2').set({ supplierId: 's1', number: 'A2', date: day(-5), amount: 200, createdAt: now });
    await T.refs.supplierPayments.doc('y1').set({ supplierId: 's1', date: day(-2), amount: 100, method: 'Cash', createdAt: now });
    await T.refs.users.doc('u2').set({ name: 'Cassie Cashier', role: 'cashier', active: true, createdAt: now, passHash: 'x' });
  });
  await p.waitForTimeout(400);
  // a real sale through the till so the figures come from the engine
  await p.evaluate(() => { const T = window.__t; T.setTab('sell'); T.addToCart('p1'); T.addToCart('p2'); });
  await p.evaluate(() => window.__t.finalizeSale('cash', null, { cashReceived: 50, changeGiven: 0 })); await p.waitForTimeout(500);

  // ---- finance
  const f = await p.evaluate(() => { const T = window.__t, t = T.todayKey(); return T.dpFinSummary(t, t); });
  ck('revenue, cost and gross profit come from the sale (50, 30, 20)', f.revenue === 50 && f.cost === 30 && f.gross === 20, f);
  ck('expenses add up (650) and net profit is gross less expenses', f.expenses === 650 && f.net === 20 - 650, f);
  ck('takings by method follow the sale (50 cash)', f.by.cash === 50 && f.by.card === 0, f.by);
  ck('what customers owe and what suppliers are owed (80 and 400)', f.receivables === 80 && f.payables === 400, [f.receivables, f.payables]);
  const ag = await p.evaluate(() => window.__t.dpAgeing('s1'));
  ck('ageing settles the oldest bill first: 300 less 100 paid is 200 aged 31 to 60, plus 200 current', ag.d30 === 200 && ag.cur === 200 && ag.total === 400, ag);
  const cf = await p.evaluate(() => { const T = window.__t, t = T.todayKey(); return T.dpCashFlow(T.btAddDays(t, -6), t); });
  ck('cash flow: 50 in, 650 out for the expenses plus 100 paid to the supplier', cf.inn === 50 && cf.out === 750, cf.out);
  await p.evaluate(() => window.__t.btSave({ finBudgets: { Rent: 400, Electricity: 300 } })); await p.waitForTimeout(300);
  const bud = await p.evaluate(() => { const T = window.__t; return T.dpBudgetRows(T.todayKey().slice(0, 7)).filter(r => r.budget).map(r => [r.cat, r.budget, r.actual, r.over]); });
  ck('budgets: rent is over (500 of 400), electricity is within (150 of 300)', JSON.stringify(bud.sort()) === JSON.stringify([['Electricity', 300, 150, false], ['Rent', 400, 500, true]]), bud);
  await p.evaluate(() => window.__t.openFinanceDept()); await p.waitForSelector('#fdPeriod');
  const sp = await p.$$eval('.sheet.dp-dash .section-title', l => l.map(e => parseFloat(getComputedStyle(e).marginTop)));
  ck('the dashboard headings have space above them', sp.length >= 3 && sp.every(v => v >= 30), sp);
  const txt = await p.innerText('.sheet');
  ck('the finance page shows the figures and the budget warning', /Finance dashboard/.test(txt) && /N\$650\.00/.test(txt) && /over budget/i.test(txt), txt.slice(0, 200));
  await p.click('[data-fd="bud"]'); await p.waitForSelector('#bgSave');
  ck('the budget page lists the categories with inputs', (await p.$$('[data-bg]')).length >= 5);
  await p.fill('#bgNew', 'Marketing'); await p.fill('#bgNewAmt', '250'); await p.click('#bgSave'); await p.waitForTimeout(400);
  ck('a new budget category is saved', await p.evaluate(() => window.__t.State.settings.finBudgets.Marketing === 250));
  await p.evaluate(() => window.__t.closeModal()); await p.evaluate(() => window.__t.openCashFlowSheet()); await p.waitForSelector('#cfCsv'); await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openPayablesSheet()); await p.waitForSelector('#pyCsv'); ck('the suppliers page shows what is owed', /Fresh Foods/.test(await p.innerText('.sheet'))); await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openReceivablesSheet()); await p.waitForSelector('#rvCsv'); ck('the customers page shows who owes and the limit', /Anna/.test(await p.innerText('.sheet')) && /over the limit/.test(await p.innerText('.sheet'))); await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openExpenseCatSheet()); await p.waitForSelector('#ecCsv'); await p.evaluate(() => window.__t.closeModal());

  // ---- HR: working days
  const wd = await p.evaluate(() => { const T = window.__t; return { week: T.dpWorkDays('2026-11-16', '2026-11-22'), xmas: T.dpWorkDays('2026-12-24', '2026-12-28'), bad: T.dpWorkDays('2026-12-02', '2026-12-01') }; });
  ck('working days leave out weekends (5 in a week) and public holidays (24 to 28 Dec 2026 is 2)', wd.week === 5 && wd.xmas === 2 && wd.bad === 0, wd);
  await p.evaluate(() => window.__t.btSave({ hrSaturday: true })); await p.waitForTimeout(250);
  ck('Saturdays count when the company switches that on', (await p.evaluate(() => window.__t.dpWorkDays('2026-11-16', '2026-11-22'))) === 6);
  await p.evaluate(() => window.__t.btSave({ hrSaturday: false })); await p.waitForTimeout(250);
  // ---- leave rules
  const lv = await p.evaluate(async () => {
    const T = window.__t, me = T.State.session.userId, owner = T.State.users.find(u => u.id === me), cash = T.State.users.find(u => u.id === 'u2'), out = {};
    out.ownerOwn = T.dpSubmitLeave(owner, 'annual', '2026-12-01', '2026-12-02', 'rest').leave.status;                    // the owner's own request is approved at once
    out.balOwner = T.dpLeaveBalance(owner, 'annual', 2026).left;                                                           // 24 less 2
    out.forOther = T.dpSubmitLeave(cash, 'annual', '2026-12-08', '2026-12-08', '').leave.status;                           // a manager or owner recording for someone else: approved
    out.tooMany = !!T.dpSubmitLeave(cash, 'annual', '2027-01-04', '2027-03-31', '').error;                                 // more than the days left
    out.conflict = !!T.dpLeaveConflict(owner.id, '2026-12-02', '2026-12-05');
    const prev = owner.role; owner.role = 'cashier';                                                                        // now act as an ordinary employee
    out.cashierAsOther = T.dpSubmitLeave(cash, 'annual', '2026-12-15', '2026-12-15', '').error;                            // cannot ask for someone else
    const r = T.dpSubmitLeave(owner, 'annual', '2026-12-16', '2026-12-17', 'trip'); out.pending = r.leave.status; const id = r.leave.id;
    out.cashierDecide = T.dpDecideLeave(id, 'approved');                                                                    // an employee cannot approve
    owner.role = prev; T.State.session.role = prev;
    out.managerDecide = T.dpDecideLeave(id, 'approved'); out.afterBal = T.dpLeaveBalance(owner, 'annual', 2026).left;      // owner approves: 24 less 2 less 2
    out.pendingCount = T.dpPendingLeave().length; out.onLeave = T.dpOnLeave('2026-12-01').length;
    out.calendar = T.calItemsFor('2026-12-01').some(i => i.kind === 'leave');
    return out;
  });
  ck('the owner\'s own request is approved at once and the balance falls (24 to 22)', lv.ownerOwn === 'approved' && lv.balOwner === 22, lv);
  ck('leave recorded for someone else by the owner is approved', lv.forOther === 'approved', lv);
  ck('a request for more days than are left is refused', lv.tooMany, lv);
  ck('overlapping leave is found', lv.conflict, lv);
  ck('an employee cannot ask for leave for someone else', /own leave/.test(lv.cashierAsOther || ''), lv);
  ck('an employee\'s own request waits as pending and an employee cannot decide it', lv.pending === 'pending' && lv.cashierDecide === false, lv);
  ck('the owner approves it and the balance falls again (22 to 20)', lv.managerDecide === true && lv.afterBal === 20, lv);
  ck('approved leave shows on the calendar and in who is off', lv.calendar && lv.onLeave === 1, lv);
  // ---- HR pages and profile
  await p.evaluate(() => window.__t.openHrDept()); await p.waitForSelector('[data-hd="leave"]');
  ck('the HR page shows the staff figures and the tools', /HR dashboard/i.test(await p.innerText('.sheet')) && (await p.$$('[data-hd]')).length >= 8);
  await p.click('[data-hd="emp"]'); await p.waitForSelector('[data-eu="u2"]'); await p.click('[data-eu="u2"]'); await p.waitForSelector('#epSave');
  await p.fill('#epTitle', 'Head cashier'); await p.fill('#epStart', '2025-03-01'); await p.fill('#epPhone', '0811110000'); await p.fill('#epAnn', '18'); await p.click('#epSave'); await p.waitForTimeout(400);
  const u2 = await p.evaluate(() => { const u = window.__t.State.users.find(x => x.id === 'u2'); return { t: u.jobTitle, hr: u.hr, ent: window.__t.dpEntitlement(u, 'annual') }; });
  ck('the HR profile saves the title, dates, phone and the leave days for that person', u2.t === 'Head cashier' && u2.hr.startDate === '2025-03-01' && u2.hr.phone === '0811110000' && u2.ent === 18, u2);
  await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openRecordsSheet('u2')); await p.waitForSelector('#rcSave');
  await p.fill('#rcTitle', 'First aid course'); await p.fill('#rcText', 'Two days'); await p.selectOption('#rcKind', 'training'); await p.click('#rcSave'); await p.waitForTimeout(400);
  ck('a staff record is saved for that person', await p.evaluate(() => window.__t.State.hrNotes.some(n => n.userId === 'u2' && n.kind === 'training' && n.title === 'First aid course')));
  await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openLeaveSheet()); await p.waitForSelector('#lvNew'); await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openHrReportsSheet()); await p.waitForSelector('[data-hr="dir"]'); await p.evaluate(() => window.__t.closeModal());
  await p.evaluate(() => window.__t.openHrSettingsSheet()); await p.waitForSelector('#hsSave'); await p.fill('#hsAnn', '21'); await p.click('#hsSave'); await p.waitForTimeout(400);
  ck('the company leave defaults can be changed', await p.evaluate(() => window.__t.dpHrDefaults().annual === 21));
  await p.evaluate(() => window.__t.closeModal());
  // ---- menu rows and the employee page
  const menu = await p.evaluate(() => { const T = window.__t, d = document.createElement('div'); d.innerHTML = T.menuRowsHtml(); return [...d.querySelectorAll('[data-drawer-row]')].map(e => e.getAttribute('data-drawer-row')); });
  ck('Finance and HR are the first two menu rows', menu[0] === 'dept-fin' && menu[1] === 'dept-hr', menu);
  ck('the owner\'s menu has the Finance and HR departments', menu.includes('dept-fin') && menu.includes('dept-hr'), menu);
  const emenu = await p.evaluate(() => { const T = window.__t, me = T.State.users.find(u => u.id === T.State.session.userId), prev = me.role; me.role = 'cashier'; T.State.session.role = 'cashier'; const d = document.createElement('div'); d.innerHTML = T.menuRowsHtml(); const r = [...d.querySelectorAll('[data-drawer-row]')].map(e => e.getAttribute('data-drawer-row')); me.role = prev; T.State.session.role = prev; return r; });
  ck('an employee sees only their own leave and attendance, not Finance', emenu.includes('dept-hr') && !emenu.includes('dept-fin'), emenu);
  await p.evaluate(() => { const T = window.__t, me = T.State.users.find(u => u.id === T.State.session.userId); me.role = 'cashier'; T.State.session.role = 'cashier'; T.openMyHr(); });
  await p.waitForSelector('#mhNew'); ck('an employee page shows leave balances and a request button', /My leave and attendance/.test(await p.innerText('.sheet')));
  await p.evaluate(() => { const T = window.__t; T.closeModal(); const me = T.State.users.find(u => u.id === T.State.session.userId); me.role = 'owner'; T.State.session.role = 'owner'; });
  ck('no page errors', errs.length === 0, errs);
  await b.close(); console.log(fail ? 'FAILED ' + fail : 'all ok'); process.exit(fail ? 1 : 0);
})();
