/* ============================== FINANCIAL STATEMENTS ==============================
 * The full set in one page: profit or loss, financial position, changes in equity, cash flows and notes, with the trial balance
 * they are made from and the same figures for the period before (the set named in the IFRS for SMEs, paragraph 3.17).
 *  - Nothing is typed in or stored. Every figure is added up from the same journals as the Trial Balance and Balance Sheet pages.
 *  - Every amount is a whole number of cents. fsBuild makes one list of rows; the screen, the PDF, Excel and CSV all read that list.
 *  - fsChecks works the important totals out a second way and says so in plain words when anything does not agree. */
function acctCanView(){ return isManagerOrOwner(); }
function acctCanWrite(){ return isManagerOrOwner(); }
function acctWriteGuard(){ if(!acctCanWrite()){ toast(tr('Only the owner or a manager can change this')); return false; } return true; }
function dmQ(raw){ return String(raw || '').toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim(); }
function fsShift(key, n){ var p = key.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return todayKey(new Date(d.getFullYear(), d.getMonth(), Math.min(+p[2], last))); }
/** The period to compare with: whole months move back by the same number of months, any other dates by the same number of days. */
function fsPrevRange(from, to, back){
  if(back) return { from:fsShift(from, -back), to:acctMonthEnd(to.slice(0, 7)) === to ? acctMonthEnd(fsShift(to.slice(0, 7) + '-01', -back).slice(0, 7)) : fsShift(to, -back) };   // a year is compared with the same days one year earlier
  if(from.slice(8) !== '01') return acctPrevRange(from, to);
  var a = from.split('-'), b = to.split('-'), n = (+b[0] - +a[0]) * 12 + (+b[1] - +a[1]) + 1, whole = acctMonthEnd(to.slice(0, 7)) === to;
  var pf = fsShift(from, -n), pt = fsShift(to.slice(0, 7) + '-01', -n);
  return { from:pf, to:whole ? acctMonthEnd(pt.slice(0, 7)) : fsShift(to, -n) };
}
function fsSpan(from, to){ var a = acctDateText(from); return (from.slice(0, 4) === to.slice(0, 4) ? a.replace(/\s*,?\s*\d{4}$/, '') : a) + ' ' + tr('to') + ' ' + acctDateText(to); }
var FS_CASH = ACCT_CHART.filter(function(a){ return a.group === 'CASH'; }).map(function(a){ return a.code; });
/** Cash in and out for the dates, worked out twice: from the cash accounts themselves, and from profit and the changes in the other accounts. */
function fsCash(B, from, to, net, wastage){
  var open = 0, start = 0, close = 0, d = {}, by = { customers:0, stock:0, wages:0, other:0 };
  B.journals.forEach(function(j){
    if(j.date > to) return;
    var cash = 0; j.lines.forEach(function(l){ if(FS_CASH.indexOf(l.account) > -1) cash += l.dr - l.cr; });
    close += cash;
    if(j.date < from){ open += cash; return; }
    if(j.kind === 'OPEN'){ start += cash; return; }
    if(j.kind !== 'CUSTOPEN') j.lines.forEach(function(l){ if(FS_CASH.indexOf(l.account) < 0) d[l.account] = (d[l.account] || 0) + l.dr - l.cr; });
    if(!cash) return;
    var has = function(re){ return j.lines.some(function(l){ return re.test(l.account); }); };
    if(j.kind === 'SUPPAY' || (j.kind === 'EXPENSE' && has(/^1200$/))) by.stock += cash;
    else if(j.kind === 'EXPENSE') by[has(/^(5130|2160)$/) ? 'wages' : 'other'] += cash;
    else by.customers += cash;
  });
  function ch(c){ return -(d[c] || 0); }
  var adj = [['Stock wastage (no cash was paid out)', wastage], ['Change in inventories', ch('1200') - wastage], ['Change in trade receivables', ch('1300')], ['Change in vouchers due from platforms', ch('1350')], ['Change in VAT claimable', ch('1400')],
    ['Change in trade payables', ch('2000')], ['Change in VAT payable', ch('2150')], ['Change in wage deductions owed', ch('2160')], ['Change in customer deposits and vouchers held', ch('2200') + ch('2210')]];
  var operating = adj.reduce(function(a, x){ return a + x[1]; }, net), direct = by.customers + by.stock + by.wages + by.other;
  return { open:open, start:start, close:close, adj:adj, operating:operating, direct:direct, by:by };
}
/** Owner's equity and kept profit at the start and end of the dates. */
function fsEquity(v){
  var r = v.tb.rows.find(function(x){ return x.code === '3000'; }) || { open:0, close:0 }, bf = v.bs.equity.find(function(x){ return x.code === 'RE'; }).amount;
  return { o0:-r.open, o1:-r.close, r0:bf, r1:bf + v.pl.net, added:r.open - r.close, net:v.pl.net };
}
function fsBuild(G, B, from, to, back){
  var v = acctView(G, B, from, to), pr = fsPrevRange(from, to, back), pv = B.first && pr.to >= B.first ? acctView(G, B, pr.from, pr.to) : null;
  var F = { from:from, to:to, prev:pv ? pr : null, v:v, pv:pv, cash:fsCash(B, from, to, v.pl.net, v.pl.wastage), pcash:pv ? fsCash(B, pr.from, pr.to, pv.pl.net, pv.pl.wastage) : null, eq:fsEquity(v), peq:pv ? fsEquity(pv) : null };
  function close(x, codes){ return x ? x.tb.rows.reduce(function(a, r){ return codes.indexOf(r.code) > -1 ? a + r.close : a; }, 0) : null; }
  function H(t){ return { l:t, h:true, a:[] }; }
  function R(t, a, b, o){ return Object.assign({ l:t, a:pv ? [a, b == null ? 0 : b] : [a] }, o || {}); }
  function T(t, a, b){ return R(t, a, b, { b:true }); }
  function keep(rows){ return rows.filter(function(r){ return r.h || r.b || r.k || r.a.some(function(x){ return x !== 0; }); }); }
  var P = v.pl, Q = pv ? pv.pl : { salesStandard:0, salesZero:0, salesExempt:0, salesNonVat:0, revenue:0, cogs:0, wastage:0, grossProfit:0, opex:0, net:0, expenses:[] };
  var span = [fsSpan(from, to)].concat(pv ? [fsSpan(pr.from, pr.to)] : []), asAt = [acctDateText(to)].concat(pv ? [acctDateText(pr.to)] : []);
  function expOf(X, c){ var e = X.expenses.find(function(r){ return r.code === c; }); return e ? e.amount : 0; }
  var pl = keep([H('Revenue'), R('Sales, standard rated', P.salesStandard, Q.salesStandard), R('Sales, zero rated (0%)', P.salesZero, Q.salesZero), R('Sales, VAT exempt', P.salesExempt, Q.salesExempt), R('Sales, outside VAT', P.salesNonVat, Q.salesNonVat), T('Total revenue (excluding VAT)', P.revenue, Q.revenue),
    H('Cost of sales'), R('Cost of goods sold', -P.cogs, -Q.cogs, { k:1 }), R('Stock wastage and shrinkage', -P.wastage, -Q.wastage), T('Gross profit', P.grossProfit, Q.grossProfit), H('Running costs')]
    .concat(ACCT_CHART.filter(function(a){ return a.group === 'OPEX'; }).map(function(a){ return R(a.name, -expOf(P, a.code), -expOf(Q, a.code)); }))
    .concat([T('Total running costs', -P.opex, -Q.opex), T('Profit or loss for the period, before income tax', P.net, Q.net)]));
  function A(t, c, sign){ var a = close(v, c), b = close(pv, c); return R(t, sign * a, b == null ? null : sign * b); }
  var E = F.eq, Z = F.peq || { o0:0, o1:0, r0:0, r1:0, added:0, net:0 }, bs = v.bs, bp = pv ? pv.bs : { totalAssets:0, totalLiabilities:0, totalEquity:0 };
  var sfp = keep([H('Current assets'), A('Inventories (at cost)', ['1200'], 1), A('Trade receivables (customers on credit)', ['1300'], 1), A('Vouchers due from platforms', ['1350'], 1), A('VAT claimable from NamRA', ['1400'], 1), Object.assign(A('Cash and cash equivalents', FS_CASH, 1), { k:1 }), T('Total assets', bs.totalAssets, bp.totalAssets),
    H('Equity'), R('Owner’s equity and opening balances', E.o1, Z.o1), R('Accumulated profit or loss', E.r1, Z.r1, { k:1 }), T('Total equity', bs.totalEquity, bp.totalEquity),
    H('Current liabilities'), A('Trade payables (suppliers)', ['2000'], -1), A('VAT payable to NamRA', ['2150'], -1), A('Wage deductions owed (PAYE, social security)', ['2160'], -1), A('Customer deposits held (lay by)', ['2200'], -1), A('Gift vouchers and store credit not yet used', ['2210'], -1), T('Total liabilities', bs.totalLiabilities, bp.totalLiabilities),
    T('Total equity and liabilities', bs.totalEquity + bs.totalLiabilities, bp.totalEquity + bp.totalLiabilities)]);
  function eqRows(e, f, t){ return [{ l:tr('Balance at the start of') + ' ' + acctDateText(f), a:[e.o0, e.r0, e.o0 + e.r0], b:true, raw:1 }, { l:'Opening balances recorded in the period', a:[e.added, 0, e.added] }, { l:'Profit or loss for the period', a:[0, e.net, e.net] }, { l:tr('Balance at') + ' ' + acctDateText(t), a:[e.o1, e.r1, e.o1 + e.r1], b:true, raw:1 }]; }
  var eq = (F.peq ? eqRows(F.peq, pr.from, pr.to) : []).concat(eqRows(E, from, to));
  var C = F.cash, D = F.pcash || { open:0, start:0, close:0, operating:0, adj:C.adj.map(function(x){ return [x[0], 0]; }), by:{ customers:0, stock:0, wages:0, other:0 } };
  var cf = keep([H('Operating activities'), R('Profit or loss for the period', P.net, Q.net, { k:1 })].concat(C.adj.map(function(x, i){ return R(x[0], x[1], D.adj[i][1]); }))
    .concat([T('Net cash from operating activities', C.operating, D.operating), H('Investing activities'), R('None recorded in RoyalStay', 0, 0, { k:1 }), H('Financing activities'), R('None recorded in RoyalStay', 0, 0, { k:1 }),
      T('Change in cash for the period', C.operating, D.operating), R('Cash at the start of the period', C.open, D.open, { k:1 }), R('Opening cash entered when the books started', C.start, D.start), T('Cash at the end of the period', C.open + C.start + C.operating, D.open + D.start + D.operating)]));
  var cd = keep([R('Received from customers, less refunds', C.by.customers, D.by.customers, { k:1 }), R('Paid for stock and to suppliers', C.by.stock, D.by.stock), R('Paid for wages and wage deductions', C.by.wages, D.by.wages), R('Paid for other running costs', C.by.other, D.by.other), T('Net cash from operating activities', C.direct, D.by.customers + D.by.stock + D.by.wages + D.by.other)]);
  var cb = FS_CASH.map(function(c){ var x = A(ACCT_BY[c].name, [c], 1); return x; }), ce = keep(cb.concat([T('Cash and cash equivalents', close(v, FS_CASH), close(pv, FS_CASH))]));
  var tb = v.tb.rows.map(function(r){ return { l:r.code + '  ' + tr(r.name), a:[r.close > 0 ? r.close : 0, r.close < 0 ? -r.close : 0], raw:1 }; });
  tb.push({ l:'Totals', b:true, a:[tb.reduce(function(a, r){ return a + r.a[0]; }, 0), tb.reduce(function(a, r){ return a + r.a[1]; }, 0)] });
  F.parts = [
    { k:'pl', t:'Statement of profit or loss', cols:span, rows:pl },
    { k:'fp', t:'Statement of financial position', cols:asAt, rows:sfp },
    { k:'eq', t:'Statement of changes in equity', cols:['Owner’s equity', 'Accumulated profit', 'Total'], rows:eq },
    { k:'cf', t:'Statement of cash flows', cols:span, rows:cf },
    { k:'nt', t:'Notes', notes:fsNotes(G, B, F), tables:[{ t:'What makes up cash and cash equivalents', cols:asAt, rows:ce }, { t:'Where the cash came from and went', cols:span, rows:cd }] },
    { k:'tb', t:'Trial balance', cols:['Debit', 'Credit'], rows:tb }
  ];
  F.checks = fsChecks(G, B, F);
  F.fails = F.checks.filter(function(c){ return c.level === 'fail'; }).length;
  F.warns = F.checks.filter(function(c){ return c.level === 'warn'; }).length;
  return F;
}
function fsNotes(G, B, F){
  var reg = taxRegisteredOn(F.to), n = [
    'Basis: made by RoyalStay from the sales, expenses, supplier invoices and payments, wastage, pay runs and customer payments recorded in it. Income and costs are counted when they happen, not when the money moves (accrual basis), at the amounts recorded, in Namibia Dollars (N$) to the cent.',
    'Layout: follows the parts of a full set of financial statements in the IFRS for SMEs. It does not claim that these statements comply with that standard, because RoyalStay does not hold everything the standard asks for.',
    'Revenue: sales are shown after discounts, refunds and voids, and without VAT.',
    'Inventories and cost of goods sold: use the cost price saved on each sale. Stock bought is added at the amount paid or invoiced, without VAT that can be claimed.',
    reg ? 'VAT: the business is marked as registered for VAT on the end date. VAT on sales is owed to NamRA and VAT recorded on supplier invoices and expenses is claimable. Neither is part of revenue or costs.' : 'VAT: the business is not marked as registered for VAT on the end date, so no VAT is taken out of sales at that date.',
    'Cash and cash equivalents: cash, bank, wallets and card takings not yet settled to the bank, as recorded in RoyalStay. RoyalStay does not see your bank account, so compare these with your bank and wallet statements.',
    'Not in these statements: equipment, vehicles and other fixed assets, depreciation, loans, owner drawings and money put in by the owner after the start, income tax, and anything not recorded in RoyalStay. Your accountant must add these before the statements are used for a bank, NamRA, BIPA or an annual filing.',
    'These statements are not audited or reviewed. They are to be confirmed with the relevant legal bodies, authorities and entities of Namibia and your accountant.'
  ];
  if(G.opening) n.splice(1, 0, tr('Books start') + ': ' + acctDateText(G.opening.date) + '. ' + (B.beforeStart ? B.beforeStart + ' ' + tr('older record(s) are left out because they are from before that date.') : ''));
  else n.splice(1, 0, 'No opening balances have been entered, so stock and money the business had before it started using RoyalStay are not included. Enter them under Accounting, Settings, Opening balances.');
  if(F.prev && acctAddDays(F.prev.to, 1) !== F.from) n.push(tr('The figures to compare with stop on') + ' ' + acctDateText(F.prev.to) + ' ' + tr('so that the same number of days is compared. Their closing balances can differ from the opening balances of this period.'));
  if(!F.prev) n.push('There are no records for the period before, so there are no figures to compare with.');
  return n;
}
/** Each total worked out again another way. A fail means the statements must not be used. */
function fsChecks(G, B, F){
  var out = [];
  function ck(ok, good, bad){ out.push({ level:ok ? 'ok' : 'fail', text:ok ? good : bad }); }
  function each(fn){ return fn(F.v, F.cash, F.eq, F.from, F.to) && (!F.pv || fn(F.pv, F.pcash, F.peq, F.prev.from, F.prev.to)); }
  ck(each(function(v){ return v.tb.totalDr === v.tb.totalCr && v.tb.closeNet === 0 && v.tb.openNet === 0; }), 'The trial balance agrees: debits equal credits to the cent.', 'The trial balance does not agree.');
  ck(each(function(v){ return v.bs.totalAssets === v.bs.totalLiabilities + v.bs.totalEquity; }), 'Total assets equal total equity and liabilities.', 'Total assets do not equal total equity and liabilities.');
  ck(each(function(v, c, e, f, t){ // profit again, straight from the general ledger
    return acctLedger(B, f, t).filter(function(a){ return a.type === 'REVENUE' || a.type === 'EXPENSE'; }).reduce(function(s, a){ return s - (a.close - a.open); }, 0) === v.pl.net; }), 'The profit or loss agrees with the general ledger.', 'The profit or loss does not agree with the general ledger.');
  ck(each(function(v, c, e, f, t){ var L = {}; acctLedger(B, f, t).forEach(function(a){ L[a.code] = a.close; }); return v.tb.rows.every(function(r){ return (L[r.code] || 0) === r.close; }); }), 'Every account in the trial balance agrees with the general ledger.', 'An account in the trial balance does not agree with the general ledger.');
  ck(each(function(v, c, e){ return e.o1 + e.r1 === v.bs.totalEquity && e.o0 + e.added === e.o1; }), 'Changes in equity end on the equity in the financial position.', 'Changes in equity do not end on the equity in the financial position.');
  ck(each(function(v, c){ return c.operating === c.direct; }), 'Cash from operations is the same worked out from profit and from the cash accounts.', 'Cash from operations differs between the two ways of working it out.');
  ck(each(function(v, c){ return c.open + c.start + c.operating === c.close && c.close === v.tb.rows.reduce(function(a, r){ return FS_CASH.indexOf(r.code) > -1 ? a + r.close : a; }, 0); }), 'The cash flow ends on the cash in the financial position.', 'The cash flow does not end on the cash in the financial position.');
  if(B.skipped) out.push({ level:'warn', text:B.skipped + ' ' + tr('record(s) have no usable date and are left out of the books.') });
  return out.concat(F.v.checks.filter(function(c, i){ return i > 1; }));   // the first two are the trial balance and balance sheet checks, already above
}
function fsN(c){ if(!c) return '-'; var a = acctNum(Math.abs(c)).replace(/\B(?=(\d{3})+(?=\.))/g, ' '); return c < 0 ? '(' + a + ')' : a; }
function fsL(r){ return r.raw ? r.l : tr(r.l); }
function fsTableHtml(p){
  return '<div class="ac-tw"><table class="ac-t fs-t"><thead><tr><th>' + esc(tr('In N$')) + '</th>' + p.cols.map(function(c){ return '<th class="r">' + esc(tr(c)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    p.rows.map(function(r){ return r.h ? '<tr class="h"><td colspan="' + (p.cols.length + 1) + '">' + esc(fsL(r)) + '</td></tr>' : '<tr' + (r.b ? ' class="b"' : '') + '><td>' + esc(fsL(r)) + '</td>' + r.a.map(function(x){ return '<td class="r num">' + esc(fsN(x)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}
var FS_CSS = '<style>.fs-t{min-width:0!important;}.fs-t td:nth-child(2){min-width:0;}.fs-t td{overflow-wrap:anywhere;}.fs-t .r{white-space:nowrap;}.fs-t th.r{white-space:normal;}.fs-t tr.h td{font-weight:800;color:#F2D58A;padding-top:12px;}' +
  '.fs-sec{margin:18px 0 0;}.fs-sec h3{margin:0 0 4px;font-size:18px;color:#fff;}.fs-n{margin:0;padding-left:20px;font-size:13px;line-height:1.5;}.fs-n li{margin-bottom:8px;}.fs-ck summary{cursor:pointer;font-weight:700;padding:8px 0;font-size:13.5px;}' +
  '@media (max-width:480px){.fs-t th,.fs-t td{padding-left:7px;padding-right:7px;font-size:11.5px;}.fs-t th{font-size:9.5px;letter-spacing:.02em;}}</style>';
var FS_VIEW = 'all';

/* ---- financial years: the month the year ends in is set once (State.settings.yearEndMonth, 1 to 12) and shared by every accounting page ---- */
function fyMonth(){ var m = Number(State.settings.yearEndMonth); return m >= 1 && m <= 12 && Math.floor(m) === m ? m : 0; }
/** The financial year that ends in the given calendar year. The year still running stops today. */
function fyRange(y, m){
  var end = acctMonthEnd(y + '-' + String(m).padStart(2, '0')), from = m === 12 ? y + '-01-01' : (y - 1) + '-' + String(m + 1).padStart(2, '0') + '-01', today = todayKey();
  return { y:y, from:from, to:end > today ? today : end, end:end, open:end > today };
}
function fyOf(key, m){ var y = +key.slice(0, 4); return +key.slice(5, 7) > m ? y + 1 : y; }
/** Newest first: every year from the first record on, and always this year and the one before. */
function fyList(first){
  var m = fyMonth(); if(!m) return [];
  var y = fyOf(todayKey(), m), low = Math.max(y - 14, Math.min(y - 1, first ? fyOf(first, m) : y - 1)), out = [];
  for(; y >= low; y--) out.push(fyRange(y, m));
  return out;
}
function fyFirstRecord(){
  var a = [], o = State.settings.acctOpening; if(o && o.date) a.push(o.date);
  [State.sales, State.expenses, State.supplierInvoices, State.supplierPayments].forEach(function(l){ (l || []).forEach(function(r){ var k = r.date || acctDK(r.createdAt); if(k) a.push(k); }); });
  return a.sort()[0] || '';
}
function fyBoxHtml(){
  var names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return '<div class="field-row fy-box"><div class="field"><label>' + tr('Financial year') + '</label><select data-fysel></select></div><div class="field"><label>' + tr('Your year ends in') + '</label><select data-fymonth' + (acctCanWrite() ? '' : ' disabled') + '><option value="">' + tr('Choose') + '</option>' +
    names.map(function(n, i){ return '<option value="' + (i + 1) + '"' + (fyMonth() === i + 1 ? ' selected' : '') + '>' + esc(tr(n)) + '</option>'; }).join('') + '</select></div></div><div class="ac-help" data-fyhelp></div>';
}
function fyFill(ov, first){
  var sel = ov.querySelector('[data-fysel]'), help = ov.querySelector('[data-fyhelp]'), list = fyList(first), was = +sel.value;
  sel.disabled = !list.length;
  sel.innerHTML = list.length ? list.map(function(f){ return '<option value="' + f.y + '"' + (f.y === was ? ' selected' : '') + '>' + f.y + '</option>'; }).join('') : '<option value="">' + tr('Choose the end month first') + '</option>';
  function say(){ var f = fyChosen(ov); help.textContent = !f ? tr('Choose the month your financial year ends in. You do this once. If you are not sure, ask your accountant.') : fsSpan(f.from, f.end) + '. ' + (f.open ? tr('This financial year is still running, so the figures go up to today.') : tr('The whole financial year.')); }
  say(); sel.onchange = say;
}
function fyChosen(ov){ var y = +ov.querySelector('[data-fysel]').value, m = fyMonth(); return y && m ? fyRange(y, m) : null; }
function fyWire(ov, first, onPick){
  ov.querySelector('[data-fysel]').addEventListener('change', onPick);
  ov.querySelector('[data-fymonth]').addEventListener('change', function(){
    if(!acctWriteGuard()) return;
    btSave({ yearEndMonth:+this.value || null }); logAudit('update', 'accounting', null, 'Financial year end month set to ' + (this.value || 'none'));
    ov.querySelector('[data-fysel]').value = ''; fyFill(ov, first()); onPick();
  });
}
function fsViewHtml(F){
  var none = !F.v.tb.rows.length && !F.pv;
  if(none) return '<div class="ac-help">' + tr('No entries for these dates yet.') + '</div>';
  var tabs = [['all', 'All']].concat(F.parts.map(function(p){ return [p.k, { pl:'Profit or loss', fp:'Financial position', eq:'Equity', cf:'Cash flows', nt:'Notes', tb:'Trial balance' }[p.k]]; }));
  return FS_CSS + '<div class="ac-badge ' + (F.fails ? 'bad' : 'ok') + '" id="fsBadge">' + (F.fails ? tr('These statements do not agree. Do not use them until this is fixed.') : tr('All the statements agree with each other and with the general ledger, to the cent')) + '</div>' +
    '<details class="fs-ck"' + (F.fails ? ' open' : '') + '><summary>' + tr('What was checked') + (F.warns ? ' · ' + F.warns + ' ' + tr('to review') : '') + '</summary><div class="tillcard" style="padding:6px 14px;">' + F.checks.map(acctCheckHtml).join('') + '</div></details>' +
    '<div class="ac-per" id="fsTabs" role="group" aria-label="' + esc(tr('Choose a statement')) + '">' + tabs.map(function(t){ return '<button type="button" data-fs="' + t[0] + '" aria-pressed="' + (FS_VIEW === t[0]) + '">' + esc(tr(t[1])) + '</button>'; }).join('') + '</div>' +
    F.parts.map(function(p){ return '<section class="fs-sec" data-fssec="' + p.k + '"' + (FS_VIEW === 'all' || FS_VIEW === p.k ? '' : ' style="display:none;"') + '><h3>' + esc(tr(p.t)) + '</h3>' +
      (p.notes ? '<ol class="fs-n">' + p.notes.map(function(n){ return '<li>' + esc(tr(n)) + '</li>'; }).join('') + '</ol>' + p.tables.map(function(t){ return '<div class="section-title"><span>' + esc(tr(t.t)) + '</span></div>' + fsTableHtml(t); }).join('') : fsTableHtml(p)) + '</section>'; }).join('') +
    acctDlHtml('Download financial statements');
}
function fsWire(box){
  box.querySelectorAll('[data-fs]').forEach(function(b){ b.addEventListener('click', function(){
    FS_VIEW = b.getAttribute('data-fs');
    box.querySelectorAll('[data-fs]').forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    box.querySelectorAll('[data-fssec]').forEach(function(s){ s.style.display = FS_VIEW === 'all' || s.getAttribute('data-fssec') === FS_VIEW ? '' : 'none'; });
  }); });
}
function fsFlat(F){   // every table in the order it is shown
  var out = []; F.parts.forEach(function(p){ if(p.notes) p.tables.forEach(function(t){ out.push(t); }); else out.push(p); }); return out;
}
function fsDrawPdf(F, G, print){
  var ctor = getJsPDF(); if(!ctor) return null;
  var doc = newPdfDoc(ctor, { unit:'mm', format:'a4' }), head = drawDocHeader(doc), pal = head.pal, m = head.margin, W = head.contentW, y = head.y;
  function need(h){ if(y + h > head.limit){ doc.addPage(); y = pdTop(doc, 16); } }
  function sect(t, h){ need(h || 34); pdSection(doc, pal, m, y + 3, W, tr(t)); y += 7; }
  function note(t){ doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); pdSet(doc, 't', pal.muted); doc.splitTextToSize(String(t), W).forEach(function(l){ need(4.5); doc.text(l, m, y); y += 3.9; }); y += 2; }
  function table(t){
    var n = t.cols.length, w = n > 2 ? 33 : t.cols[0].length > 16 ? 48 : 40, cols = [{ label:tr('In N$'), width:W - w * n, wrap:true }].concat(t.cols.map(function(c){ var h = String(tr(c)); return { label:h + ' '.repeat(Math.round(h.length / 2)), width:w, align:'right' }; }))   /* the header letters are spaced out, so a long date would run over the edge */ , bold = [];
    var rows = t.rows.map(function(r, i){ if(r.h || r.b) bold.push(i); return [fsL(r)].concat(r.h ? t.cols.map(function(){ return ''; }) : r.a.map(fsN)); });
    y = pdfTable(doc, { x:m, y:y, width:W, columns:cols, rows:rows, boldRows:bold }) + 6;
  }
  function tall(t){ return Math.min(200, 18 + t.rows.length * 6.3); }   // a statement that fits on one page is never split over two
  function approval(){
    sect('Approval', 40); note(tr('Approved by the owner, member or director after checking the figures.')); y += 8;
    pdSet(doc, 'd', pal.muted); doc.setLineWidth(0.2); doc.line(m, y, m + 80, y); doc.line(m + 100, y, m + W, y); y += 4;
    doc.setFontSize(7.8); doc.text(tr('Name and signature'), m, y); doc.text(tr('Date'), m + 100, y); y += 10;
  }
  var ty = y; y = pdTitle(doc, pal, m, y, tr('Financial statements'));
  pdPill(doc, pal, m + W, ty + 1.5, F.fails ? tr('DOES NOT AGREE') : tr('Unaudited'));
  var gen = new Date();
  y += pdStrip(doc, pal, m, y, W, tr('Document details'), [[tr('Business'), G.shopName], [tr('Period'), acctRangeText(F.from, F.to)], [tr('Prepared'), fmtDateNice(gen)], [tr('Amounts in'), 'NAD']]) + 5;
  var ids = [G.tin ? tr('TIN') + ' ' + G.tin : '', G.vatNumber ? tr('VAT number') + ' ' + G.vatNumber : ''].filter(Boolean).join('   |   '); if(ids) note(ids);
  note(F.fails ? tr('These statements do not agree. Do not use them until this is fixed.') : tr('Made from the records in RoyalStay. Figures in brackets are negative. Read them with the notes.'));
  F.parts.forEach(function(p){
    if(!p.notes){ sect(p.t, tall(p)); table(p); return; }
    sect(p.t, 60);
    p.notes.forEach(function(n, i){ note((i + 1) + '. ' + tr(n)); });
    p.tables.forEach(function(t){ sect(t.t, tall(t)); table(t); });
    approval();
  });
  sect('Checks on these figures', 24);
  y = pdfTable(doc, { x:m, y:y, width:W, columns:[{ label:tr('Result'), width:22 }, { label:tr('Check'), width:W - 22, wrap:true }], rows:F.checks.map(function(c){ return [c.level === 'ok' ? tr('Passed') : c.level === 'fail' ? tr('FAILED') : c.level === 'warn' ? tr('Review') : tr('Note'), i18nSay(c.text)]; }) }) + 6;
  if(print) note(tr('Records fingerprint') + ' (SHA-256): ' + print);
  var pages = doc.getNumberOfPages();
  for(var pg = 1; pg <= pages; pg++){ doc.setPage(pg); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); pdSet(doc, 't', pal.muted); doc.text(tr('Financial statements') + '  |  ' + (G.shopName || '') + '  |  ' + acctRangeText(F.from, F.to) + '  |  ' + tr('Page') + ' ' + pg + ' ' + tr('of') + ' ' + pages, m, 271.8); }
  return doc;
}
async function fsDownload(F, G, B){
  if(!acctGuard()) return;
  var ready = await ensureJsPDF(); if(!ready){ toast(tr('Couldn’t load the PDF engine. Check your connection and try again')); return; }
  var doc = fsDrawPdf(F, G, await acctFingerprint(B, F.from, F.to)); if(!doc) return;
  var safe = function(s){ s = String(s); return /^[=+@\t\r-]/.test(s) ? "'" + s : s; };   // a name can never run as a formula in a spreadsheet
  var xb = [{ k:'p', c:{ t:tr('Financial statements'), b:true, fs:16 }, lv:'title' }], csv = [[tr('Business'), safe(G.shopName)], [tr('Period'), F.from + ' to ' + F.to], [tr('Amounts in'), 'NAD']];
  csv.forEach(function(r){ xb.push({ k:'p', c:{ t:r[0] + ': ' + r[1], b:false, fs:9 }, lv:'p' }); });
  fsFlat(F).forEach(function(t){
    var bold = [], rows = t.rows.map(function(r, i){ if(r.h || r.b) bold.push(i); return [safe(fsL(r))].concat(r.h ? t.cols.map(function(){ return ''; }) : r.a.map(acctNum)); }), cols = [{ label:tr(t.t), align:'left' }].concat(t.cols.map(function(c){ return { label:tr(c), align:'right' }; }));
    xb.push({ k:'p', c:{ t:tr(t.t), b:true, fs:12 }, lv:'p' }, { k:'table', cols:cols, rows:rows, bold:bold });
    csv.push([], cols.map(function(c){ return c.label; })); csv = csv.concat(rows);
  });
  csv.push([], [tr('Notes')]); F.parts.find(function(p){ return p.notes; }).notes.forEach(function(n, i){ csv.push([(i + 1) + '. ' + tr(n)]); xb.push({ k:'p', c:{ t:(i + 1) + '. ' + tr(n), b:false, fs:9 }, lv:'p' }); });
  var ok = await saveGeneratedPdf(doc, 'financial-statements-' + F.from + '-to-' + F.to + '.pdf', { csv:'\ufeff' + csv.map(function(r){ return r.map(acctCsvQ).join(','); }).join('\r\n') + '\r\n', xlsxBlocks:xb, maxPicturePages:8 });
  if(ok){ logAudit('accounts_downloaded', 'accounting', null, 'Downloaded financial statements ' + F.from + ' to ' + F.to); toast(tr('Financial statements downloaded')); }
}
var FS_ASK = '';
function openFinancialStatements(per){ openAccountantSheet(); var t = document.querySelector('[data-actile="fs"]'), b = per && document.querySelector('[data-acper="' + per + '"]'); if(t) t.click(); if(b) b.click(); }
/** The assistant: "show my financial statements" gives the main figures for the year so far and opens the page. */
function docFinStatementsRequest(raw){
  var q = dmQ(raw), m = /^(?:please\s+)?(?:(?:show|open|get|give|make|prepare|see|view|download|print|do)(?: me)? )?(?:my |our |the |a )?(?:full )?(?:set of )?(?:annual )?financial statements?(?: (?:for|of|by) (?:the |this |my |our |a )?(?:(financial year|year end)|(last year)|(year)|(last month)|(month)|(quarter)|(?:custom|my own|other|chosen) (dates)))?(?: please)?$/.exec(q); if(!m) return null;
  var per = m[1] ? 'fy' : m[2] ? 'lastyear' : m[3] ? 'year' : m[4] ? 'last' : m[5] ? 'month' : m[6] ? 'quarter' : m[7] ? 'custom' : '';
  if(!acctCanView()) return { text:'Accounting is for owners, managers and the accountant.' };
  FS_ASK = per; return { text:'I can open your Financial Statements: profit or loss, financial position, changes in equity, cash flows, notes and the trial balance. Choose a month, a financial year or your own dates at the top, then tap Download.', go:'fs', label:'Open Financial Statements' };
}
