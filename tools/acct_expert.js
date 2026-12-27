/* ---- Accounting and Finance expert (2026-12-18) ----
 * The owner asked: "the agent in accounting and finance, should be an expert in those fields".
 * The Finance agent (and the Reports and Bank agents with it) now:
 *  1. explains accounting and finance the way a good accountant would, in plain words, with a worked example and, where the
 *     person may see the money, their own figures next to it: double entry, debits and credits, trial balance, balance sheet,
 *     profit and loss, gross and net profit, margin and markup, cost of sales, VAT, cash flow against profit, working capital,
 *     current ratio, debtors and creditors days, stock turnover, break even, depreciation, accruals, drawings, budgets,
 *     reconciliations, month end and year end;
 *  2. works things out: margin and markup from a cost and a price, the price for a wanted margin or markup, VAT added to or
 *     taken out of an amount at the rate set in Pesa, and break even;
 *  3. reads the owner's own books and explains them: margins, debtors and creditors days, stock value and stock days, cash flow
 *     against profit, biggest expenses, break even, a finance health check, the month end checklist, and from the books engine
 *     (read only) the trial balance, balance sheet, working capital, current ratio and VAT for the period.
 * Everything here only reads. Filing months, recording expenses or payments still go through their own Confirm.
 * Afrikaans works too: wins, bruto wins, BTW, debiteure, krediteure, balansstaat, proefbalans, kontantvloei, gelykbreekpunt.
 * Tax wording stays honest: rates, thresholds and due dates are to be confirmed with NamRA and the relevant legal bodies,
 * authorities and entities of Namibia. */
var AX_TAX_NOTE = 'Tax rules, rates and due dates are to be confirmed with NamRA and the relevant legal bodies, authorities and entities of Namibia.';
var AX_AF = [
  [/\bbruto ?wins\b/g, 'gross profit'], [/\bnetto ?wins\b/g, 'net profit'], [/\bwins ?marge\b/g, 'margin'], [/\bwinsgrens\b/g, 'margin'], [/\bmarge\b/g, 'margin'], [/\bwins\b/g, 'profit'],
  [/\bbtw\b/g, 'vat'], [/\bbelasting\b/g, 'tax'], [/\bdebiteure\b/g, 'debtors'], [/\bkrediteure\b/g, 'creditors'], [/\bbalansstaat\b/g, 'balance sheet'],
  [/\bproefbalans\b/g, 'trial balance'], [/\bkontantvloei\b/g, 'cash flow'], [/\binkomstestaat\b/g, 'income statement'], [/\bgelykbreek(?:punt)?\b/g, 'break even'],
  [/\bbedryfskapitaal\b/g, 'working capital'], [/\bbates\b/g, 'assets'], [/\blaste\b/g, 'liabilities'], [/\bekwiteit\b/g, 'equity'], [/\bwaardevermindering\b/g, 'depreciation'],
  [/\brekonsiliasies?\b|\bversoening\b/g, 'reconciliation'], [/\bmaand ?einde\b/g, 'month end'], [/\bjaar ?einde\b/g, 'year end'], [/\bdubbele inskrywing\b/g, 'double entry'],
  [/\bdebiet\b/g, 'debit'], [/\bkosprys\b/g, 'cost'], [/\bverkoopprys\b/g, 'price'], [/\bopslag\b/g, 'markup'], [/\bvoorraad\b/g, 'stock'], [/\buitgawes?\b/g, 'expenses'],
  [/\bomset\b/g, 'sales'], [/\bonttrekkings\b/g, 'drawings'], [/\bbegroting\b/g, 'budget'],
  [/\bverduidelik\b/g, 'explain'], [/\bwat is die verskil tussen\b/g, 'difference between'], [/\bwat is\b|\bwats\b/g, 'what is'], [/\bwat beteken\b/g, 'what does mean'], [/\bhoeveel\b/g, 'how much'],
  [/\bhierdie maand\b/g, 'this month'], [/\b(?:laas|verlede) maand\b/g, 'last month'], [/\bhierdie jaar\b/g, 'this year'], [/\bhierdie week\b/g, 'this week'], [/\bvandag\b/g, 'today'],
  [/\bskuld my\b/g, 'owe me'], [/\bek skuld\b/g, 'i owe'], [/\bmy besigheid\b/g, 'my business'], [/\bmy boeke\b/g, 'my books'], [/\bmy\b/g, 'my'], [/\bvir\b/g, 'for'], [/\ben\b/g, 'and'], [/\bvan\b/g, 'of']
];
function axNorm(text){
  var q = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  AX_AF.forEach(function(r){ q = q.replace(r[0], r[1]); });
  q = q.replace(/\bp ?& ?l\b|\bp ?and ?l\b|\bpnl\b/g, 'profit and loss').replace(/\bcogs\b/g, 'cost of sales').replace(/\ba\/r\b/g, 'debtors').replace(/\ba\/p\b/g, 'creditors').replace(/\bv\.?a\.?t\.?\b/g, 'vat');
  q = q.replace(/\bmark ?up\b/g, 'markup').replace(/\bbreak ?-?even\b|\bbreakeven\b/g, 'break even').replace(/\bcash ?-?flow\b|\bcashflow\b/g, 'cash flow').replace(/\bdouble ?-?entry\b/g, 'double entry');
  q = q.replace(/^(?:(?:hey |hi |ok |okay )?blaze[, ]+|please |pls |can you |could you |tell me |show me |give me |i want to know |i need to know |do you know )+/, '');
  return q.replace(/[?!.]+$/, '').trim();
}
function axNum(s){ var v = Number(String(s).replace(/[,\s]/g, '').replace(/^n\$/, '')); return isFinite(v) ? v : null; }
function axCan(){ try{ return dpCanFin() || dpCanAcct(); }catch(e){ return false; } }
function axBooksOk(){ try{ return typeof acctGather === 'function' && typeof acctView === 'function' && dpCanAcct(); }catch(e){ return false; } }
function axRate(){ var r = 15; try{ var x = taxRateAt(todayKey()).rate; if(x > 0) r = x; }catch(e){} return r; }
function axPct(n, d){ return d ? Math.round(n * 1000 / d) / 10 : 0; }
function axM(n){ return fmtMoney(Math.round((Number(n) || 0) * 100) / 100); }
function axAgent(){
  var h = null; try{ h = paHere().agent; }catch(e){}
  if(h && /^(finance|reports|reconcile|expenses|credit|suppliers)$/.test(h.id || '')) return h;
  if(h && /account/i.test(h.name || '')) return h;
  return (typeof paAgent === 'function' && paAgent('finance')) || { id:'finance', name:'Finance agent' };
}
function axPeriod(q){
  var t = todayKey(), m = q.match(/\b(today|yesterday|this week|last week|this month|last month|this year|last year|last 30 days)\b/), lbl = m ? m[1] : 'this month', from = t, to = t;
  if(lbl === 'yesterday'){ from = to = btAddDays(t, -1); }
  else if(lbl === 'this week'){ from = btAddDays(t, -((new Date().getDay() + 6) % 7)); }
  else if(lbl === 'last week'){ var s = btAddDays(t, -((new Date().getDay() + 6) % 7) - 7); from = s; to = btAddDays(s, 6); }
  else if(lbl === 'this month') from = t.slice(0, 7) + '-01';
  else if(lbl === 'last month'){ from = dpAddMonths(t, -1); to = dpMonthEnd(from); }
  else if(lbl === 'this year') from = t.slice(0, 4) + '-01-01';
  else if(lbl === 'last year'){ var y = +t.slice(0, 4) - 1; from = y + '-01-01'; to = y + '-12-31'; }
  else if(lbl === 'last 30 days') from = btAddDays(t, -29);
  return { from:from, to:to, label:lbl, days:btDiffDays(from, to) + 1 };
}
function axOut(a, text, lines, extra){ var r = { agent:a, page:'dept-fin', text:a.name + ': ' + tr(text), lines:(lines || []).filter(Boolean) }; if(extra) Object.keys(extra).forEach(function(k){ r[k] = extra[k]; }); return r; }
function axMine(fn){ if(!axCan()) return []; try{ return fn() || []; }catch(e){ return []; } }

