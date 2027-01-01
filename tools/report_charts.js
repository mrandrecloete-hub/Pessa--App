/* ================================ REPORT CHARTS (2026-12-22) ================================
 * The owner sent three reference graphs: a yearly report (sales bars with a net profit line, growth by quarter, an expense pie
 * and a table), a stacked area chart and glowing rising arrows. These are those graphs drawn from the shop's own records, on the
 * Finance dashboard and the Reports page. Read only. Every part carries its figure for the live charts engine (tools/live_charts.js), which grows it in and moves it when a record changes. Class names start with pchart so the classic look keeps their colours. */
function pchStyle(){
  if(document.getElementById('pchartCss')) return;
  var c = document.createElement('style'); c.id = 'pchartCss';
  c.textContent = '.pchart{border-radius:16px;padding:12px 12px 10px;margin:0 0 12px;background:linear-gradient(160deg,#0B4A35,#05291F);border:1px solid rgba(130,235,190,.22);color:#EAFBF3;text-align:left;}' +
    '.pchart h3{margin:0 0 2px;font-size:15px;font-weight:800;color:#FFFFFF;}.pchart .pchart-sub{font-size:12px;color:#B9DCCB;margin:0 0 8px;}' +
    '.pchart svg{display:block;width:100%;height:auto;overflow:visible;}' +
    '.pchart-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;margin:8px 0 0;}.pchart-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;}' +
    '.pchart-row{display:flex;gap:14px;align-items:center;flex-wrap:wrap;}.pchart-row>svg{width:150px;flex:0 0 150px;}.pchart-row>.pchart-leg{flex:1 1 160px;flex-direction:column;margin:0;}' +
    'html body .pchart td,html body .pchart td b{color:#EAFBF3;}.pchart-tbl{overflow-x:auto;}.pchart table{border-collapse:collapse;width:100%;font-size:11px;}.pchart th,.pchart td{padding:6px 3px;border-bottom:1px solid rgba(150,255,214,.16);text-align:right;white-space:nowrap;}' +
    '.pchart th:first-child,.pchart td:first-child{text-align:left;}.pchart th{color:#F2C25A;font-weight:800;}' +
    '.pchart-none{font-size:13px;color:#B9DCCB;padding:14px 0;text-align:center;}';
  document.head.appendChild(c);
}
function pchCard(title, sub, body){ return '<div class="pchart"><h3>' + esc(tr(title)) + '</h3><div class="pchart-sub">' + esc(sub) + '</div>' + body + '</div>'; }
function pchNone(text){ return '<div class="pchart-none">' + esc(tr(text)) + '</div>'; }
function pchText(x, y, s, size, fill, anchor){ return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + (size || 11) + '" fill="' + (fill || '#CDEFE0') + '" text-anchor="' + (anchor || 'middle') + '">' + esc(s) + '</text>'; }
/* what the live charts engine needs: a shape that moves (attribute a, flat start z) and a figure that counts. PCH_K keeps the Finance and Reports pages apart */
var PCH_K = 'r:';
function pchMove(k, a, z, i){ return ' data-lcm="' + PCH_K + k + ':' + a + '" data-a="' + a + '" data-z="' + z + '" data-i="' + (i || 0) + '"'; }
function pchBar(k, base, i, down){ return ' data-lcb="' + PCH_K + k + '" data-base="' + base + '" data-i="' + (i || 0) + '"' + (down ? ' data-dn="1"' : ''); }
function pchFig(x, y, s, size, k, v, f, z, i){ return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + size + '" fill="#FFFFFF" text-anchor="middle"' + pchMove(k, 'y', z, i) + '><tspan data-lcn="' + PCH_K + k + '" data-v="' + v + '" data-f="' + f + '">' + esc(s) + '</tspan></text>'; }
function pchNum(k, v){ return '<span data-lcn="' + PCH_K + k + '" data-v="' + v + '" data-f="m">' + esc(fmtMoney(v)) + '</span>'; }
function pchSvg(w, h, inner, label){ return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(tr(label)) + '">' + inner + '</svg>'; }
/* the four quarters of the calendar year; a quarter that has not started is marked so */
function pchQuarters(now){
  var t = todayKey(now), y = Number(t.slice(0, 4)), ends = ['03-31', '06-30', '09-30', '12-31'], starts = ['01-01', '04-01', '07-01', '10-01'];
  var before = dpFinSummary((y - 1) + '-10-01', (y - 1) + '-12-31').revenue;
  var list = [0, 1, 2, 3].map(function(i){
    var from = y + '-' + starts[i], to = y + '-' + ends[i], started = from <= t, f = started ? dpFinSummary(from, to > t ? t : to) : null;
    // the running quarter is compared with the same number of days of the quarter before, not with the whole of it
    var pf = i ? y + '-' + starts[i - 1] : (y - 1) + '-10-01', pe = i ? y + '-' + ends[i - 1] : (y - 1) + '-12-31', pt = started && to > t ? btAddDays(pf, Math.round((new Date(t + 'T12:00:00') - new Date(from + 'T12:00:00')) / 864e5)) : '';
    return { name:'Q' + (i + 1), part:pt ? dpFinSummary(pf, pt < pe ? pt : pe).revenue : null, started:started, rev:f ? f.revenue : 0, cost:f ? dpNum(f.cost + f.expenses) : 0, net:f ? f.net : 0, growth:null };
  });
  list.forEach(function(q){ var b = q.part != null ? q.part : before; if(q.started && b > 0) q.growth = Math.round((q.rev - b) * 1000 / b) / 10; before = q.started ? q.rev : 0; });
  return { year:y, q:list };
}
function pchTrendSvg(Q){
  var vals = []; Q.q.forEach(function(q){ vals.push(q.rev, q.net); });
  var hi = Math.max.apply(null, vals.concat([0])), lo = Math.min.apply(null, vals.concat([0]));
  if(!hi && !lo) return pchNone('No sales or expenses recorded this year yet.');
  var W = 340, H = 180, L = 44, B = 22, T = 14, top = hi > 0 ? sdFxNice(hi) : 0, bot = lo < 0 ? -sdFxNice(-lo) : 0, span = top - bot;
  var Y = function(v){ return T + (H - T - B) * (top - v) / span; }, step = (W - L) / 4, s = '';
  for(var k = 0; k <= 4; k++){ var v = bot + span * k / 4; s += '<line x1="' + L + '" x2="' + W + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(150,255,214,.14)"/>' + pchText(L - 5, Y(v) + 4, (v < 0 ? '-' : '') + sdFxShort(Math.abs(v)), 10, '#B9DCCB', 'end'); }
  var pts = [];
  Q.q.forEach(function(q, i){
    var cx = L + step * i + step / 2; s += pchText(cx, H - 6, q.name, 11);
    if(!q.started) return;
    var y0 = Y(0), y1 = Y(q.rev);
    s += '<rect x="' + (cx - 18) + '" y="' + Math.min(y0, y1) + '" width="36" height="' + Math.abs(y0 - y1) + '" rx="4" fill="#2BC47E"' + pchBar('q' + i, y0, i * 8, q.rev < 0) + '/>';
    if(q.rev) s += pchFig(cx, Math.min(y0, y1) - 4, (q.rev < 0 ? '-' : '') + sdFxShort(Math.abs(q.rev)), 10, 'qv' + i, q.rev, 's', y0, i * 8);
    pts.push([cx, Y(q.net), q.net]);
  });
  s += '<polyline points="' + pts.map(function(p){ return p[0] + ',' + p[1]; }).join(' ') + '" fill="none" stroke="#F2C25A" stroke-width="2.5"' + pchMove('net', 'points', pts.map(function(p){ return p[0] + ',' + Y(0); }).join(' '), 12) + '/>';
  pts.forEach(function(p, i){ s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#F2C25A"' + pchMove('nd' + i, 'cy', Y(0), 12) + '/>'; });
  return pchSvg(W, H, s, 'Sales and net profit by quarter') + '<div class="pchart-leg"><span><i style="background:#2BC47E"></i>' + esc(tr('Sales')) + '</span><span><i style="background:#F2C25A"></i>' + esc(tr('Net profit')) + '</span></div>';
}
function pchGrowthSvg(Q){
  var g = Q.q.map(function(q){ return q.growth; });
  if(!g.some(function(v){ return v != null; })) return pchNone('Growth shows once two quarters in a row have sales.');
  var max = Math.max.apply(null, g.map(function(v){ return Math.abs(v || 0); }).concat([1])), W = 340, H = 140, mid = g.some(function(v){ return v < 0; }) ? 62 : 110, room = mid === 62 ? 42 : 86, s = '';
  s += '<line x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '" stroke="rgba(150,255,214,.3)"/>';
  Q.q.forEach(function(q, i){
    var cx = W / 8 + W / 4 * i; s += pchText(cx, H - 4, q.name, 11);
    if(q.growth == null) return;
    var h = Math.abs(q.growth) * room / max, up = q.growth >= 0;
    s += '<rect x="' + (cx - 18) + '" y="' + (up ? mid - h : mid) + '" width="36" height="' + h + '" rx="4" fill="' + (up ? '#2BC47E' : '#FF6B7D') + '"' + pchBar('g' + i + (up ? 'u' : 'd'), mid, i * 8, !up) + '/>' + pchFig(cx, up ? mid - h - 4 : mid + h + 12, q.growth + '%', 11, 'gv' + i, q.growth, 'p1', mid, i * 8);
  });
  return pchSvg(W, H, s, 'Growth in sales by quarter');
}
function pchTableHtml(Q){
  var line = function(name, q, tag){ return '<tr><td>' + tag + esc(name) + (tag ? '</b>' : '') + '</td>' + (q ? '<td class="num">' + pchNum('t:' + name + ':rev', q.rev) + '</td><td class="num">' + pchNum('t:' + name + ':cost', q.cost) + '</td><td class="num">' + pchNum('t:' + name + ':net', q.net) + '</td><td class="num">' + (q.growth == null ? '' : q.growth + '%') + '</td>' : '<td></td><td></td><td></td><td></td>') + '</tr>'; };
  var sum = function(k){ return dpNum(Q.q.reduce(function(a, q){ return a + q[k]; }, 0)); };
  return '<div class="pchart-tbl"><table><tr><th>' + esc(tr('Quarter')) + '</th><th>' + esc(tr('Sales')) + '</th><th>' + esc(tr('Costs')) + '</th><th>' + esc(tr('Net profit')) + '</th><th>' + esc(tr('Growth')) + '</th></tr>' +
    Q.q.map(function(q){ return line(q.name, q.started ? q : null, ''); }).join('') +
    line(tr('Year'), { rev:sum('rev'), cost:sum('cost'), net:sum('net'), growth:null }, '<b>') + '</table></div>';
}
var PCH_COL = ['#FF6B7D', '#3A86FF', '#4FC3F7', '#2BC47E', '#F2C25A', '#9FB4AA'];
/* expenses by category as a pie, the five biggest and everything else together */
function pchPieHtml(cats){
  var list = Object.keys(cats).map(function(c){ return [c, cats[c]]; }).filter(function(x){ return x[1] > 0; }).sort(function(a, b){ return b[1] - a[1]; });
  if(!list.length) return pchNone('No expenses recorded for these dates.');
  if(list.length > 6) list = list.slice(0, 5).concat([['Everything else', list.slice(5).reduce(function(a, x){ return a + x[1]; }, 0)]]);
  var total = list.reduce(function(a, x){ return a + x[1]; }, 0), at = -Math.PI / 2, s = '', leg = '', top_ = '', show = ' data-lcf="' + PCH_K + 'pie:0" data-d="800"';
  list.forEach(function(x, i){
    var part = x[1] / total, to = at + part * Math.PI * 2, P = function(a){ return (75 + 70 * Math.cos(a)).toFixed(2) + ' ' + (75 + 70 * Math.sin(a)).toFixed(2); };
    // a slice is a very thick ring part, so the engine can open it like the payment ring
    var len = part * 100, off = 25 - (at + Math.PI / 2) / (Math.PI * 2) * 100;
    s += '<circle cx="75" cy="75" r="35" pathLength="100" fill="none" stroke-width="70" stroke="' + PCH_COL[i] + '" stroke-dasharray="' + len.toFixed(2) + ' ' + (100 - len).toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" data-lca="' + PCH_K + 'pie:' + i + '" data-len="' + len.toFixed(4) + '" data-off="' + off.toFixed(4) + '"/>';
    if(part <= 0.999) top_ += '<path d="M75 75L' + P(at) + '" stroke="#05291F" stroke-width="1.5"' + show + '/>';
    if(part >= 0.08) top_ += '<g' + show + '>' + pchText(75 + 44 * Math.cos((at + to) / 2), 79 + 44 * Math.sin((at + to) / 2), Math.round(part * 100) + '%', 12, '#06251B') + '</g>';
    leg += '<span><i style="background:' + PCH_COL[i] + '"></i>' + esc(tr(x[0])) + ' · <b>' + pchNum('piev' + i, x[1]) + '</b> · ' + Math.round(part * 100) + '%</span>';
    at = to;
  });
  return '<div class="pchart-row">' + pchSvg(150, 150, s + top_, 'Expenses by category') + '<div class="pchart-leg">' + leg + '</div></div>';
}
/* the last n months, oldest first */
function pchMonths(n, now){
  var t = todayKey(now), first = t.slice(0, 7) + '-01', out = [];
  for(var i = n - 1; i >= 0; i--){ var from = dpAddMonths(first, -i), to = dpMonthEnd(from); out.push({ label:new Date(from + 'T12:00:00').toLocaleDateString(uiLocale(), { month:'short' }), f:dpFinSummary(from, to > t ? t : to) }); }
  return out;
}
/* sales by payment method, month by month, stacked */
function pchAreaHtml(months){
  var keys = [['cash', 'Cash', '#2BC47E'], ['card', 'Card', '#3A86FF'], ['wallet', 'Mobile wallet', '#4FC3F7'], ['credit', 'Credit', '#F2C25A']];
  var val = function(m, k){ return Math.max(0, m.f.by[k] || 0); };
  var max = Math.max.apply(null, months.map(function(m){ return keys.reduce(function(a, k){ return a + val(m, k[0]); }, 0); }));
  if(!(max > 0)) return pchNone('No sales in the last 12 months yet.');
  var W = 340, H = 170, L = 44, B = 20, T = 8, top = sdFxNice(max), n = months.length, s = '';
  var X = function(i){ return L + (W - L - 8) * i / (n - 1); }, Y = function(v){ return T + (H - T - B) * (1 - v / top); };
  for(var g = 0; g <= 4; g++){ var v = top * g / 4; s += '<line x1="' + L + '" x2="' + W + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="rgba(150,255,214,.14)"/>' + pchText(L - 5, Y(v) + 4, sdFxShort(v), 10, '#B9DCCB', 'end'); }
  var base = months.map(function(){ return 0; });
  keys.forEach(function(k){
    var low = base.slice(); base = base.map(function(b, i){ return b + val(months[i], k[0]); });
    var d = base.map(function(v, i){ return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).concat(low.map(function(v, i){ return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).reverse());
    s += '<polygon points="' + d.join(' ') + '" fill="' + k[2] + '" opacity=".9"' + pchMove('area:' + k[0], 'points', d.map(function(q){ return q.split(',')[0] + ',' + Y(0).toFixed(1); }).join(' '), 0) + '/>';
  });
  months.forEach(function(m, i){ if((n - 1 - i) % 2 === 0) s += pchText(X(i), H - 5, m.label, 10); });
  return pchSvg(W, H, s, 'Sales by payment method') + '<div class="pchart-leg">' + keys.map(function(k){ return '<span><i style="background:' + k[2] + '"></i>' + esc(tr(k[1])) + '</span>'; }).join('') + '</div>';
}
/* six months of sales as rising glass bars with a gold line; a month above the one before wears an arrow */
function pchRiseHtml(months){
  var max = Math.max.apply(null, months.map(function(m){ return m.f.revenue; }));
  if(!(max > 0)) return pchNone('No sales in the last 6 months yet.');
  var W = 340, H = 170, base = 148, s = '';
  var pts = [];
  s += '<line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '" stroke="rgba(160,255,225,.5)"/>';
  months.forEach(function(m, i){
    var cx = W / 12 + W / 6 * i, v = Math.max(0, m.f.revenue), h = v / max * 112, y = base - h, up = i > 0 && v > Math.max(0, months[i - 1].f.revenue);
    if(v > 0) s += up ? '<path d="M' + (cx - 11) + ' ' + base + 'V' + (y + 12) + 'H' + (cx - 18) + 'L' + cx + ' ' + (y - 4) + 'L' + (cx + 18) + ' ' + (y + 12) + 'H' + (cx + 11) + 'V' + base + 'Z" fill="#7CF0C4" fill-opacity=".55" stroke="#9FFFE0"' + pchMove('up' + i, 'd', 'M' + (cx - 11) + ' ' + base + 'V' + base + 'H' + (cx - 18) + 'L' + cx + ' ' + base + 'L' + (cx + 18) + ' ' + base + 'H' + (cx + 11) + 'V' + base + 'Z', i * 6) + '/>'
      : '<rect x="' + (cx - 14) + '" y="' + y + '" width="28" height="' + h + '" fill="#7CF0C4" fill-opacity=".55" stroke="#9FFFE0"' + pchBar('m' + i, base, i * 6) + '/>';
    if(v > 0) s += pchFig(cx, y - 9, sdFxShort(v), 10, 'mv' + i, v, 's', base, i * 6);
    pts.push(cx + ',' + (y + Math.min(16, h / 2)));
    s += pchText(cx, H - 6, m.label, 11);
  });
  s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#F6D58A" stroke-width="2.5" stroke-linejoin="round"' + pchMove('rise', 'points', pts.map(function(q){ return q.split(',')[0] + ',' + base; }).join(' '), 12) + '/>';
  return pchSvg(W, H, s, 'Sales over six months');
}
/* every graph together; cats and range come from the page that shows them */
function pchAllHtml(cats, range, key){
  pchStyle(); PCH_K = key || 'r:';
  var Q = pchQuarters(), months = pchMonths(12), year = String(Q.year) + (months.some(function(m){ return m.f.vat; }) ? ' · ' + tr('VAT left out') : '');
  return '<div class="pchart-all">' + pchCard('Sales and net profit by quarter', year, pchTrendSvg(Q)) +
    pchCard('Quarterly growth', tr('Sales against the same days of the quarter before'), pchGrowthSvg(Q)) +
    pchCard('Expenses breakdown', range, pchPieHtml(cats)) +
    pchCard('Sales by payment method', tr('Last 12 months'), pchAreaHtml(months)) +
    pchCard('Sales growth', tr('Last 6 months') + (year.length > 4 ? ' · ' + tr('VAT left out') : ''), pchRiseHtml(months.slice(-6))) +
    pchCard('Year at a glance', year, pchTableHtml(Q)) + '</div>';
}
function pchReportsHtml(){
  if(!dpCanFin()) return '';
  var t = todayKey(), from = t.slice(0, 4) + '-01-01';
  return pchAllHtml(dpFinSummary(from, t).cats, tr('This year so far'));
}
