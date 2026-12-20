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
  const notes = [], told = [], docked = [];
  const State = {
    session:{ userId:'u1', name:'Owner' }, cart:[], settings:{},
    products:[
      { id:'p1', name:'Bread', costPrice:10, sellPrice:15, stockQty:5, supplierId:'sup1', createdAt:at(200) },
      { id:'p2', name:'Milk', costPrice:15, sellPrice:20, stockQty:100, supplierId:'sup1', createdAt:at(200) },
      { id:'p3', name:'Soap', costPrice:8, sellPrice:12, stockQty:40, createdAt:at(200) },
      { id:'p4', name:'New tea', costPrice:30, sellPrice:45, stockQty:10, createdAt:at(3) }
    ],
    sales:[], tillSessions:[], stockTakes:[], wastage:[], suppliers:[{ id:'sup1', name:'Namib Mills' }], agentNotes:notes, users:[]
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
    fmtMoney:v => 'N$' + Number(v).toFixed(2), fmtDay:iso => String(iso).slice(0, 10), tr:k => k, esc:s => String(s),
    licStatus:() => ({ state:'off' }), isManagerOrOwner:() => true, isRestricted:() => false, tillVarianceLimit:() => 50,
    reorderSuggestions:() => [{ product:State.products[0], stock:5, perDay:3, daysLeft:1.6, qty:40 }],
    agentReady:() => true, agentCanRun:() => true,
    agentNote:(id, n) => { if(notes.some(x => x.id === id)) return false; notes.push(Object.assign({ id }, n)); return true; },
    agentTellOwner:(t, b) => told.push(t), agDock:(t, l) => docked.push({ t, l }), agDockClose:() => {},
    openSheet:() => ({ querySelector:() => ({ addEventListener(){} }) }), closeModal(){}, toast(){}, btSaveCsv(){}, openPOFormSheet(){}, openLicenceSheet(){},
    localStorage:{ getItem:k => ls[k] == null ? null : ls[k], setItem:(k, v) => { ls[k] = String(v); }, removeItem:k => { delete ls[k]; } },
    navigator:{ webdriver:false }, document:{ hidden:false, querySelector:() => null }, setInterval(){}, setTimeout(f){ f(); }, WS:{ id:'w1' },
    agentTick(){ return 'tick'; }, smartAlerts(){ return [{ id:'old' }]; }, openSmartSection(){ return 'old'; }, agentParse(){ return { text:'fallback' }; },
    window:{} };
  ctx.notes = notes; ctx.told = told; ctx.docked = docked; ctx.ls = ls;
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
  ck('the report names what to reorder', R.lines.some(l => /^Reorder: 1 product, Bread 40/.test(l)), R.lines);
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
  c.smMorningTick(); ck('on open it waits a few seconds first', c.docked.length === 0);
  c.SM.due = Date.now() - 1; c.smMorningTick(); ck('then it shows in the Blaze bar', c.docked.length === 1 && /Morning report/.test(c.docked[0].t), c.docked);
  c.SM.due = Date.now() - 1; c.smMorningTick(); c.SM.due = Date.now() - 1; c.smMorningTick(); ck('only once a day', c.docked.length === 1, c.docked.length);
  const b = makeCtx(); b.navigator.webdriver = true; b.SM.due = Date.now() - 1; b.smMorningTick(); ck('not in automated browsers', b.docked.length === 0);
  const s2 = makeCtx(); s2.isManagerOrOwner = () => false; s2.SM.due = Date.now() - 1; s2.smMorningTick();
  ck('cashiers do not get it', s2.docked.length === 0 && /Only the owner/.test(s2.smParse('morning report').text));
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
console.log(fail ? fail + ' FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
