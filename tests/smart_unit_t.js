// Pesa Pro smart features, checked in Node with no browser: node tests/smart_unit_t.js
// Runs tools/pesa_smart.js (the PROSMART block) against a small shop made up for the test, with the app's helpers stubbed.
process.chdir(require('path').join(__dirname, '..'));
const fs = require('fs'), vm = require('vm');
let fail = 0; const ck = (n, c, x) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (!c && x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 700) : '')); if(!c) fail++; };
const pad = n => String(n).padStart(2, '0');
const todayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const DAY = 86400000;
function at(daysAgo, hour){ const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - daysAgo); d.setHours(hour || 10); return d.toISOString(); }
function sale(daysAgo, items, extra){ const total = items.reduce((a, i) => a + i.qty * i.unitPrice, 0), cost = items.reduce((a, i) => a + i.qty * (i.cost || 0), 0); return Object.assign({ id:'s' + Math.random().toString(36).slice(2), items:items.map(i => Object.assign({ lineTotal:i.qty * i.unitPrice }, i)), total, cost, profit:total - cost, paymentMethod:'cash', cashierName:'Maria', createdAt:at(daysAgo, 11) }, extra || {}); }
const bread = { productId:'p1', name:'Bread', unitPrice:15, cost:10 }, milk = { productId:'p2', name:'Milk', unitPrice:20, cost:15 };