/* ---------- 1. the ideas, explained ---------- */
var AX_ASK = /^(?:what(?:'s| is| are| does| do)?|whats|explain(?: to me)?|define|definition of|meaning of|tell me about|how does|how do|how is|help me understand|teach me(?: about)?|what do you mean by|i don't understand|i dont understand|difference between|what's the difference between|what is the difference between|why do|why does|why is|is it|should i)\b/;
function axVatEx(){ var r = axRate(), v = Math.round(100 * r / (100 + r) * 100) / 100; return { r:r, v:v, net:Math.round((100 - v) * 100) / 100 }; }
var AX_CONCEPTS = [
  { k:'diff-margin-markup', re:/(?:margin|gp ?%).*(?:markup)|(?:markup).*(?:margin)/, t:'margin and markup measure the same profit against different things.', l:function(){ return [
    'Margin is profit as a part of the selling price. Markup is profit as a part of the cost.',
    'Example: cost N$50, price N$80. Profit N$30. Margin 30 ÷ 80 = 37.5%. Markup 30 ÷ 50 = 60%.',
    'So a 50% markup is only a 33.3% margin. Price with markup, but judge the shop on margin, because margin is what is left of every N$1 you sell.',
    'From a markup to a margin: markup ÷ (1 + markup). From a margin to a markup: margin ÷ (1 less margin).',
    'Ask me: cost 50 sell 80, and I work out both.' ]; }, mine:function(){ var f = dpFinSummary(btAddDays(todayKey(), -29), todayKey()); return f.revenue ? ['Your last 30 days: margin ' + axPct(f.gross, f.revenue) + '%, markup ' + axPct(f.gross, f.cost) + '%.'] : []; } },
  { k:'diff-gross-net', re:/gross.*net|net.*gross/, t:'gross profit is what the goods earn; net profit is what is left after running the shop.', l:function(){ return [
    'Gross profit = sales less the cost of the goods you sold.',
    'Net profit = gross profit less your running costs: rent, wages, electricity, transport, airtime and the rest.',
    'A healthy gross profit with a weak net profit means the running costs are too high for the sales. A weak gross profit means the prices or the buying need work.' ]; }, mine:axMineMargin },
  { k:'diff-cash-profit', re:/(?:cash|money).*(?:profit)|(?:profit).*(?:cash|money in the bank|no money)/, t:'profit and cash are not the same thing, and a shop can make a profit and still run out of cash.', l:function(){ return [
    'Profit counts a sale when you make it and a cost when the goods are sold. Cash counts money only when it moves.',
    'Profit without cash usually means: sales on credit not yet paid, money tied up in stock on the shelf, suppliers paid early, loan repayments or the owner taking money out.',
    'Cash without profit can mean suppliers not yet paid or a loan that came in. That cash is not yours to keep.',
    'Ask me: my cash flow this month, and I show where the money went.' ]; } },
  { k:'double', re:/double entry|debits? and credits?|debit and credit|what is a debit$|what is a credit$|\bdebit\b(?! order| card| note)/, t:'double entry means every amount is written twice, so the books always balance.', l:function(){ var x = axVatEx(); return [
    'Each transaction has a debit in one account and an equal credit in another. Total debits always equal total credits.',
    'Debits increase assets (cash, stock, money customers owe you) and expenses. Credits increase liabilities (what you owe), equity (what is yours) and income.',
    'Example: a N$100 cash sale is a debit of N$100 to Cash and a credit of N$100 to Sales. If you are VAT registered, the credit splits: Sales N$' + x.net.toFixed(2) + ' and VAT output N$' + x.v.toFixed(2) + '.',
    'The goods leave too: a debit to Cost of goods sold and a credit to Stock, at what they cost you.',
    'Pesa writes these journals for you from every sale, expense, payment and stock movement. You see them in Accounting.' ]; } },
  { k:'tb', re:/trial balance/, t:'a trial balance lists every account with its debit or credit balance, to prove the books add up.', l:function(){ return [
    'If total debits equal total credits, every entry was written on both sides. If they do not agree, something was posted on one side only.',
    'It does not prove every figure is right: a sale put in the wrong account still balances. So you still check the accounts that look strange.',
    'Accountants start every set of financial statements from the trial balance.',
    'Ask me: does my trial balance balance, and I check your books now.' ]; } },
  { k:'bs', re:/balance sheet|statement of financial position|accounting equation|assets.*liabilities|net worth/, t:'the balance sheet shows what the business owns, what it owes and what is left for the owner, on one day.', l:function(){ return [
    'Assets: cash, bank, stock at cost, money customers owe you, VAT you can claim.',
    'Liabilities: money you owe suppliers, VAT due to NamRA, loans.',
    'Equity: assets less liabilities. It is what you put in plus the profits you kept, less what you took out.',
    'It always balances: assets = liabilities + equity. That is the accounting equation.',
    'Ask me: show my balance sheet, and I read it from your books.' ]; } },
  { k:'pl', re:/profit and loss|income statement|statement of profit|statement of comprehensive income/, t:'the profit and loss shows if the business made money over a period.', l:function(){ return [
    'Sales, less cost of sales, gives gross profit. Less operating expenses gives net profit, or a loss.',
    'It covers a period, like a month or a year. The balance sheet is one day.',
    'Read it as percentages of sales too: then months of different sizes can be compared.',
    'Ask me: my profit this month, or open Accounting for the full report.' ]; }, mine:axMineMargin },
  { k:'gross', re:/gross profit|gross margin|\bgp\b/, t:'gross profit is sales less the cost of the goods you sold.', l:function(){ return [
    'It shows if your prices and buying are right before any running costs.',
    'Gross margin is gross profit as a percentage of sales. It should stay steady month to month; a drop means price cuts, higher buying prices, theft, damage or stock not captured.',
    'Wastage and shrinkage count against gross profit too.' ]; }, mine:axMineMargin },
  { k:'net', re:/net profit|net income|bottom line|net margin/, t:'net profit is what is left after the cost of goods and every running cost.', l:function(){ return [
    'Net profit = gross profit less expenses such as rent, wages, electricity, water, transport, airtime and repairs.',
    'Net margin is net profit as a percentage of sales: how many cents of every N$1 sold you keep.',
    'Income tax is worked out on the taxable profit, which can differ from this figure. ' + AX_TAX_NOTE ]; }, mine:axMineMargin },
  { k:'margin', re:/\bmargins?\b|profit percentage|profit %/, t:'margin is profit as a percentage of the selling price.', l:function(){ return [
    'Margin = (price less cost) ÷ price. Cost N$50, price N$80: 30 ÷ 80 = 37.5%.',
    'To reach a margin, price = cost ÷ (1 less margin). For 30% on a cost of N$50: 50 ÷ 0.7 = N$71.43.',
    'If you are VAT registered, work margins on prices without VAT: the VAT is NamRA\'s money, not yours.',
    'Ask me: what price for a 30% margin on cost 50.' ]; }, mine:axMineMargin },
  { k:'markup', re:/\bmarkup\b/, t:'markup is profit as a percentage of the cost.', l:function(){ return [
    'Markup = (price less cost) ÷ cost. Cost N$50, price N$80: 30 ÷ 50 = 60%.',
    'Price = cost × (1 + markup). A 40% markup on N$50 is N$70.',
    'A markup always looks bigger than the margin on the same item. Many shop owners price with markup and are surprised the margin is smaller.' ]; } },
  { k:'cogs', re:/cost of sales|cost of goods(?: sold)?|cost of what (?:i|you) sold/, t:'cost of sales is what the goods you sold cost you to buy.', l:function(){ return [
    'Only goods that were sold count. Stock still on the shelf is an asset, not a cost yet.',
    'Cost of sales = opening stock + purchases less closing stock. Pesa works it out per sale from each product\'s cost price.',
    'Keep cost prices current when suppliers change them, or the profit shown will be wrong.' ]; } },
  { k:'vat-io', re:/input (?:vat|tax)|output (?:vat|tax)|vat return|vat period|claim (?:back )?vat/, t:'output VAT is on what you sell; input VAT is on what you buy for the business.', l:function(){ var x = axVatEx(); return [
    'Output VAT: charged on your taxable sales and owed to NamRA.',
    'Input VAT: paid on business purchases with a valid tax invoice, and claimable.',
    'Each VAT period you pay output less input. If input is bigger, the difference is a refund.',
    'At ' + x.r + '% a price of N$100 including VAT holds N$' + x.v.toFixed(2) + ' VAT.',
    AX_TAX_NOTE ]; }, mine:axMineVat },
  { k:'vat', re:/\bvat\b|value added tax|zero rated|zero-rated|vat exempt|exempt supplies/, t:'VAT is a tax on sales that a registered business collects for NamRA.', l:function(){ var x = axVatEx(); return [
    'A registered business adds VAT to its taxable sales (output VAT), claims the VAT on its business purchases (input VAT) and pays NamRA the difference each VAT period.',
    'The standard rate set in Pesa is ' + x.r + '%. Some items are zero rated (VAT at 0%, input VAT still claimable) or exempt (no VAT, and no claim on related purchases).',
    'To take VAT out of a price including VAT: price × ' + x.r + ' ÷ ' + (100 + x.r) + '. N$100 holds N$' + x.v.toFixed(2) + ' VAT.',
    'Keep every tax invoice from suppliers: without it the input VAT cannot be claimed.',
    'Whether you must register, the turnover threshold and the rates: ' + AX_TAX_NOTE ]; }, mine:axMineVat },
  { k:'cash', re:/cash flow|cashflow/, t:'cash flow is the money that came in and went out, and when.', l:function(){ return [
    'Money in: cash, card and wallet sales, and customers paying what they owe.',
    'Money out: expenses, supplier payments, wages, loan repayments and what the owner takes.',
    'A business closes because it runs out of cash, not because of a bad month on paper. Watch the cash weeks ahead: rent, wages and big supplier bills.',
    'Ask me: my cash flow this month.' ]; } },
  { k:'wc', re:/working capital/, t:'working capital is the short term money the shop runs on: current assets less current liabilities.', l:function(){ return [
    'Current assets: cash, bank, stock, money customers owe you. Current liabilities: suppliers, VAT due and other bills due within a year.',
    'Positive working capital means you can pay what falls due. Negative means bills come before the money does.',
    'Free it up by collecting from customers sooner, holding less slow stock and agreeing fair supplier terms.',
    'Ask me: my working capital, and I read it from your books.' ]; } },
  { k:'ratio', re:/current ratio|quick ratio|acid test|liquidity|solvency|solvent/, t:'the current ratio is current assets divided by current liabilities.', l:function(){ return [
    'Above 1: what you own in the short term covers what you owe in the short term. Below 1: you may struggle to pay on time.',
    'The quick ratio leaves stock out, because stock is not cash until it sells.',
    'Solvency asks the longer question: do total assets exceed total liabilities?',
    'Ask me: my current ratio.' ]; } },
  { k:'debtors', re:/debtors days|debtor days|days sales outstanding|\bdso\b|debtors|accounts receivable|receivables|trade receivables/, t:'debtors are customers who owe you money; debtors days is how long they take to pay.', l:function(){ return [
    'Debtors days = what customers owe ÷ credit sales × days in the period.',
    'If you give 30 days credit and debtors days is 50, customers pay 20 days late, and that is your cash sitting with them.',
    'Set credit limits, send statements every month, follow up the oldest first, and stop credit for anyone far over their limit.',
    'Ask me: my debtors, and I work out yours.' ]; } },
  { k:'creditors', re:/creditors days|creditor days|creditors|accounts payable|\bpayables\b|trade payables/, t:'creditors are suppliers you owe; creditors days is how long you take to pay them.', l:function(){ return [
    'Creditors days = what you owe suppliers ÷ purchases on credit × days in the period.',
    'Using the full credit term keeps cash in the shop longer, but paying late costs discounts, trust and sometimes supply.',
    'A good aim: customers pay you faster than you pay suppliers.',
    'Ask me: my creditors.' ]; } },
  { k:'stockturn', re:/stock turn|stock days|inventory turn|days of stock|days in stock|stock holding|slow (?:moving )?stock/, t:'stock turnover shows how fast stock sells; stock days shows how long it sits on the shelf.', l:function(){ return [
    'Stock days = stock at cost ÷ cost of sales per day. Stock turnover per year = 365 ÷ stock days.',
    'Fresh goods should turn in days. Dry goods often a few weeks. Anything sitting much longer is cash locked on the shelf.',
    'Fix slow stock with smaller orders, specials, bundles or returning it to the supplier.',
    'Ask me: my stock days, and I work out yours.' ]; } },
  { k:'be', re:/break even/, t:'break even is the sales you need to cover every cost, so the profit is exactly zero.', l:function(){ return [
    'Break even sales = fixed costs ÷ gross margin. Fixed costs: rent, wages, electricity and the costs that do not change with sales.',
    'Example: fixed costs N$20,000 a month and a 25% gross margin: 20,000 ÷ 0.25 = N$80,000 sales a month, about N$2,667 a day over 30 days.',
    'Per item: fixed costs ÷ (price less cost) gives the units you must sell.',
    'Ask me: my break even, or: break even fixed costs 20000 margin 25%.' ]; } },
  { k:'depr', re:/depreciat|amorti[sz]/, t:'depreciation spreads the cost of equipment over the years you use it.', l:function(){ return [
    'A fridge for N$15,000 used for 5 years costs N$3,000 a year in the profit and loss, not N$15,000 in the month you bought it.',
    'Straight line: the same amount each year. Reducing balance: a percentage of what is left each year.',
    'Tax wear and tear allowances can follow different rules from the books. ' + AX_TAX_NOTE,
    'Pesa does not keep an equipment register yet, so record big equipment with your accountant.' ]; } },
  { k:'accrual', re:/accrual|accrued|prepayment|prepaid|cash basis|accrual basis/, t:'accruals put income and costs in the month they belong to, not the month the money moved.', l:function(){ return [
    'Accrual: a cost already used but not yet billed, like electricity for this month paid next month. It goes in this month.',
    'Prepayment: paid now for later, like a year of insurance. It is spread over the months it covers.',
    'The cash basis only records money when it moves. It is simpler but can make one month look great and the next look terrible.' ]; } },
  { k:'drawings', re:/drawings|owner.{0,12}(?:take|took|taking|withdraw)|pay myself|salary for (?:myself|the owner)/, t:'drawings are money or goods the owner takes out of the business.', l:function(){ return [
    'In a sole owner business, drawings are not an expense. They reduce the owner\'s equity, so they do not lower the profit.',
    'Taking goods off the shelf for home is drawings too. Record them, or stock and profit will look wrong.',
    'A fixed monthly amount for yourself helps you plan cash. How it is taxed depends on your business form. ' + AX_TAX_NOTE ]; } },
  { k:'budget', re:/budget|variance/, t:'a budget is your plan for the month; the variance is the gap between plan and actual.', l:function(){ return [
    'Set a budget per expense category from last months and what you know is coming.',
    'Look at big variances first: a cost far over budget, or sales far under.',
    'In Pesa set budgets on the Finance dashboard under Budgets. Ask me: what needs attention in my books.' ]; } },
  { k:'recon', re:/reconcil|bank rec\b|bank recon/, t:'a reconciliation proves your records agree with an outside source, like the bank statement or the till count.', l:function(){ return [
    'Bank reconciliation: tick each bank statement line against a sale, payment or expense in Pesa. What is left over is missing, doubled or not yet cleared.',
    'Till cash up: the cash counted must match the cash sales less payouts. A short or over amount is investigated the same day.',
    'Supplier and customer reconciliations compare their statement with your balance for them.',
    'Do it at least every month before the month is filed. In Pesa: Reconciliation for the bank, Till for cash ups.' ]; } },
  { k:'monthend', re:/month end|month-end|closing the books|close the books|year end|financial year end/, t:'month end is checking and closing a month so its figures can be trusted.', l:function(){ return [
    '1. Every sale captured and every till cashed up.', '2. Every expense and supplier invoice captured, with its slip.', '3. Bank reconciled to the statement.',
    '4. Stock count or spot checks done, wastage recorded.', '5. Customer balances checked and statements sent.', '6. Profit and loss and trial balance reviewed in Accounting.',
    '7. VAT return prepared if you are registered.', '8. The month filed in Accounting, so it is sealed.',
    'Ask me: my month end checklist, and I check which steps your books still need.' ]; } },
  { k:'eq', re:/\bequity\b|owner'?s? capital|retained (?:earnings|profit)/, t:'equity is what the business is worth to the owner on paper: assets less liabilities.', l:function(){ return [
    'It grows with money you put in and the profit you keep in the business. It shrinks with losses and drawings.',
    'Ask me: show my balance sheet, and I show your equity from the books.' ]; } },
  { k:'al', re:/\bassets?\b|\bliabilit(?:y|ies)\b/, t:'assets are what the business owns; liabilities are what it owes.', l:function(){ return [
    'Current assets turn into cash within a year: cash, bank, stock, debtors. Fixed assets are kept for years: fridges, shelves, a vehicle.',
    'Current liabilities are due within a year: suppliers, VAT, short loans. Long term liabilities are due later.',
    'Ask me: show my balance sheet.' ]; } },
  { k:'shrink', re:/shrinkage|stock loss|stock variance/, t:'shrinkage is stock that is gone without a sale: theft, damage, expiry or capture mistakes.', l:function(){ return [
    'It lowers gross profit, so a falling margin with steady prices often means shrinkage.',
    'Record wastage when it happens and count fast moving items often. Compare the count with the stock in Pesa.' ]; } },
  { k:'audit', re:/audit trail|why (?:can't|cannot|can not) i (?:change|edit)|filed month|sealed month|hash chain/, t:'a filed month in Pesa is sealed, so its figures cannot change quietly afterwards.', l:function(){ return [
    'Filing keeps a copy of the month with a fingerprint linked to the month before. If anything in it changed later, the check shows it.',
    'To correct a filed month, record the correction in the current month, as accountants do. The audit log keeps who changed what and when.' ]; } },
  { k:'tax', re:/income tax|provisional tax|company tax|tax return|taxable/, t:'income tax is worked out on the taxable profit of the business for its tax year.', l:function(){ return [
    'Taxable profit starts from the net profit, with some items added back or allowed differently, like wear and tear on equipment.',
    'Keep every slip and invoice for the years the law asks. Pesa keeps your sales and expense records and the filed months.',
    AX_TAX_NOTE, 'Your accountant can use the Accounting page reports.' ]; } }
];
function axMineMargin(){ var p = axPeriod('this month'), f = dpFinSummary(p.from, p.to); if(!f.revenue) return []; return ['Your figures this month so far: sales ' + (f.vat ? 'without VAT ' : '') + axM(f.revenue) + ', gross profit ' + axM(f.gross) + ' (' + axPct(f.gross, f.revenue) + '%), net ' + (f.net < 0 ? 'loss ' + axM(-f.net) : 'profit ' + axM(f.net)) + ' (' + axPct(f.net, f.revenue) + '%).']; }
function axMineVat(){ var reg = false; try{ reg = isVatVendor(); }catch(e){} return [reg ? 'Pesa has you set as VAT registered, at ' + axRate() + '%. Ask me: my VAT this period.' : 'Pesa has you set as not VAT registered. If you are registered, set it in Settings, Tax.']; }
function axConcept(q){
  if(!AX_ASK.test(q) && !/\bvs\.?\b|\bversus\b/.test(q)) return null;
  if(/\b(?:my|our|mine|i owe|owe me)\b/.test(q) && !/\b(?:difference|explain|mean|meaning|define|what is an?|what are|how does|understand)\b/.test(q)) return null;
  for(var i = 0; i < AX_CONCEPTS.length; i++){
    var c = AX_CONCEPTS[i];
    if(c.re.test(q)){ var a = axAgent(); return axOut(a, c.t.charAt(0).toUpperCase() + c.t.slice(1), c.l().concat(c.mine ? axMine(c.mine) : [])); }
  }
  return null;
}

/* ---------- 2. working things out ---------- */
var AX_N = '(?:n\\$\\s*)?(\\d[\\d,]*(?:\\.\\d+)?)';
function axCalc(q){
  var a = axAgent(), m, r = axRate();
  /* VAT added or taken out */
  if(/\bvat\b/.test(q) && !/\b(?:my|this month|period|return|due|owe)\b/.test(q)){
    var n = (q.match(new RegExp(AX_N)) || [])[1]; n = n ? axNum(n) : null;
    if(n != null && n > 0){
      var out = /\b(?:in|inside|included|including|incl|inclusive|from|out of|extract|remove|take out|without|excl|exclusive of|less)\b/.test(q) && !/\b(?:add|plus|on top|excluding (?:price|amount))\b/.test(q);
      if(/\b(?:add|plus|on top|with vat|including vat to)\b/.test(q) || /^(?:what is |how much is )?(?:the )?vat on\b/.test(q)) out = false;
      if(/\bexcl(?:uding|usive)?\b/.test(q) && /\bto\b/.test(q)) out = false;
      if(out){ var v = Math.round(n * r / (100 + r) * 100) / 100; return axOut(a, axM(n) + ' including VAT holds ' + axM(v) + ' VAT. Without VAT it is ' + axM(n - v) + '.', ['VAT ' + r + '% (the rate set in Pesa): ' + axM(n) + ' × ' + r + ' ÷ ' + (100 + r) + ' = ' + axM(v) + '.', AX_TAX_NOTE]); }
      var add = Math.round(n * r) / 100; return axOut(a, axM(n) + ' plus ' + r + '% VAT is ' + axM(n + add) + '. The VAT is ' + axM(add) + '.', [axM(n) + ' × ' + r + '% = ' + axM(add) + '.', AX_TAX_NOTE]);
    }
  }
  /* price for a wanted margin or markup */
  if((m = q.match(/(\d+(?:\.\d+)?) ?(?:%|percent|persent)\s*(margin|markup|mark up|gp)/)) || (m = q.match(/(margin|markup|gp)\s*(?:of\s*)?(\d+(?:\.\d+)?) ?(?:%|percent)/))){
    var pct = axNum(/\d/.test(m[1]) ? m[1] : m[2]), kind = /markup|mark up/.test(m[0]) ? 'markup' : 'margin';
    var cm = q.match(new RegExp('(?:cost(?:s| price)?|buy(?:ing)?(?: price)?|bought|kos)\\s*(?:is|of|at|for|=|:)?\\s*' + AX_N)) || q.match(new RegExp(AX_N + '\\s*(?:cost|to buy)'));
    if(cm && /price|sell|charge|what should/.test(q) && pct != null){
      var cost = axNum(cm[1]); if(kind === 'margin' && pct >= 100) return axOut(a, 'a margin must be under 100%, because the profit can never be the whole price.', []);
      var price = kind === 'margin' ? cost / (1 - pct / 100) : cost * (1 + pct / 100);
      var other = kind === 'margin' ? 'That is a markup of ' + axPct(price - cost, cost) + '%.' : 'That is a margin of ' + axPct(price - cost, price) + '%.';
      var lines = [kind === 'margin' ? 'Price = cost ÷ (1 less margin) = ' + axM(cost) + ' ÷ ' + (Math.round((1 - pct / 100) * 1000) / 1000) + '.' : 'Price = cost × (1 + markup) = ' + axM(cost) + ' × ' + (Math.round((1 + pct / 100) * 1000) / 1000) + '.', other];
      var vreg = false; try{ vreg = isVatVendor(); }catch(e){}
      if(vreg) lines.push('That is before VAT. With ' + r + '% VAT the shelf price is ' + axM(price * (1 + r / 100)) + '.');
      return axOut(a, 'sell at ' + axM(price) + ' for a ' + pct + '% ' + kind + ' on a cost of ' + axM(cost) + '. Profit per item ' + axM(price - cost) + '.', lines);
    }
  }
  /* break even with numbers */
  if(/break even/.test(q) && /\d/.test(q)){
    var fx = q.match(new RegExp('(?:fixed costs?|overheads?|expenses|costs? a month|rent and wages)\\s*(?:are|is|of|=|:)?\\s*' + AX_N)), mg = q.match(/(\d+(?:\.\d+)?) ?(?:%|percent)/);
    var pr = q.match(new RegExp('(?:price|sell(?:ing)?(?: price)?|sell at)\\s*(?:is|of|at|=|:)?\\s*' + AX_N)), cs = q.match(new RegExp('(?:cost(?: price)?|buy(?:ing)?(?: price)?)\\s*(?:is|of|at|=|:)?\\s*' + AX_N));
    if(fx){
      var F = axNum(fx[1]);
      if(pr && cs){ var P = axNum(pr[1]), C = axNum(cs[1]); if(P > C){ var u = Math.ceil(F / (P - C)); return axOut(a, 'you break even at ' + u + ' items, about ' + axM(u * P) + ' in sales.', ['Each item leaves ' + axM(P - C) + ' towards the fixed costs: ' + axM(F) + ' ÷ ' + axM(P - C) + ' = ' + u + ' items.', 'Every item after that is profit.']); } }
      if(mg){ var g = axNum(mg[1]) / 100; if(g > 0 && g < 1){ var be = F / g; return axOut(a, 'you break even at ' + axM(be) + ' in sales.', [axM(F) + ' ÷ ' + (g * 100) + '% gross margin = ' + axM(be) + '.', 'Over 30 days that is about ' + axM(be / 30) + ' a day. Over 26 trading days, ' + axM(be / 26) + ' a day.']); } }
    }
  }
  /* margin and markup from a cost and a price */
  var c1 = q.match(new RegExp('(?:cost(?:s| price)?|buy(?:ing)?(?: price)?|bought(?: it)?(?: for| at)?|i pay|kos)\\s*(?:is|of|at|for|=|:)?\\s*' + AX_N)), p1 = q.match(new RegExp('(?:sell(?:ing)?(?: price)?(?: it)?(?: for| at)?|price(?: is)?|sold(?: it)?(?: for| at)?|i charge)\\s*(?:is|of|at|for|=|:)?\\s*' + AX_N));
  if(c1 && p1 && !/break even/.test(q) && !/\bnew (?:item|product)\b|^(?:add|create|register) /.test(q)){   // a new product is filled in on the product form
    var co = axNum(c1[1]), pc = axNum(p1[1]);
    if(co > 0 && pc > 0){
      var pf = pc - co, ls = ['Profit per item: ' + axM(pf) + '.', 'Margin (profit ÷ price): ' + axPct(pf, pc) + '%.', 'Markup (profit ÷ cost): ' + axPct(pf, co) + '%.'], vr = false; try{ vr = isVatVendor(); }catch(e){}
      if(vr){ var ex = pc * 100 / (100 + r), p2 = ex - co; ls.push('If ' + axM(pc) + ' includes ' + r + '% VAT, your price without VAT is ' + axM(ex) + ': profit ' + axM(p2) + ', margin ' + axPct(p2, ex) + '%, markup ' + axPct(p2, co) + '%.'); }
      if(pf < 0) ls.push('You lose money on every one sold. Check the cost price or raise the price.');
      return axOut(a, (pf < 0 ? 'a loss of ' + axM(-pf) + ' per item.' : 'margin ' + axPct(pf, pc) + '% and markup ' + axPct(pf, co) + '%.'), ls);
    }
  }
  return null;
}