function makeCtx(){
  const notes = [], told = [], docked = [], pops = [];
  const State = {
    session:{ userId:'u1', name:'Owner' }, cart:[], settings:{},
    products:[
      { id:'p1', name:'Bread', costPrice:10, sellPrice:15, stockQty:5, supplierId:'sup1', createdAt:at(200) },
      { id:'p2', name:'Milk', costPrice:15, sellPrice:20, stockQty:100, supplierId:'sup1', createdAt:at(200) },
      { id:'p3', name:'Soap', costPrice:8, sellPrice:12, stockQty:40, createdAt:at(200) },
      { id:'p4', name:'New tea', costPrice:30, sellPrice:45, stockQty:10, createdAt:at(3) }
    ],
    sales:[], tillSessions:[], stockTakes:[], wastage:[], suppliers:[{ id:'sup1', name:'Namib Mills' }], agentNotes:notes, users:[], purchaseOrders:[], expenses:[], supplierInvoices:[], supplierPayments:[]
  };
  for(let d = 1; d <= 60; d++) State.sales.push(sale(d, [Object.assign({ qty:3 }, bread), Object.assign({ qty:1 }, milk)]));
  State.sales.push(sale(1, [Object.assign({ qty:10 }, bread)]));
  State.sales.push(sale(1, [Object.assign({ qty:-2 }, bread)], { type:'refund', refundOf:'x', cashierName:'Jon' }));
  State.sales.push(sale(1, [{ productId:'p2', name:'Milk', unitPrice:20, cost:0, qty:1 }]));
  State.tillSessions.push({ id:'t1', status:'closed', cashierName:'Jon', closedAt:at(1, 18), variance:-120, varianceNote:'' });
  State.tillSessions.push({ id:'t2', status:'closed', cashierName:'Jon', closedAt:at(4, 18), variance:-20 });
  State.tillSessions.push({ id:'t3', status:'closed', cashierName:'Maria', closedAt:at(2, 18), variance:0 });
  State.stockTakes.push({ id:'k1', status:'posted', name:'Monthly count', postedAt:at(1, 19), postedBy:'Owner', summary:{ shortQ:-6, shortC:-60, shortR:-90, overQ:0 }, lines:[{ id:'p1', name:'Bread', diff:-6, vc:-60 }] });
  for(let i = 0; i < 3; i++) State.sales.push(sale(2, [Object.assign({ qty:-1 }, milk)], { type:i ? 'refund' : 'void', refundOf:'y' + i, cashierName:'Jon' }));
  State.sales.push(sale(2, [Object.assign({ qty:2 }, milk)], { cashierName:'Jon' }));
  const ls = {};
  const ctx = { console, Math, JSON, Date, Number, String, Object, Array, isFinite, isNaN, Error, Infinity, RegExp, parseFloat, parseInt,
    State, todayKey, saleMs:s => new Date(s.createdAt).getTime(),
    fmtMoney:v => 'N$' + Number(v).toFixed(2), fmtDay:iso => String(iso).slice(0, 10), tr:k => k, uiLocale:() => 'en-GB', esc:s => String(s),
    licStatus:() => ({ state:'off' }), isManagerOrOwner:() => true, isRestricted:() => false, tillVarianceLimit:() => 50,
    reorderSuggestions:() => [{ product:State.products[0], stock:5, perDay:3, daysLeft:1.6, qty:40 }], lowThresholdOf:p => p.lowStock != null ? p.lowStock : 5,
    refs:{ products:{ doc:id => ({ update:u => { const p = State.products.find(x => x.id === id); Object.assign(p, u); } }) }, purchaseOrders:{ doc:() => ({ id:'po-new', set:d => State.purchaseOrders.push(Object.assign({ id:'po-new' }, d)) }) }, supplierInvoices:{ doc:() => ({ set:d => State.supplierInvoices.push(d) }) } }, recordStockMove(){}, logAudit(){}, syncNowSafe(){}, confirmSheet(t, b, l, f){ f(); },
    agentReady:() => true, agentCanRun:() => true,
    agentNote:(id, n) => { if(notes.some(x => x.id === id)) return false; notes.push(Object.assign({ id }, n)); return true; },
    agentTellOwner:(t, b) => told.push(t), agDock:(t, l) => docked.push({ t, l }), agDockClose:() => {},
    openSheet:(h, o) => { pops.push({ h, o }); return { firstChild:{ style:{} }, querySelector:() => ({ addEventListener(){} }) }; }, closeModal(){}, toast(){}, btSaveCsv(){}, openPOFormSheet(){}, openLicenceSheet(){},
    localStorage:{ getItem:k => ls[k] == null ? null : ls[k], setItem:(k, v) => { ls[k] = String(v); }, removeItem:k => { delete ls[k]; } },
    navigator:{ webdriver:false }, document:{ hidden:false, querySelector:() => null }, setInterval(){}, setTimeout(f){ f(); }, WS:{ id:'w1' },
    agentTick(){ return 'tick'; }, smartAlerts(){ return [{ id:'old' }]; }, openSmartSection(){ return 'old'; }, agentParse(){ return { text:'fallback' }; },
    window:{} };
  ctx.notes = notes; ctx.told = told; ctx.docked = docked; ctx.pops = pops; ctx.ls = ls;
  // the shop is not VAT registered here, so profit is the price less the cost (the VAT case is in specs/profitpages_t.js)
  ctx.taxRegisteredOn = () => false; ctx.dpNetPrice = (p, x) => x; ctx.dpShelfPrice = (p, x) => x; ctx.dpMargin = (p, s, c) => s > 0 ? (s - c) / s * 100 : null;
  ctx.dpSaleProfit = s => s.total - (Number(s.cost) || 0);
  ctx.dpSaleLines = s => (s.items || []).map(it => { const q = Number(it.qty) || 0, g = it.lineTotal != null ? it.lineTotal : q * it.unitPrice; return { it, qty:q, gross:g, net:g, profit:g - (Number(it.cost) || 0) * q }; });
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tools/pesa_smart.js', 'utf8'), ctx);
  return ctx;
}