/* ---------- 3. their own books, read only ---------- */
function axSalesCredit(from, to){ var f = dpFinSummary(from, to); return f.by && f.by.credit || 0; }
function axDebtors(q){
  var a = axAgent(), t = todayKey(), list = (State.customers || []).filter(function(c){ return (Number(c.balance) || 0) > 0.004; }).sort(function(x, y){ return (Number(y.balance) || 0) - (Number(x.balance) || 0); });
  var tot = list.reduce(function(s, c){ return s + (Number(c.balance) || 0); }, 0), cr = axSalesCredit(btAddDays(t, -29), t), lines = [];
  if(!tot) return axOut(a, 'no customer owes you anything right now.', ['Every credit sale is paid up.']);
  lines.push('Customers who owe you: ' + list.length + '. Biggest: ' + list.slice(0, 3).map(function(c){ return c.name + ' ' + axM(c.balance); }).join(', ') + '.');
  if(cr > 0){ var dd = Math.round(tot / cr * 30); lines.push('Debtors days: about ' + dd + ' days (what is owed ' + axM(tot) + ' against credit sales of ' + axM(cr) + ' in the last 30 days).'); if(dd > 30) lines.push('That is longer than a month. Send statements and follow up the biggest balances first.'); }
  else lines.push('No credit sales in the last 30 days, so these are older balances. Old debts get harder to collect each month.');
  var over = list.filter(function(c){ var l = Number(c.creditLimit) || 0; return l > 0 && (Number(c.balance) || 0) > l; });
  if(over.length) lines.push('Over their credit limit: ' + over.map(function(c){ return c.name; }).slice(0, 4).join(', ') + '.');
  var late = (State.invoices || []).filter(function(i){ return i.type === 'invoice' && !i.paid && i.status !== 'paid' && i.status !== 'void' && i.status !== 'cancelled' && i.dueDateStr && i.dueDateStr < t; });
  if(late.length) lines.push('Invoices past their due date: ' + late.length + ', ' + axM(late.reduce(function(s, i){ return s + (Number(i.total) || 0); }, 0)) + '.');
  lines.push('Say: email the statement to ' + list[0].name + ', and I show it to you before it goes.');
  return axOut(a, 'customers owe you ' + axM(tot) + '.', lines);
}
function axCreditors(q){
  var a = axAgent(), t = todayKey(), tot = 0, b = { cur:0, d30:0, d60:0, d90:0 }, rows = [];
  (State.suppliers || []).forEach(function(s){ var g = dpAgeing(s.id, t); if(g.total > 0.004){ tot += g.total; b.cur += g.cur; b.d30 += g.d30; b.d60 += g.d60; b.d90 += g.d90; rows.push({ n:s.name, v:g.total }); } });
  if(!tot) return axOut(a, 'you owe no supplier anything on the supplier bills in Pesa.', ['Supplier bills you capture under Suppliers show here.']);
  rows.sort(function(x, y){ return y.v - x.v; });
  var lines = ['Suppliers you owe: ' + rows.length + '. Biggest: ' + rows.slice(0, 3).map(function(r){ return r.n + ' ' + axM(r.v); }).join(', ') + '.',
    'By age: up to 30 days ' + axM(b.cur) + ', 31 to 60 days ' + axM(b.d30) + ', 61 to 90 days ' + axM(b.d60) + ', over 90 days ' + axM(b.d90) + '.'];
  var buy = (State.supplierInvoices || []).filter(function(i){ var d = String(i.date || '').slice(0, 10); return d >= btAddDays(t, -29) && d <= t; }).reduce(function(s, i){ return s + (Number(i.amount) || 0); }, 0);
  if(buy > 0) lines.push('Creditors days: about ' + Math.round(tot / buy * 30) + ' days, against supplier bills of ' + axM(buy) + ' in the last 30 days.');
  if(b.d60 + b.d90 > 0) lines.push('Bills older than 60 days can cost you supply and goodwill. Pay or agree a plan for those first.');
  lines.push('Payments to suppliers are recorded only after you tap Confirm, for example: pay ' + rows[0].n + ' N$500.');
  return axOut(a, 'you owe suppliers ' + axM(tot) + '.', lines);
}
function axStock(q){
  var a = axAgent(), t = todayKey(), val = 0, retail = 0, n = 0;
  (State.products || []).forEach(function(p){ if(p.isMock) return; var s = Number(p.stockQty) || 0; if(s <= 0) return; n++; val += s * (Number(p.costPrice) || 0); retail += s * (Number(p.sellPrice != null ? p.sellPrice : p.price) || 0); });
  if(!val) return axOut(a, 'I find no stock with a cost price on hand, so I cannot value it.', ['Add cost prices to your products in Stock and ask again.']);
  var f = dpFinSummary(btAddDays(t, -29), t), lines = ['Stock at cost: ' + axM(val) + ' over ' + n + ' products. At your selling prices: ' + axM(retail) + '.'];
  if(f.cost > 0){ var days = Math.round(val / (f.cost / 30)); lines.push('Stock days: about ' + days + ' days of sales on the shelf, so it turns about ' + (Math.round(365 / Math.max(days, 1) * 10) / 10) + ' times a year (cost of sales ' + axM(f.cost) + ' in the last 30 days).'); if(days > 60) lines.push('That is a lot of cash on the shelf. Order smaller and run specials on slow lines. Ask me: what is not selling.'); }
  lines.push('Stock is an asset on the balance sheet until it is sold. Then its cost moves to cost of sales.');
  return axOut(a, 'your stock is worth ' + axM(val) + ' at cost.', lines);
}
function axCash(q){
  var a = axAgent(), p = axPeriod(q), c = dpCashFlow(p.from, p.to), f = dpFinSummary(p.from, p.to), net = c.inn - c.out;
  var stockBuy = (f.cats && f.cats['Stock purchase']) || 0, sup = (State.supplierPayments || []).filter(function(x){ var d = String(x.date || '').slice(0, 10); return d >= p.from && d <= p.to; }).reduce(function(s, x){ return s + (Number(x.amount) || 0); }, 0);
  var lines = ['Money in (cash, card and wallet sales): ' + axM(c.inn) + '.', 'Money out (expenses and supplier payments): ' + axM(c.out) + '.', (net < 0 ? 'Cash went down by ' : 'Cash went up by ') + axM(Math.abs(net)) + '.',
    'Profit for the same days: ' + (f.net < 0 ? 'a loss of ' + axM(-f.net) : axM(f.net)) + '.'];
  var why = [];
  if(f.by && f.by.credit > 0) why.push('sales on credit not yet paid, ' + axM(f.by.credit));
  if(stockBuy + sup > 0) why.push('stock bought and supplier bills paid, ' + axM(stockBuy + sup) + ', which counts as cost only when the goods sell');
  if(why.length) lines.push('Why cash and profit differ: ' + why.join('; ') + '.');
  lines.push('Payments customers make on their accounts are not in money in here. Check them under Customers.');
  return axOut(a, 'your cash flow ' + tr(p.label) + ': ' + (net < 0 ? 'more went out than came in, by ' : 'more came in than went out, by ') + axM(Math.abs(net)) + '.', lines);
}
function axMarginMine(q){
  var a = axAgent(), p = axPeriod(q), f = dpFinSummary(p.from, p.to);
  if(!f.revenue) return axOut(a, 'there are no sales ' + tr(p.label) + ' yet, so there is no margin to show.', []);
  var lines = ['Sales ' + (f.vat ? 'without VAT ' : '') + axM(f.revenue) + ', cost of what you sold ' + (f.wastage ? 'or wasted ' : '') + axM(f.cost) + '.', 'Gross profit ' + axM(f.gross) + ': a gross margin of ' + axPct(f.gross, f.revenue) + '% and a markup on cost of ' + axPct(f.gross, f.cost) + '%.',
    'After running costs of ' + axM(f.expenses) + ': ' + (f.net < 0 ? 'a loss of ' + axM(-f.net) : 'net profit ' + axM(f.net)) + ', a net margin of ' + axPct(f.net, f.revenue) + '%.',
    'Every 1% more gross margin on these sales adds ' + axM(f.revenue / 100) + ' profit.'];
  return axOut(a, 'your gross margin ' + tr(p.label) + ' is ' + axPct(f.gross, f.revenue) + '% and your net margin ' + axPct(f.net, f.revenue) + '%.', lines);
}
function axExpenses(q){
  var a = axAgent(), p = axPeriod(q), f = dpFinSummary(p.from, p.to), cats = Object.keys(f.cats || {}).map(function(k){ return [k, f.cats[k]]; }).sort(function(x, y){ return y[1] - x[1]; });
  if(!cats.length) return axOut(a, 'no expenses are recorded ' + tr(p.label) + '.', []);
  var lines = cats.slice(0, 6).map(function(c){ return c[0] + ': ' + axM(c[1]) + (f.revenue ? ' (' + axPct(c[1], f.revenue) + '% of sales)' : ''); });
  lines.push('Watch the costs that grow faster than your sales. Ask me: compare this month with last month.');
  return axOut(a, 'your biggest cost ' + tr(p.label) + ' is ' + cats[0][0] + ', ' + axM(cats[0][1]) + ', of ' + axM(f.spent) + ' in expenses.', lines);
}
function axBreakEvenMine(){
  var a = axAgent(), t = todayKey(), lm = dpAddMonths(t, -1), f0 = dpFinSummary(lm, dpMonthEnd(lm)), f30 = dpFinSummary(btAddDays(t, -29), t);
  var fixed = f0.expenses || 0, src = 'last month';
  if(!(fixed > 0)){ fixed = f30.expenses || 0; src = 'the last 30 days'; }
  var g = f30.revenue ? f30.gross / f30.revenue : (f0.revenue ? f0.gross / f0.revenue : 0);
  if(!(fixed > 0) || !(g > 0)) return axOut(a, 'I need some expenses and sales with cost prices to work out your break even.', ['Or give me the numbers: break even fixed costs 20000 margin 25%.']);
  var be = fixed / g, lines = ['Running costs ' + src + ' (stock purchases left out): ' + axM(fixed) + '.', 'Gross margin over the last 30 days: ' + Math.round(g * 1000) / 10 + '%.', 'Break even = ' + axM(fixed) + ' ÷ ' + Math.round(g * 1000) / 10 + '% = ' + axM(be) + ' a month, about ' + axM(be / 30) + ' a day.'];
  if(f30.vat || f0.vat) lines.push('These sales figures leave VAT out.');
  if(f0.revenue) lines.push('Your sales last month: ' + axM(f0.revenue) + (f0.revenue >= be ? ', above break even by ' + axM(f0.revenue - be) + '.' : ', below break even by ' + axM(be - f0.revenue) + '.'));
  return axOut(a, 'you need about ' + axM(be) + ' in sales a month to break even.', lines);
}
function axMonthEnd(){
  var a = axAgent(), t = todayKey(), lines = [], nf = [], v = null, attn = [];
  try{ nf = sdMonthsNotFiled(); }catch(e){}
  try{ v = sdVat(); }catch(e){}
  try{ attn = sdFinAttention(); }catch(e){}
  var openTills = (State.tills || []).filter(function(x){ return x.status === 'open' && String(x.openedAt || x.date || '').slice(0, 10) < t; }).length;
  lines.push((openTills ? '✗ ' + openTills + ' till(s) from earlier days still open. Close and cash them up.' : '✓ No till from an earlier day is left open.'));
  lines.push('○ Capture every expense and supplier bill with its slip.');
  lines.push('○ Reconcile the bank statement on the Reconciliation page.');
  lines.push('○ Count stock or spot check fast lines, and record wastage.');
  lines.push(attn.length ? '✗ ' + attn.length + ' thing(s) need attention in your money. Ask me: what needs attention in my books.' : '✓ Nothing in your money needs attention.');
  if(v && !v.nocat) lines.push((v.done ? '✓ VAT period up to ' : '○ VAT period ') + v.start + ' to ' + v.end + (v.done ? ' is marked done.' : ', due ' + v.due + '. ' + AX_TAX_NOTE));
  lines.push('○ Review the profit and loss and the trial balance in Accounting.');
  lines.push(nf.length ? '✗ Finished months not filed yet: ' + nf.join(', ') + '. Say: close the month, and I file them after you tap File months.' : '✓ Every finished month is filed.');
  return axOut(a, 'your month end checklist.', lines);
}
function axHealth(){
  var a = axAgent(), t = todayKey(), f = dpFinSummary(btAddDays(t, -29), t), c = dpCashFlow(btAddDays(t, -29), t), lines = [], tips = [];
  if(!f.revenue) return axOut(a, 'there are no sales in the last 30 days, so there is nothing to check yet.', []);
  lines.push('Sales ' + (f.vat ? 'without VAT ' : '') + axM(f.revenue) + ', gross margin ' + axPct(f.gross, f.revenue) + '%, ' + (f.net < 0 ? 'a loss of ' + axM(-f.net) : 'net profit ' + axM(f.net) + ' (' + axPct(f.net, f.revenue) + '%)') + '.');
  lines.push('Cash: in ' + axM(c.inn) + ', out ' + axM(c.out) + '.');
  if(f.receivables > 0){ var cr = f.by && f.by.credit || 0; lines.push('Customers owe ' + axM(f.receivables) + (cr ? ', about ' + Math.round(f.receivables / cr * 30) + ' debtors days' : '') + '.'); if(cr && f.receivables / cr * 30 > 30) tips.push('Collect from customers sooner: your money is waiting more than a month.'); }
  if(f.payables > 0) lines.push('You owe suppliers ' + axM(f.payables) + '.');
  var val = (State.products || []).reduce(function(s, p){ return p.isMock ? s : s + Math.max(0, Number(p.stockQty) || 0) * (Number(p.costPrice) || 0); }, 0);
  if(val && f.cost){ var sd = Math.round(val / (f.cost / 30)); lines.push('Stock ' + axM(val) + ' at cost, about ' + sd + ' days of sales.'); if(sd > 60) tips.push('Hold less stock: about ' + sd + ' days of sales sit on the shelf.'); }
  if(f.net < 0) tips.unshift('You are spending more than the goods earn. Look at your biggest costs and your prices first.');
  else if(axPct(f.net, f.revenue) < 5) tips.push('Your net margin is thin. A small price or cost change makes a big difference.');
  if(c.out > c.inn) tips.push('More cash went out than came in. Plan the big payments of the next weeks.');
  try{ var nf = sdMonthsNotFiled(); if(nf.length) tips.push('File the finished months: ' + nf.join(', ') + '.'); }catch(e){}
  if(!tips.length) tips.push('Nothing stands out. Keep capturing every expense, so the figures stay true.');
  return axOut(a, f.net < 0 ? 'your last 30 days show a loss. Here is what I see.' : 'your last 30 days, checked like an accountant would.', lines.concat(tips.map(function(x){ return 'Advice: ' + x; })).concat(['From your records in Pesa, not audited.']));
}
/* from the books engine, read only: the journals Pesa builds from every record */
function axBooks(kind){
  var a = axAgent();
  if(!axBooksOk()) return axOut(a, 'only the owner, a manager or the accountant can read the books.', []);
  var t = todayKey(), from = t.slice(0, 7) + '-01', to = t, vp = null;
  if(kind === 'vat'){
    var reg = false; try{ reg = isVatVendor(); }catch(e){}
    if(!reg) return axOut(a, 'Pesa has you set as not VAT registered, so no VAT is worked out on your sales.', ['If you are registered, switch it on in Settings, Tax. ' + AX_TAX_NOTE]);
    try{ vp = sdVat(); }catch(e){}
    if(vp && !vp.nocat){ from = vp.start; to = vp.end < t ? vp.end : t; }
  }
  var run = function(){
    try{ if(typeof paMark === 'function') paMark(a); }catch(e){}
    Promise.resolve(acctGather()).then(function(G){
      var B = acctBuild(G), v = acctView(G, B, from, to), o = axBooksOut(kind, v, vp);
      agDock(a.name + ': ' + tr(o.text), o.lines);
    }).catch(function(){ agDock(a.name + ': ' + tr('I could not read the books just now. Open Accounting and try again.'), []); });
  };
  run._paSelf = true;
  return { agent:a, page:'dept-fin', live:true, text:a.name + ': ' + tr('reading your books, one moment.'), lines:[], run:run };
}
function axBooksOut(kind, v, vp){
  var M = function(c){ return acctM(c); }, bs = v.bs, tb = v.tb;
  if(kind === 'tb'){
    var ok = tb.totalDr === tb.totalCr && tb.closeNet === 0;
    var rows = tb.rows.filter(function(r){ return r.close !== 0; }).slice(0, 10).map(function(r){ return r.code + ' ' + r.name + ': ' + (r.close > 0 ? 'debit ' + M(r.close) : 'credit ' + M(-r.close)); });
    return { text:ok ? 'your trial balance balances. Debits and credits agree to the cent.' : 'your trial balance does not agree. Do not rely on these figures until it is fixed.',
      lines:['Movements ' + v.from + ' to ' + v.to + ': debits ' + M(tb.totalDr) + ', credits ' + M(tb.totalCr) + '.'].concat(rows).concat(['The full trial balance is in Accounting.']) };
  }
  if(kind === 'vat'){
    var x = v.vat, due = x.netPayable;
    return { text:(due >= 0 ? 'VAT owed for ' : 'VAT to claim back for ') + v.from + ' to ' + v.to + ': ' + M(Math.abs(due)) + '.',
      lines:['Output VAT on sales: ' + M(x.outputVat) + '.', 'Input VAT on purchases: ' + M(x.inputVat) + '.', 'Standard rated sales without VAT: ' + M(x.standardNet) + '. Zero rated: ' + M(x.zeroRated) + '. Exempt: ' + M(x.exempt) + '.',
        vp && vp.due ? 'Due date shown in Pesa: ' + vp.due + '.' : '', 'Only purchases with a valid tax invoice may be claimed.', AX_TAX_NOTE] };
  }
  var ca = bs.totalAssets, cl = bs.totalLiabilities, inv = (bs.assets.find(function(r){ return r.code === '1200'; }) || { amount:0 }).amount;
  if(kind === 'ratio'){
    var cr = cl > 0 ? Math.round(ca / cl * 100) / 100 : null, qr = cl > 0 ? Math.round((ca - inv) / cl * 100) / 100 : null;
    return { text:'your working capital is ' + M(ca - cl) + (cr != null ? ' and your current ratio ' + cr + '.' : '. You owe nothing in the books, so there is no ratio to work out.'),
      lines:['Current assets ' + M(ca) + ' (cash, bank, stock, debtors, VAT to claim). Current liabilities ' + M(cl) + '.', qr != null ? 'Quick ratio without stock: ' + qr + '.' : '',
        cr != null ? (cr >= 1.5 ? 'Comfortable: you can cover what you owe.' : cr >= 1 ? 'Just enough: watch the cash before big bills.' : 'Below 1: what you owe soon is more than what you can turn into cash. Collect debts and slow down stock buying.') : '',
        'As at ' + v.to + ', from your books in Pesa.'] };
  }
  var L = function(r){ return r.name + ': ' + M(r.amount); };
  return { text:'your balance sheet on ' + v.to + ': assets ' + M(ca) + ', liabilities ' + M(cl) + ', equity ' + M(bs.totalEquity) + '.',
    lines:['Assets:'].concat(bs.assets.filter(function(r){ return r.amount; }).map(L)).concat(['Liabilities:']).concat(bs.liabilities.filter(function(r){ return r.amount; }).map(L)).concat(['Equity:']).concat(bs.equity.filter(function(r){ return r.amount; }).map(L))
      .concat([ca === cl + bs.totalEquity ? 'Assets equal liabilities plus equity.' : 'Assets do not equal liabilities plus equity. Check Accounting.', 'Profit for the period counts from ' + v.from + '.']) };
}
function axMineAct(q){
  if(!axCan()) return null;
  var my = /\b(?:my|our|mine|me|i|we|the shop'?s?|the business'?s?)\b/.test(q) || /^show\b/.test(q);
  if(!my) return null;
  if(/\b(?:trial balance)\b/.test(q) && !/\bwhat is a\b/.test(q)) return axBooks('tb');
  if(/\b(?:balance sheet|net worth|statement of financial position|my equity|what (?:is|am) (?:my business|i) worth)\b/.test(q)) return axBooks('bs');
  if(/\b(?:current ratio|quick ratio|working capital|liquidity|can i pay (?:my|the) bills)\b/.test(q)) return axBooks('ratio');
  if(/\bvat\b/.test(q) && /\b(?:owe|pay|due|payable|this period|this month|summary|position|return|claim|my vat)\b/.test(q) && !/\d/.test(q)) return axBooks('vat');
  if(/how (?:do|should|must|can) (?:i|we) close (?:the|my|a) month|steps to close the month/.test(q)) return axMonthEnd();
  if(/\bmonth end\b|close the month checklist|before i close|closing checklist/.test(q) && /\b(?:checklist|steps|to do|what|how|ready)\b/.test(q)) return axMonthEnd();
  if(/\b(?:health ?check|how healthy|financial health|how (?:is|are) (?:my|the) (?:business|shop|finances|books)(?: doing)?|analy[sz]e (?:my|the) (?:books|finances|figures|numbers|business)|review (?:my|the) (?:books|finances|figures)|explain my (?:figures|numbers|books|finances)|how am i doing (?:financially|money wise)|finance review|financial review)\b/.test(q)) return axHealth();
  if(/\bbreak even\b/.test(q) && !/\d/.test(q)) return axBreakEvenMine();
  if(/\b(?:debtors(?: days)?|receivables|how long (?:do )?(?:my )?customers take to pay|money (?:owed|due) to me)\b/.test(q)) return axDebtors(q);
  if(/\b(?:creditors(?: days)?|payables|how much do i owe(?: my)? suppliers|what do i owe(?: my)? suppliers|supplier (?:debt|balances?))\b/.test(q)) return axCreditors(q);
  if(/\b(?:stock (?:value|days|turn(?:over)?|worth)|value of (?:my )?stock|what is my stock worth|how much is my stock worth|inventory value|days of stock)\b/.test(q)) return axStock(q);
  if(/\bcash flow\b|where did (?:my|the) (?:money|cash) go|why (?:do i have|is there) (?:no|little|less) (?:cash|money)|profit but no (?:cash|money)|why (?:is|am) (?:my )?(?:cash|bank) (?:low|down)/.test(q)) return axCash(q);
  if(/\b(?:gross |net )?margins?\b|\bmarkup\b|gross profit percentage/.test(q) && !/\d/.test(q)) return axMarginMine(q);
  if(/\b(?:biggest|largest|top|main) (?:expenses?|costs?)\b|expense breakdown|what do i spend (?:the )?most on|where does my money go|costs breakdown/.test(q)) return axExpenses(q);
  return null;
}

/* ---------- the Finance agent asks these first ---------- */
function axAnswer(text){
  var q = axNorm(text); if(!q || q.length > 220) return null;
  if(/@/.test(q)) return null;
  if(/^(?:add|record|capture|new|pay|paid|sell|sold|create|make|delete|remove|open|go to|close|file|seal|email|send|print|download|export|edit|change|set|update)\b/.test(q) && !/^(?:add|remove|take|include|exclude) (?:the )?vat\b/.test(q) && !/\b(?:explain|what is|difference|checklist)\b/.test(q)) return null;
  var r = null;
  try{ r = axCalc(q); }catch(e){ r = null; } if(r) return r;
  var idea = /^(?:what is an? |what are |explain(?! my)|define|definition|meaning|what does|what do you mean|teach me|help me understand|tell me about (?:a |an |the )?(?!my)|i don'?t understand|difference|what'?s the difference|what is the difference|how does (?!my))/.test(q);
  if(idea){ try{ r = axConcept(q); }catch(e){ r = null; } if(r) return r; }
  try{ r = axMineAct(q); }catch(e){ r = null; } if(r) return r;
  if(!idea){ try{ r = axConcept(q); }catch(e){ r = null; } }
  return r;
}
function axAct(text, q){ return axAnswer(text); }
(function(){
  try{
    var add = function(id, tips){ var a = typeof paAgent === 'function' ? paAgent(id) : null; if(!a) return; a.acts = a.acts || []; if(a.acts.indexOf(axAct) < 0) a.acts.push(axAct); if(tips) a.tips = (a.tips || []).concat(tips.filter(function(x){ return (a.tips || []).indexOf(x) < 0; })); };
    add('finance', ['explain my figures', 'show my balance sheet', 'does my trial balance balance?', 'my VAT this period', 'my cash flow this month', 'my debtors', 'my break even', 'what is the difference between margin and markup?', 'cost 50 sell 80', 'add VAT to 1000', 'my month end checklist']);
    add('reports', ['what is my gross margin this month?', 'explain the profit and loss']);
    add('reconcile', ['what is a bank reconciliation?']);
    add('credit'); add('suppliers'); add('expenses');
  }catch(e){}
  var wrap = function(name){
    return function(base){
      return function(raw){
        try{
          var pending = typeof paMailPending === 'function' && paMailPending();
          if(!pending && typeof raw === 'string'){ var r = axAnswer(raw); if(r) return typeof paFinish === 'function' ? paFinish(r) : r; }
        }catch(e){}
        return base.apply(this, arguments);
      };
    };
  };
  if(typeof agentParse === 'function') agentParse = wrap('agentParse')(agentParse);
  if(typeof docSmartParse === 'function') docSmartParse = wrap('docSmartParse')(docSmartParse);
  if(typeof agentBlazeJob === 'function'){
    var bj = agentBlazeJob;
    agentBlazeJob = function(t){ try{ if(axAnswer(String(t || ''))) return false; }catch(e){} return bj.apply(this, arguments); };
  }
})();