/* 1. morning report */
{
  const c = makeCtx(), R = c.smMorning();
  ck('yesterday counts sales but not the refund as a sale', R.f.count === 3, R.f.count);
  ck('yesterday revenue takes the refund off', R.f.revenue === 65 + 150 - 30 + 20, R.f.revenue);
  ck('yesterday profit takes the refund off', R.f.profit === 20 + 50 - 10 + 20, R.f.profit);
  ck('best seller is Bread', R.f.items[0].name === 'Bread' && R.f.items[0].qty === 11, R.f.items[0]);
  ck('an item sold with no cost price is pointed out', R.f.noCost === 1 && R.lines.some(l => /no cost price/.test(l)), R.lines);
  ck('slowest: Soap (old, in stock, never sold), not the new tea added 3 days ago', R.slow.length === 1 && R.slow[0].product.name === 'Soap' && R.slow[0].tied === 320, R.slow.map(s => s.product.name));
  ck('the report names what to reorder (smart amounts)', R.lines.some(l => /^Reorder: 1 product, Bread \d+/.test(l)), R.lines);
  ck('the report carries the loss alert', R.lines.some(l => /^Loss alert: Till short N\$120\.00, Jon/.test(l)), R.lines);
  ck('it compares with the same weekday last week', /last (Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/.test(R.text), R.text);
  const empty = makeCtx(); empty.State.sales = []; const E = empty.smMorning();
  ck('a day with no sales says so', /no sales were recorded/.test(E.text) && E.f.count === 0, E.text);
  const p = c.smParse('morning report');
  ck('Blaze answers "morning report" and offers the full report', p && /Morning report for/.test(p.text) && p.confirmLabel === 'Full report', p);
  ck('Blaze answers "how did we do yesterday"', !!c.smParse('how did we do yesterday'));
  ck('a bare "yesterday" is left for the follow up questions', c.smParse('yesterday') === null);
  ck('"stop the morning report" switches it off', /will not open/.test(c.smParse('stop the morning report').text) && !c.smMorningOn());
  ck('"turn on the morning report when pesa opens" switches it on', /will show/.test(c.smParse('turn on the morning report when pesa opens').text) && c.smMorningOn());
  /* on open: waits, shows once a day */
  c.smMorningTick(); ck('on open it waits a few seconds first', c.pops.length === 0);
  c.SM.due = Date.now() - 1; c.smMorningTick(); ck('then it shows in a small pop up window in the middle', c.pops.length === 1 && c.pops[0].o && c.pops[0].o.center === true && /Morning report/.test(c.pops[0].h) && c.docked.length === 0, c.pops.length);
  c.SM.due = Date.now() - 1; c.smMorningTick(); c.SM.due = Date.now() - 1; c.smMorningTick(); ck('only once a day', c.pops.length === 1, c.pops.length);
  const b = makeCtx(); b.navigator.webdriver = true; b.SM.due = Date.now() - 1; b.smMorningTick(); ck('not in automated browsers', b.pops.length === 0);
  const s2 = makeCtx(); s2.isManagerOrOwner = () => false; s2.SM.due = Date.now() - 1; s2.smMorningTick();
  ck('cashiers do not get it', s2.pops.length === 0 && /Only the owner/.test(s2.smParse('morning report').text));
  const fr = makeCtx(); fr.licStatus = () => ({ state:'expired' });
  ck('on Pesa Free it says it is a Pesa Pro feature', /Pesa Pro feature/.test(fr.smParse('morning report').text));
}

/* 2. loss alerts */
{
  const c = makeCtx(), L = c.smLoss(c.smDay(-29), c.smDay(1));
  ck('till closes with a difference are listed, newest first', L.cash.length === 2 && L.cash[0].v === -120 && L.cash[0].who === 'Jon', L.cash);
  ck('cash by staff member adds up the shortages', L.staff[0].who === 'Jon' && L.staff[0].short === 140 && L.staff[0].shortN === 2, L.staff);
  ck('a gap over the limit is flagged high', L.flags.some(f => f.level === 'high' && f.kind === 'cash' && f.who === 'Jon'), L.flags);
  ck('a staff member short twice is flagged', L.flags.some(f => f.kind === 'staff' && /Jon was short 2 times, N\$140\.00/.test(f.text)), L.flags);
  ck('the stock take shortage is listed by day with who counted', L.stock.length === 1 && L.stock[0].shortC === 60 && L.stock[0].by === 'Owner', L.stock);
  ck('the stock shortage is flagged with the product', L.flags.some(f => f.kind === 'stock' && /Bread -6/.test(f.text)), L.flags);
  ck('refunds and voids by staff member', L.refunds[0].who === 'Jon' && L.refunds[0].refN + L.refunds[0].voidN === 4, L.refunds);
  ck('many refunds for one person are flagged', L.flags.some(f => f.kind === 'refund' && f.who === 'Jon'), L.flags);
  ck('totals: cash short and stock short', L.cashShort === 140 && L.stockShort === 60, [L.cashShort, L.stockShort]);
  const p = c.smParse('loss alerts');
  ck('Blaze answers "loss alerts"', p && /things need a look \(last 30 days\)/.test(p.text) && /Cash short in all N\$140\.00/.test(p.text), p.text);
  ck('Blaze answers "who is short at the till"', !!c.smParse('who is short at the till'));
  ck('Blaze answers "any losses this week"', /\(this week\)/.test(c.smParse('any losses this week').text));
  ck('Blaze answers "stock losses last 7 days"', !!c.smParse('stock losses last 7 days'));
  const clean = makeCtx(); clean.State.tillSessions = []; clean.State.stockTakes = []; clean.State.sales = clean.State.sales.filter(s => !s.refundOf);
  ck('with nothing to compare it says so plainly', /Nothing to check yet/.test(clean.smParse('loss alerts').text) && /nothing to compare yet/.test(clean.smParse('loss alerts').lines[0]));
  /* daily job and alerts */
  c.smJobs(); c.smJobs();
  ck('the daily job leaves one note and tells the owner once', c.notes.filter(n => /^sm-loss-/.test(n.id)).length === 1 && c.told.length === 1, c.notes);
  ck('the Alert centre gets the high loss alerts of this week', c.smartAlerts().some(a => a.id === 'sm-loss') && c.smartAlerts()[0].id === 'old');
  ck('other questions still go to the old parser', c.agentParse('hello').text === 'fallback');
  ck('the agent tick still runs the old jobs', c.agentTick() === 'tick');
}

/* 3. smart reorder */
{
  const c = makeCtx(), L = c.smReorder();
  const br = L.find(r => r.product.id === 'p1');
  // Bread: 3 a day for 28 days plus 10 extra and -2 yesterday: q7 = 21+8 = 29, q28 = 84+8 = 92 -> rate 0.6*29/7+0.4*92/28
  const rate = 0.6 * 29 / 7 + 0.4 * 92 / 28;
  ck('Bread needs ordering, Milk (100 in stock) does not', !!br && !L.find(r => r.product.id === 'p2'), L.map(r => r.product.name));
  ck('the rate weights the last 7 days', Math.abs(br.perDay - rate) < 1e-9, br.perDay);
  ck('delivery days default to 3 with no orders yet', br.lead === 3 && /until your orders show it/.test(br.why), br);
  ck('the amount covers delivery, 14 days and the safety amount, less stock', br.qty === Math.ceil(rate * 17 + br.safety - 5), [br.qty, br.safety]);
  c.State.purchaseOrders.push({ id:'po1', supplierId:'sup1', status:'received', createdAt:at(20), receivedAt:at(13), items:[{ productId:'p1', qty:50, cost:9 }] });
  c.State.purchaseOrders.push({ id:'po2', supplierId:'sup1', status:'ordered', createdAt:at(1), items:[{ productId:'p1', qty:20, cost:10 }] });
  const b2 = c.smReorder().find(r => r.product.id === 'p1');
  ck('delivery days are learned from received orders', b2.lead === 7, b2.lead);
  ck('what is already on order comes off', b2.onOrder === 20 && b2.qty === Math.ceil(rate * 21 + b2.safety - 5 - 20), [b2.qty, b2.safety]);
  ck('"what should I order" in Pesa now uses the smart amounts', c.reorderSuggestions()[0].qty === b2.qty);
  ck('Blaze: "how much should I order"', /need(s)? ordering/.test(c.smParse('how much should i order').text));
  ck('Blaze: "make orders last 21 days" changes the cover', /21 days/.test(c.smParse('make orders last 21 days').text) && c.smCover() === 21);
  const o = c.smOverstock();
  ck('Milk with 100 in stock at 1 a day is too much stock', o.length && o[0].product.name === 'Milk' && Math.round(o[0].days) >= 90, o.map(x => [x.product.name, x.days]));
  ck('Blaze: "overstock"', /more than 90 days of stock/.test(c.smParse('overstock').text));
}

/* 4. price and margin advice */
{
  const c = makeCtx();
  c.smCostScan();
  ck('the first scan only remembers the costs', c.smCostScan().length === 0);
  c.State.products[1].costPrice = 18;   // Milk cost 15 -> 18, sells at 20: margin 25% -> 10%
  const log = c.smCostScan();
  ck('a cost rise is noticed', log.length === 1 && log[0].from === 15 && log[0].to === 18, log);
  const A = c.smPriceAdvice(), m = A.rises[0];
  ck('the advice gives the old margin back, rounded up to 50 cents', m && m.product.name === 'Milk' && m.oldM === 25 && m.newM === 10 && m.suggest === 24, m);
  ck('a later cost rise on Soap (8 to 11) and the new tea (30 to 50) also shows as a cost rise', (() => { c.State.products[2].costPrice = 11; c.State.products[3].costPrice = 50; const r = c.smPriceAdvice().rises.map(x => x.product.name); return r.includes('Soap') && r.includes('New tea'); })());
  const lw = makeCtx(); lw.State.products[2].costPrice = 11; lw.State.products[3].costPrice = 50; lw.smCostScan();
  const B = lw.smPriceAdvice();
  ck('products below the target margin are listed with a price for it', B.low.some(x => x.product.name === 'Soap' && x.suggest === 15), B.low);
  ck('below cost comes first and is marked', B.low[0].product.name === 'New tea' && B.low[0].below, B.low[0]);
  ck('a cost rise read from received orders', (() => { const d = makeCtx(); d.State.purchaseOrders.push({ status:'received', receivedAt:at(30), items:[{ productId:'p1', name:'Bread', cost:9 }] }, { status:'received', receivedAt:at(2), items:[{ productId:'p1', name:'Bread', cost:12 }] }); return d.smCostScan().some(e => e.id === 'p1' && e.from === 9 && e.to === 12 && e.src === 'order'); })());
  const p = c.smParse('price advice');
  ck('Blaze: "price advice" names the cost rises', /3 prices earn less after a cost rise/.test(p.text) && p.lines.some(l => /^Milk: cost N\$15\.00 → N\$18\.00, suggest N\$24\.00 \(now N\$20\.00\)$/.test(l)) && !/ $/.test(p.text), p);
  const ap = c.smParse('apply the suggested prices');
  ck('changing prices waits for Confirm', ap.confirmLabel === 'Change prices' && c.State.products[1].sellPrice === 20);
  ck('after Confirm the prices change and can be undone', /3 prices changed/.test(ap.confirm()) && c.State.products[1].sellPrice === 24 && c._docPriceUndo && c._docPriceUndo.some(u => u.id === 'p2' && u.old === 20), c.State.products[1]);
  ck('Blaze: "set my target margin to 30%"', /30%/.test(c.smParse('set my target margin to 30%').text) && c.smTarget() === 30);
  c.smJobsMore(); ck('the daily job notes a cost rise once', c.notes.filter(n => /^sm-price-/.test(n.id)).length <= 1);
  const d = makeCtx(); d.smCostScan(); d.State.products[1].costPrice = 18; d.smJobsMore(); d.smJobsMore();
  ck('a cost rise today leaves one note and tells the owner', d.notes.filter(n => /^sm-price-/.test(n.id)).length === 1 && d.told.length === 1, d.notes);
  ck('the Alert centre shows products below cost', lw.smartAlerts().some(a => a.id === 'sm-below'));
  ck('the Alert centre shows prices that earn less after a cost rise', d.smartAlerts().some(a => a.id === 'sm-price'));
}

/* 6. forecast */
{
  const c = makeCtx(), F = c.smForecast();
  // every day for 60 days: 3 bread + 1 milk = 65 (yesterday more). Trend is moved by at most 10%.
  ck('the forecast is ready with 8 weeks of sales', F.ok && F.days >= 56, F.days);
  ck('next 7 days is about 7 normal days', F.week > 7 * 65 * 0.9 && F.week < 7 * 70 * 1.1, F.week);
  ck('the range sits around it', F.low <= F.week && F.high >= F.week, [F.low, F.week, F.high]);
  ck('month end adds the days left to the month so far', F.monthEnd >= F.mtd && F.monthEnd === Math.round((F.mtd + F.rest) * 100) / 100, F);
  const p = c.smParse('sales forecast');
  ck('Blaze: "sales forecast" gives the week, month end and cash', p && p.lines.length >= 3 && /^Next 7 days/.test(p.lines[0]) && /^Month end/.test(p.lines[1]) && /^Cash to month end/.test(p.lines[2]), p);
  ck('Blaze: "will I have enough cash this month"', !!c.smParse('will i have enough cash this month'));
  ck('Blaze: "how much will I sell next week"', !!c.smParse('how much will i sell next week'));
  const n = makeCtx(); n.State.sales = n.State.sales.filter(s => new Date(s.createdAt).getTime() > Date.now() - 6 * DAY);
  ck('with under 14 days of sales it says so and makes nothing up', !n.smForecast().ok && /at least 14 days/.test(n.smParse('forecast').text), n.smParse('forecast').text);
}

/* 5. supplier invoices */
{
  const c = makeCtx();
  const text = ['NAMIB MILLS (PTY) LTD', 'TAX INVOICE No: INV-4471', 'Date: 19/12/2026', 'Qty  Description            Price     Amount',
    '20   Bread white 700g        9.50     190.00', '12   Milk 1L                 15.00    180.00', '3    Brand new cereal        40.00    120.00', 'Sub total  490.00', 'VAT 15%  73.50', 'Total  563.50'].join('\n');
  const inv = c.smInvFromText(text);
  ck('a text invoice gives the product lines, totals and headings left out', inv.lines.length === 3 && inv.lines[0].qty === 20 && inv.lines[0].unitCost === 9.5 && inv.lines[0].lineTotal === 190, inv.lines);
  ck('the invoice number, date, VAT and total are read', inv.number === 'INV-4471' && inv.date === '2026-12-19' && inv.vat === 73.5 && inv.total === 563.5, inv);
  ck('two numbers: quantity and line total give the cost of one', c.smInvFromText('Soap bars 6 72.00').lines[0].unitCost === 12);
  ck('the supplier is found in the text', c.smInvSupplier('', text) && c.smInvSupplier('', text).id === 'sup1');
  const cb = c.smInvCandidates(inv.lines[0], 'sup1'), cm = c.smInvCandidates(inv.lines[1], 'sup1'), cn = c.smInvCandidates(inv.lines[2], 'sup1');
  ck('lines are matched to the right products', cb[0] && cb[0].p.id === 'p1' && cm[0] && cm[0].p.id === 'p2', [cb.map(x => [x.p.name, x.score]), cm.map(x => [x.p.name, x.score])]);
  ck('a product that is not in the shop is not matched', !cn.length || cn[0].score < 0.5, cn.map(x => [x.p.name, x.score]));
  const before = c.State.products[0].stockQty;
  const msg = c.smInvBook({ supplierId:'sup1', number:'INV-4471', date:'2026-12-19', lines:[{ productId:'p1', name:'Bread', qty:20, cost:9.5, key:'sup1|' + c.smNorm('Bread white 700g') }, { productId:'p2', name:'Milk', qty:12, cost:15, key:'sup1|milk 1l' }], stock:true, cost:true, owe:true, total:563.5, vat:73.5, how:'photo' });
  ck('booking adds the stock and updates the cost', c.State.products[0].stockQty === before + 20 && c.State.products[0].costPrice === 9.5 && c.State.products[1].stockQty === 112, c.State.products.slice(0, 2));
  ck('a received order is kept and the invoice added to what is owed, linked', c.State.purchaseOrders.some(p => p.source === 'invoice' && p.status === 'received') && c.State.supplierInvoices[0].amount === 563.5 && c.State.supplierInvoices[0].poId === 'po-new' && c.State.supplierInvoices[0].vat === 73.5, c.State.supplierInvoices);
  ck('the booking message says what was done', /Booked in: 2 products stocked up, N\$563\.50 added to what you owe/.test(msg), msg);
  ck('the owner\u2019s match is remembered for next time', c.smInvCandidates({ desc:'Bread white 700g' }, 'sup1')[0].score === 2);
  ck('orders booked from an invoice do not count as delivery days', c.smLeadDays().sup1 === undefined, c.smLeadDays());
  const p = c.smParse('read a supplier invoice');
  ck('Blaze: "read a supplier invoice" asks for the photo first, books nothing', p && p.confirmLabel === 'Choose the invoice' && /Nothing is booked until you confirm/.test(p.text), p);
  ck('Blaze: "take a photo of the invoice" and "book in stock from an invoice"', !!c.smParse('take a photo of the invoice') && !!c.smParse('book in stock from an invoice'));
  const nc = makeCtx(); nc.isManagerOrOwner = () => false;
  ck('cashiers cannot book in invoices', /Only the owner or a manager/.test(nc.smParse('scan supplier invoice').text));
  ck('an old Pesa AI server is told to update', /needs the new version/.test(c.smInvServerError('bad_messages', 400)));
  ck('a server with no picture model says so', /no model that reads pictures/.test(c.smInvServerError('photos_not_supported', 501)));
  let err = ''; c.aiCfg = () => ({ ready:false }); c.smInvReadPhoto('x').catch(e => { err = e.message; });
  setTimeout(() => ck('with no Pesa AI server set up it explains and offers the PDF way', /Set it up in Settings, Pesa AI, or choose the invoice as a PDF/.test(err), err), 0);
}
setTimeout(() => { console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0); }, 20);
